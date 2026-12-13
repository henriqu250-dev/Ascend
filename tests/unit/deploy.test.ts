// Configuração de publicação: cabeçalhos de produção e netlify.toml.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { headersFor, parseHeaders } from "../../tools/headers.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const rules = parseHeaders(read("public/_headers"));

const header = (pathname: string, name: string) =>
  headersFor(rules, pathname)
    .filter(([n]) => n.toLowerCase() === name.toLowerCase())
    .map(([, v]) => v);

const SAMPLE_PATHS = ["/", "/index.html", "/sw.js", "/manifest.webmanifest", "/build-info.json", "/assets/main-e7kh9wq1.js", "/assets/main-e4m2zn7c.css", "/fonts/fira-sans-400.woff", "/icons/icon-192.png", "/favicon.ico"];

describe("Cabeçalhos de produção (_headers)", () => {
  test("a política de segurança do cabeçalho é a mesma do index.html, mais o bloqueio de molduras", () => {
    const meta = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(read("src/index.html"))?.[1];
    assert.ok(meta);
    assert.deepEqual(header("/", "Content-Security-Policy"), [`${meta}; frame-ancestors 'none'`]);
  });

  test("todo caminho recebe os cabeçalhos de segurança, cada um uma só vez", () => {
    for (const p of SAMPLE_PATHS) {
      const names = headersFor(rules, p).map(([n]) => n.toLowerCase());
      assert.equal(new Set(names).size, names.length, `cabeçalho repetido em ${p}: ${names.join(", ")}`);
      for (const required of ["content-security-policy", "x-content-type-options", "referrer-policy", "x-frame-options", "permissions-policy"]) {
        assert.ok(names.includes(required), `${p} sem ${required}`);
      }
    }
  });

  test("o que traz versões novas nunca fica preso em cache; arquivos com hash ficam", () => {
    for (const p of ["/", "/index.html", "/sw.js", "/manifest.webmanifest"]) assert.deepEqual(header(p, "Cache-Control"), ["no-cache"], p);
    assert.deepEqual(header("/assets/main-e7kh9wq1.js", "Cache-Control"), ["public, max-age=31536000, immutable"]);
    assert.deepEqual(header("/icons/icon-192.png", "Cache-Control"), [], "padrão do servidor (revalida)");
    assert.deepEqual(header("/manifest.webmanifest", "Content-Type"), ["application/manifest+json; charset=utf-8"]);
  });

  test("o leitor rejeita arquivos malformados", () => {
    assert.throws(() => parseHeaders("  X-Test: 1"), /fora de um caminho/);
    assert.throws(() => parseHeaders("assets/*\n  X: 1"), /começar com "\/"/);
    assert.throws(() => parseHeaders("/*\n  sem-dois-pontos"), /Nome: valor/);
    assert.deepEqual(headersFor(parseHeaders("# nota\n/a/*\n  X: 1\n/b\n  Y: 2"), "/a/c.js"), [["X", "1"]]);
  });
});

describe("netlify.toml", () => {
  const toml = read("netlify.toml");
  const value = (key: string) => new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"`, "m").exec(toml)?.[1];

  test("publica dist/ com o build do projeto", () => {
    assert.equal(value("publish"), "dist");
    assert.equal(value("command"), "npm run build");
  });

  test("versões de Node e Bun compatíveis com package.json", () => {
    const pkg = JSON.parse(read("package.json")) as { engines: { node: string; bun: string }; scripts: Record<string, string> };
    assert.equal(pkg.scripts.build, "bun tools/build.ts");
    const minNode = Number(/>=(\d+)/.exec(pkg.engines.node)?.[1]);
    assert.ok(Number(value("NODE_VERSION")) >= minNode);
    const [major, minor] = (value("BUN_VERSION") ?? "").split(".").map(Number);
    const [minMajor, minMinor] = (/>=([\d.]+)/.exec(pkg.engines.bun)?.[1] ?? "").split(".").map(Number);
    assert.ok(major! > minMajor! || (major === minMajor && minor! >= minMinor!));
    assert.equal(value("NPM_FLAGS"), "--omit=dev", "o build não precisa das ferramentas de teste");
  });

  test("o build só usa dependências de execução", () => {
    const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    const build = read("tools/build.ts");
    for (const dev of Object.keys(pkg.devDependencies)) assert.ok(!build.includes(`from "${dev}`), `tools/build.ts importa ${dev}`);
  });
});
