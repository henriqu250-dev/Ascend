// Servidor estático mínimo para pré-visualização e testes (não é usado em produção).
// - Resolve a pasta raiz a cada requisição (permite trocar o build durante os testes).
// - Aplica o _headers da pasta (como a Netlify): os testes rodam com os cabeçalhos de produção.
// - Sem _headers: sw.js e index.html sem cache HTTP; arquivos com hash em /assets/ imutáveis.
// Uso: node tools/serve.ts <pasta> [porta]
import http from "node:http";
import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { headersFor, parseHeaders } from "./headers.ts";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};

export interface StaticServer {
  url: string;
  port: number;
  close(): Promise<void>;
}

export function startServer(root: string, port = 0): Promise<StaticServer> {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith("/")) pathname += "index.html";
      const base = await fs.realpath(root);
      const file = path.normalize(path.join(base, pathname));
      if (!file.startsWith(base + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      const stat = await fs.stat(file).catch(() => null);
      if (!stat || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Não encontrado");
        return;
      }
      if (path.basename(file) === "_headers") {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Não encontrado");
        return;
      }
      const headers: Record<string, string> = {
        "Content-Type": MIME[path.extname(file)] ?? "application/octet-stream",
        "Content-Length": String(stat.size),
        "Cache-Control": pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      };
      const rulesText = await fs.readFile(path.join(base, "_headers"), "utf8").catch(() => null);
      if (rulesText !== null) {
        const requested = decodeURIComponent(url.pathname);
        for (const [name, value] of headersFor(parseHeaders(rulesText), requested)) headers[name] = value;
      }
      res.writeHead(200, headers);
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      createReadStream(file).pipe(res);
    } catch {
      res.writeHead(500).end();
    }
  });

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const address = server.address();
      const actual = typeof address === "object" && address ? address.port : port;
      resolve({
        url: `http://127.0.0.1:${actual}`,
        port: actual,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections();
            server.close(() => done());
          }),
      });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2] ?? "dist");
  const port = Number(process.argv[3] ?? 4173);
  const s = await startServer(root, port);
  console.log(`Servindo ${root} em ${s.url}`);
}
