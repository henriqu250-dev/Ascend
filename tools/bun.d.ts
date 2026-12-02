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
}
declare const Bun: {
  build(config: BunBuildConfig): Promise<BunBuildResult>;
};
interface ImportMeta {
  dir: string;
}
