// As falas do mercador. Ele reage ao que acontece na loja; nada aqui promete efeito, preço ou item que não exista.
import { plural } from "../../../domain/shared/format.ts";

const HELLO = { manha: "Bom dia", tarde: "Boa tarde", noite: "Boa noite" } as const;

export function greeting(hour: number, name: string, coins: number): string {
  const hello = `${hour >= 4 && hour < 12 ? HELLO.manha : hour >= 12 && hour < 18 ? HELLO.tarde : HELLO.noite}${name ? `, ${name}` : ""}!`;
  return coins > 0 ? `${hello} Chegue mais, a lâmina está afiada hoje.` : `${hello} Bolso vazio? Olhar não custa nada.`;
}

/** Ao tocar nele, uma de cada vez. */
export const CHAT: readonly string[] = [
  "O livro? É a lista de quem me deve. Você está limpo.",
  "Moeda aqui vem de nível, de chefe e de favor pra vila.",
  "Cada moeda dessas você suou pra ganhar. Escolha bem.",
  "Elmo de um, bota de outro: aqui tudo combina.",
  "Os bichos daqui comem melhor do que eu.",
];

export const sayMissing = (name: string, missing: number): string => `${name}? Bom gosto. Só ${missing === 1 ? "falta" : "faltam"} ${plural(missing, "moeda", "moedas")}.`;
export const saySoon = (drawn: boolean): string => (drawn ? "Essa ainda não tem preço. Olhe à vontade." : "Esse ainda está na estrada. Volte outro dia.");
export const sayBought = (name: string): string => `Negócio fechado! ${name} vai com você.`;
