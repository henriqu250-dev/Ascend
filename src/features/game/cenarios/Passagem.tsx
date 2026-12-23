// A passagem de um ambiente para outro (RPG, Etapa 5): a tela fecha com o nome do lugar e abre quando ele está pronto. Não
// recebe toques e não aparece com "reduzir movimento" nem ao voltar para o mesmo lugar (da Casa para a luta, por exemplo).
import { useEffect, useState } from "react";
import { prefersMotion } from "../GameCanvas.tsx";
import { AMBIENTES, type AmbienteId } from "./ambientes.ts";
import "./Passagem.css";

/** Onde o jogador estava por último, nesta sessão. */
let last: AmbienteId | null = null;
export const PASSAGE_MS = 1300;

export function Passagem({ to, ready }: { to: AmbienteId; ready: boolean }) {
  const [on, setOn] = useState(() => prefersMotion() && last !== to);
  useEffect(() => {
    last = to;
  }, [to]);
  useEffect(() => {
    if (!on || !ready) return undefined;
    const timer = setTimeout(() => setOn(false), PASSAGE_MS);
    return () => clearTimeout(timer);
  }, [on, ready]);
  if (!on) return null;
  return (
    <div className="passage" data-open={ready} aria-hidden="true">
      <div className="passage__cover" />
      <p className="passage__name">{AMBIENTES[to].name}</p>
    </div>
  );
}
