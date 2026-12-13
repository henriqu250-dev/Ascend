// "⋯" da Rotina: reordenar a aba aberta e ver os itens pausados (para retomar).
import { useServices } from "../../app/services.ts";
import type { RoutineItem, RoutinePeriod } from "../../domain/routine/types.ts";
import { metaLabel } from "../../domain/routine/routine.ts";
import type { DayKey } from "../../domain/time/dates.ts";
import { BottomSheet, Button, IconButton } from "../../ui/index.ts";
import { IconArrowDown, IconArrowUp, IconUnarchive } from "../../ui/icons.ts";
import { moveItem, setPaused } from "./state.ts";

const TAB_NAME: Record<RoutinePeriod, string> = { dia: "Diário", semana: "Semanal", mes: "Mensal" };

export type MenuView = "menu" | "ordem" | "pausados" | null;

export function RoutineMenu({ view, setView, items, period, today }: { view: MenuView; setView: (v: MenuView) => void; items: readonly RoutineItem[]; period: RoutinePeriod; today: DayKey }) {
  const services = useServices();
  const tab = items.filter((i) => i.period === period && !i.paused).sort((a, b) => a.order - b.order);
  const paused = items.filter((i) => i.paused).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const close = () => setView(null);

  return (
    <>
      <BottomSheet open={view === "menu"} onClose={close} title="Rotina">
        <div className="routine-menu">
          <Button fullWidth icon={<IconArrowUp />} disabled={tab.length < 2} onClick={() => setView("ordem")}>
            {`Reordenar o ${TAB_NAME[period]}`}
          </Button>
          <Button fullWidth icon={<IconUnarchive />} onClick={() => setView("pausados")}>
            {paused.length ? `Pausados (${paused.length})` : "Pausados"}
          </Button>
        </div>
      </BottomSheet>

      <BottomSheet
        open={view === "ordem"}
        onClose={close}
        title={`Reordenar o ${TAB_NAME[period]}`}
        description="A lista fica nesta ordem; marcar um item não muda o lugar dele."
        actions={
          <Button variant="primary" fullWidth onClick={close}>
            Pronto
          </Button>
        }
      >
        <ol className="routine-order">
          {tab.map((i, at) => (
            <li key={i.id}>
              <span className="routine-order__name">{i.name}</span>
              <span className="routine-order__btns">
                {at > 0 ? <IconButton label={`Subir ${i.name}`} icon={<IconArrowUp />} onClick={() => void moveItem(services, i.id, -1).catch(() => undefined)} /> : <span className="routine-order__gap" />}
                {at < tab.length - 1 ? <IconButton label={`Descer ${i.name}`} icon={<IconArrowDown />} onClick={() => void moveItem(services, i.id, 1).catch(() => undefined)} /> : <span className="routine-order__gap" />}
              </span>
            </li>
          ))}
        </ol>
      </BottomSheet>

      <BottomSheet open={view === "pausados"} onClose={close} title="Pausados" description="Itens pausados não aparecem nas listas nem contam no progresso. O que já foi marcado continua guardado.">
        {paused.length ? (
          <ul className="routine-order">
            {paused.map((i) => (
              <li key={i.id}>
                <span className="routine-order__name">
                  {i.name}
                  <small>{`${TAB_NAME[i.period]} · ${metaLabel(i, today)}`}</small>
                </span>
                <Button size="sm" onClick={() => void setPaused(services, i, false).catch(() => undefined)}>
                  Retomar
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="routine-menu__empty">Nenhum item pausado.</p>
        )}
      </BottomSheet>
    </>
  );
}
