// Tipos mínimos da API do Bun usada por tools/build.ts.
interface BunBuildOutput {
  path: string;
  kind: string;
}
interface BunBuildResult {
  success: boolean;
  outputs: BunBuildOutput[];
  logs: unknown[];
}
/** Plugin de resolução (só o onResolve usado em "pacotes-reais"). */
interface BunPlugin {
  name: string;
  setup(build: { onResolve(options: { filter: RegExp }, callback: (args: { path: string; importer: string }) => { path: string }): void }): void;
}
interface BunBuildConfig {
  entrypoints: string[];
  outdir: string;
  naming?: string | { entry?: string; chunk?: string; asset?: string };
  minify?: boolean;
  target?: "browser" | "bun" | "node";
  format?: "esm" | "iife";
  sourcemap?: "none" | "linked" | "external" | "inline";
  define?: Record<string, string>;
  external?: string[];
  plugins?: BunPlugin[];
}
declare const Bun: {
  build(config: BunBuildConfig): Promise<BunBuildResult>;
};
interface ImportMeta {
  dir: string;
}
