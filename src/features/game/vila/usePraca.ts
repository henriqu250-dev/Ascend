// A praça para as telas do jogo: confere ao abrir, ao voltar para o app e quando o relógio da tela anda (o mesmo useNow da
// virada do dia). A hora que vale é a gravada; nenhum contador próprio.
import { useEffect, useRef, useState } from "react";
import { useNow } from "../../../app/hooks.ts";
import { useServices } from "../../../app/services.ts";
import type { NpcId } from "../../../domain/game/missoes.ts";
import { squareAt, type SquareState } from "../../../domain/game/praca.ts";

/** `ready`: os dados do jogo já chegaram. `hold`: há uma conversa aberta, e ninguém entra nem sai até ela acabar. */
export function usePraca(ready: boolean, host: NpcId | null, hold: boolean): SquareState | null {
  const services = useServices();
  const now = useNow();
  const [square, setSquare] = useState<SquareState | null>(null);
  const held = useRef(hold);
  held.current = hold;
  useEffect(() => {
    if (!ready || hold) return undefined;
    let alive = true;
    const show = (next: (cur: SquareState | null) => SquareState) => alive && !held.current && setSquare(next);
    services.square.visit(new Date(), host).then(
      (next) => show((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur! : next)),
      // não deu para gravar: a praça vale só para esta visita
      () => show((cur) => squareAt(cur, Date.now(), host, Math.random)),
    );
    return () => {
      alive = false;
    };
  }, [services, ready, host, hold, now]);
  return square;
}
