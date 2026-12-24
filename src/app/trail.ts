// De onde se veio, sem depender do que o navegador não conta: a entrada do histórico de cada tela da loja guarda o endereço da
// anterior. Serve para "fechar" e "voltar" desfazerem a visita, em vez de empilhar outra igual por cima (o voltar do aparelho a
// reabriria). As outras telas não escrevem nada no histórico: escrever nele no meio de um recarregar pode cancelá-lo.

interface Mark {
  from?: string | null;
}
const mark = (): Mark | null => (history.state && typeof history.state === "object" ? (history.state as Mark) : null);
/** As telas que têm fechar ou voltar para onde se estava. */
const keeps = (hash: string): boolean => /^#\/jogo\/(loja|inventario|equipamento|moedas)\b/.test(hash);

let current = "";
/** A próxima troca de endereço substitui a entrada atual: a anterior continua a mesma. */
let replacing = false;
let from: string | null = null;

/** Lê a marca desta entrada; se for nova e de uma tela da loja, grava. */
function arrive(previous: string | null): void {
  const s = mark();
  // já marcada = voltou ou avançou até ela
  from = s && "from" in s ? (s.from ?? null) : previous;
  current = location.hash;
  if (keeps(current) && !(s && "from" in s)) history.replaceState({ ...s, from }, "");
}

if (typeof window !== "undefined" && typeof history !== "undefined") {
  arrive(null);
  window.addEventListener("hashchange", () => {
    arrive(replacing ? from : current);
    replacing = false;
  });
}

/** O endereço da tela anterior; null = o app abriu aqui. */
export const cameFrom = (): string | null => from;

/** Troca o endereço sem criar entrada no histórico (ex.: navegar entre dias). */
export function replaceHash(hash: string): void {
  const next = hash.startsWith("#") ? hash : `#${hash}`;
  if (next !== location.hash) replacing = true;
  window.location.replace(next);
}

/** Sai desta tela para `href`: se foi de lá que se veio, volta; senão, troca esta entrada pela de lá. */
export function leaveTo(href: string): void {
  if (from === href) history.back();
  else replaceHash(href);
}

/** Para links de fechar e de voltar: o toque simples sai da tela; abrir em outra aba continua funcionando. */
export function leaveOnClick(href: string) {
  return (e: { button: number; metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean; preventDefault: () => void }): void => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    leaveTo(href);
  };
}
