// Conteúdo embutido na própria página, para a versão em arquivo único (ASCEND.html, aberto sem servidor).
// Na versão normal nada vem embutido: as funções devolvem null e o app busca os arquivos como sempre.

/** Texto de um arquivo do app embutido na página (ex.: "library/exercicios-v2.json"), ou null. */
export function embeddedText(path: string): string | null {
  if (typeof document === "undefined") return null;
  for (const el of document.querySelectorAll<HTMLScriptElement>('script[type="text/plain"][data-embedded]')) {
    if (el.dataset.embedded === path) return el.textContent;
  }
  return null;
}

const blobUrls = new Map<string, string>();

/** Endereço de um arquivo do app para abrir num link: o próprio arquivo, ou uma cópia local do texto embutido. */
export function assetHref(path: string): string {
  const cached = blobUrls.get(path);
  if (cached) return cached;
  const text = embeddedText(path);
  if (text === null || typeof URL.createObjectURL !== "function") return `./${path}`;
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  blobUrls.set(path, url);
  return url;
}
