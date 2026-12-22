// Rotina (escopo aprovado em 13/12/2026, docs/rotina-escopo.md): hábitos, deveres e lembretes em
// Diário, Semanal e Mensal. Cada item tem o espaço do check, que carrega e vira check.
import { ATTRIBUTE_NAMES, DEFAULT_ATTRIBUTE } from "../../domain/game/attributes.ts";
import { useEffect, useRef, useState } from "react";
import { useNow } from "../../app/hooks.ts";
import { useServices } from "../../app/services.ts";
import { progressOf } from "../../domain/routine/routine.ts";
import type { RoutineItem, RoutinePeriod, RoutineRow } from "../../domain/routine/types.ts";
import { deviceTimeZone, formatLongDate } from "../../domain/time/dates.ts";
import { EmptyState, IconButton, ScreenHeader, SegmentedControl, cx } from "../../ui/index.ts";
import { IconAdd, IconMore, IconRoutine } from "../../ui/icons.ts";
import { CheckButton } from "./CheckButton.tsx";
import { ItemSheet } from "./ItemSheet.tsx";
import { RoutineMenu, type MenuView } from "./RoutineMenu.tsx";
import { setCount, useRoutine, useRows } from "./state.ts";
import "./Routine.css";

const DONE_LABEL: Record<RoutinePeriod, [string, string]> = {
  dia: ["feitos hoje", "Tudo feito hoje"],
  semana: ["feitos na semana", "Tudo feito nesta semana"],
  mes: ["feitos no mês", "Tudo feito neste mês"],
};
const EMPTY: Record<RoutinePeriod, [string, string]> = {
  dia: ["Nada no Diário", "Hábitos, deveres e lembretes de todo dia (ou de alguns dias da semana) aparecem aqui."],
  semana: ["Nada no Semanal", "O que você faz uma ou algumas vezes por semana, como lavar a roupa ou meditar 3×."],
  mes: ["Nada no Mensal", "O que vence ou se repete uma vez por mês, como pagar o cartão ou fazer o backup."],
};

/** Anel do topo: o progresso da aba, que fecha e brilha uma vez quando tudo fica feito. */
function Summary({ period, rows }: { period: RoutinePeriod; rows: RoutineRow[] }) {
  const { done, total } = progressOf(rows);
  const all = total > 0 && done === total;
  const [glow, setGlow] = useState(false);
  const before = useRef({ period, all });
  useEffect(() => {
    // Brilha só quando o último item é marcado agora (não ao abrir a tela ou trocar de aba).
    if (before.current.period === period && all && !before.current.all) {
      setGlow(true);
      const t = setTimeout(() => setGlow(false), 1400);
      before.current = { period, all };
      return () => clearTimeout(t);
    }
    before.current = { period, all };
    return undefined;
  }, [period, all]);
  const share = total ? (done / total) * 100 : 0;
  return (
    <div className={cx("routine-sum", all && "is-all", glow && "is-glow")} role="status">
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle className="routine-sum__track" cx="26" cy="26" r="21" />
        <circle className="routine-sum__bar" cx="26" cy="26" r="21" pathLength={100} transform="rotate(-90 26 26)" style={{ strokeDasharray: `${share} 100`, opacity: done ? 1 : 0 }} />
      </svg>
      <div>
        <b className="num">{`${done} de ${total}`}</b>
        <span>{all ? DONE_LABEL[period][1] : DONE_LABEL[period][0]}</span>
      </div>
    </div>
  );
}

export function RoutineScreen() {
  const services = useServices();
  const now = useNow();
  const state = useRoutine();
  const [period, setPeriod] = useState<RoutinePeriod>("dia");
  const { rows, today } = useRows(period, services);
  const [sheet, setSheet] = useState<{ open: boolean; item: RoutineItem | null }>({ open: false, item: null });
  const [menu, setMenu] = useState<MenuView>(null);

  return (
    <div className="screen-stack routine">
      <ScreenHeader title="Rotina" subtitle={formatLongDate(now, deviceTimeZone())} actions={<IconButton label="Mais opções da Rotina" icon={<IconMore />} onClick={() => setMenu("menu")} />} />

      <div className="routine__tabs">
        <SegmentedControl
          legend="Período"
          name="routine-tab"
          value={period}
          options={[
            { value: "dia", label: "Diário" },
            { value: "semana", label: "Semanal" },
            { value: "mes", label: "Mensal" },
          ]}
          onChange={setPeriod}
        />
      </div>

      {rows.length ? (
        <>
          <Summary period={period} rows={rows} />
          <ul className="routine__list" aria-label={`Itens do ${period === "dia" ? "Diário" : period === "semana" ? "Semanal" : "Mensal"}`}>
            {rows.map((row) => (
              <li key={row.item.id} className={cx("routine__item", row.done && "is-done", row.near && "is-near")}>
                <CheckButton name={row.item.name} times={row.item.times} count={row.count} onChange={(n) => void setCount(services, row, n).catch(() => undefined)} />
                <button type="button" className="routine__text" onClick={() => setSheet({ open: true, item: row.item })}>
                  <span className="routine__name">{row.item.name}</span>
                  <span className="routine__meta">
                    {row.meta}
                    {row.item.times > 1 ? <span className="num">{` · ${row.count} de ${row.item.times}`}</span> : null}
                    {` · ${ATTRIBUTE_NAMES[row.item.attribute ?? DEFAULT_ATTRIBUTE]}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : state.loaded ? (
        <EmptyState icon={<IconRoutine />} title={EMPTY[period][0]}>
          {EMPTY[period][1]}
        </EmptyState>
      ) : null}

      <button type="button" className="routine__add" onClick={() => setSheet({ open: true, item: null })}>
        <IconAdd aria-hidden="true" />
        <span>Novo hábito, dever ou lembrete</span>
      </button>

      <ItemSheet open={sheet.open} item={sheet.item} period={period} today={today} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
      <RoutineMenu view={menu} setView={setMenu} items={state.items} period={period} today={today} />
    </div>
  );
}
