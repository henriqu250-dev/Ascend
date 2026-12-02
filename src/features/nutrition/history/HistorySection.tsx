import { replaceHash, useAppLocation } from "../../../app/hooks.ts";
import { nutritionHref } from "../../../app/router.ts";
import { settingsStore } from "../../../app/state.ts";
import { buildDayView } from "../../../domain/nutrition/day.ts";
import { summarizeDay, weekAverage, type DaySummary } from "../../../domain/nutrition/history.ts";
import { formatGrams, formatKcal } from "../../../domain/nutrition/numbers.ts";
import { addDays, formatDayCompact, isDayKey, relativeDayLabel, weekOfKey, weekStartKey } from "../../../domain/time/dates.ts";
import { GroupedList, ListRow, LoadingRegion, Section, Skeleton, useStore, WeekBars, type WeekBar } from "../../../ui/index.ts";
import { IconBack, IconChevron } from "../../../ui/icons.ts";
import { foodsMap, useNutrition, useRangeRecords, useToday } from "../state.ts";

export function HistorySection() {
  const today = useToday();
  const settings = useStore(settingsStore);
  const weekStartsOn = settings?.weekStartsOn ?? 1;
  const location = useAppLocation();
  const currentStart = weekStartKey(today, weekStartsOn);
  const start = isDayKey(location.params.semana) ? weekStartKey(location.params.semana, weekStartsOn) : currentStart;
  const days = weekOfKey(start, weekStartsOn, today);
  const end = days[6]?.key ?? start;
  const records = useRangeRecords(start, end);
  const state = useNutrition();
  const goTo = (key: string) => replaceHash(nutritionHref("historico", { semana: key === currentStart ? undefined : key }));

  const summaries: Array<{ key: string; summary: DaySummary | null }> = days.map((d) => {
    if (!records || d.key > today) return { key: d.key, summary: null };
    const view = buildDayView({
      dayKey: d.key,
      todayKey: today,
      plan: state.plan,
      records: records.filter((r) => r.dayKey === d.key),
      foodsById: foodsMap(state.foods),
      closed: state.closedDays.has(d.key),
    });
    return { key: d.key, summary: summarizeDay(view) };
  });
  const bars: WeekBar[] = days.map((d, i) => {
    const s = summaries[i]?.summary ?? null;
    return {
      key: d.key,
      label: d.shortLabel,
      value: s?.hasRecords ? s.consumed.kcal : null,
      reference: s && (s.hasRecords || d.isToday) && s.planned.kcal > 0 ? s.planned.kcal : null,
      isToday: d.isToday,
    };
  });
  const avg = weekAverage(summaries.map((s) => s.summary).filter((s): s is DaySummary => s !== null));

  return (
    <div className="screen-stack">
      <div className="week-nav">
        <button type="button" className="day-nav__step" aria-label="Semana anterior" onClick={() => goTo(addDays(start, -7))}>
          <IconBack aria-hidden="true" />
        </button>
        <p className="week-nav__label">
          {formatDayCompact(start)} a {formatDayCompact(end)}
        </p>
        <button type="button" className="day-nav__step" aria-label="Semana seguinte" disabled={start >= currentStart} onClick={() => goTo(addDays(start, 7))}>
          <IconChevron aria-hidden="true" />
        </button>
      </div>

      {!records ? (
        <LoadingRegion label="Carregando o histórico">
          <Skeleton shape="block" />
        </LoadingRegion>
      ) : (
        <>
          <WeekBars bars={bars} goal={state.goals?.kcal ?? null} title="Calorias consumidas e planejadas por dia" formatValue={(n) => `${formatKcal(n)} kcal`} />
          <Section title="Média da semana">
            {avg.days === 0 ? (
              <p className="section-note">Nenhum dia com registros nesta semana.</p>
            ) : (
              <p className="history__avg num">
                ≈ {formatKcal(avg.consumed.kcal)} kcal por dia, P {formatGrams(avg.consumed.protein)} g, C {formatGrams(avg.consumed.carbs)} g, G {formatGrams(avg.consumed.fat)} g.{" "}
                <span className="history__days">
                  Média de {avg.days} {avg.days === 1 ? "dia" : "dias"} com registros.
                </span>
              </p>
            )}
          </Section>
          <GroupedList label="Dias da semana">
            {days.map((d, i) => {
              const s = summaries[i]?.summary ?? null;
              const detail = d.key > today ? "Ainda não chegou" : s?.hasRecords ? `${formatKcal(s.consumed.kcal)} de ${formatKcal(s.planned.kcal)} kcal, ${s.consumedMeals} de ${s.activeMeals} refeições` : "Sem registros";
              return <ListRow key={d.key} title={relativeDayLabel(d.key, today)} detail={detail} href={nutritionHref("dia", { dia: d.key === today ? undefined : d.key })} />;
            })}
          </GroupedList>
        </>
      )}
    </div>
  );
}
