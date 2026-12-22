// O cartão da Evolução no Início: nível, XP e os seis atributos, lidos dos dados reais. Leva à tela Evolução.
// Não começa o jogo sozinho: sem registro, só convida (o jogo começa na primeira visita).
import { gameHref } from "../../../app/router.ts";
import { ATTRIBUTE_NAMES } from "../../../domain/game/attributes.ts";
import { Card, ProgressBar } from "../../../ui/index.ts";
import { IconRecord } from "../../../ui/icons.ts";
import { useGame } from "../useGame.ts";
import "./Evolution.css";

export function EvolutionCard() {
  const { loaded } = useGame({ start: false });
  const ready = loaded.status === "ready" ? loaded : null;
  const s = ready?.game.state;
  return (
    <Card title="Evolução" icon={<IconRecord />} href={`${gameHref("evolucao")}?de=inicio`} aside={s ? `Nível ${s.level}` : undefined}>
      {ready && s ? (
        <>
          <ProgressBar value={s.xp / s.xpMax} label={`Nível geral: ${s.xp} de ${s.xpMax} XP`} />
          <span>{`${s.xp} de ${s.xpMax} XP`}</span>
          <span className="evolution-card__attributes">
            {ready.attributes.map((a) => (
              <span key={a.id} className="evolution-card__attribute">
                {ATTRIBUTE_NAMES[a.id]} <b>{a.level}</b>
              </span>
            ))}
          </span>
        </>
      ) : (
        <span>{loaded.status === "error" ? "Não foi possível ler agora. Toque para tentar de novo." : loaded.status === "loading" ? "Carregando…" : "Veja seu nível e os seis atributos."}</span>
      )}
    </Card>
  );
}
