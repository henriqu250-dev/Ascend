import { useEffect, useState } from "react";
import { useServices } from "../../../app/services.ts";
import { replaceHash, useAppLocation } from "../../../app/hooks.ts";
import { nutritionHref } from "../../../app/router.ts";
import { settingsStore } from "../../../app/state.ts";
import type { FoodEntry } from "../../../domain/nutrition/entries.ts";
import { formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import { dietDayTotals, mealsOfDiet, mealTotals, renameDiet, weekdaysLabel } from "../../../domain/nutrition/plan.ts";
import type { Diet, PlanMeal } from "../../../domain/nutrition/types.ts";
import { plural } from "../../../domain/shared/format.ts";
import { addDays, weekdayLongLabel, weekdayOfKey, weekdayOrder, weekdayShortLabel, type DayKey } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, Chip, ConfirmSheet, EmptyState, GroupedList, IconButton, LinkButton, ListRow, showToast, useStore } from "../../../ui/index.ts";
import { IconAdd, IconBack, IconCheck, IconDelete, IconDuplicate, IconEdit, IconMore, IconNutrition } from "../../../ui/icons.ts";
import { MealEditorSheet } from "../plan/MealEditorSheet.tsx";
import { activeDietId, createNewDiet, deleteDiet, duplicateDiet, saveDiet, setActiveDiet, useEntries, useNutrition, useToday } from "../state.ts";
import { DietNameSheet } from "./DietNameSheet.tsx";
import { DietRevisionCard, DietTemplateCard } from "./DietTemplateCard.tsx";
import { DIET_TEMPLATES, isDietTemplateInstalled, outdatedDiet } from "../../../domain/nutrition/dietTemplates.ts";

/** Total de um dia da dieta e se ele muda conforme o dia da semana. */
function dietSummary(plan: readonly PlanMeal[], diet: Diet, today: DayKey, entries: ReadonlyMap<string, FoodEntry>) {
  const meals = mealsOfDiet(plan, diet.id);
  const varies = meals.some((m) => m.weekdays.length < 7);
  return { meals, varies, today: dietDayTotals(plan, diet.id, today, entries) };
}

/** Dietas salvas: lista, criação e o detalhe de cada uma (refeições, totais e ações). */
export function DietsSection() {
  const services = useServices();
  const state = useNutrition();
  const entries = useEntries();
  const today = useToday();
  const location = useAppLocation();
  const [creating, setCreating] = useState(false);
  const [newMealFor, setNewMealFor] = useState<string | null>(null);

  const active = activeDietId(state);
  const dietParam = location.params.dieta;
  const diet = dietParam ? (state.diets.find((d) => d.id === dietParam) ?? null) : null;

  // #/alimentacao/dietas?nova=1: atalho do Início e do Dia para montar a primeira refeição.
  useEffect(() => {
    if (location.params.nova !== "1" || !state.loaded) return;
    const target = active ?? state.diets[0]?.id ?? null;
    if (target) {
      replaceHash(nutritionHref("dietas", { dieta: target }));
      setNewMealFor(target);
    } else {
      replaceHash(nutritionHref("dietas"));
      setCreating(true);
    }
  }, [location.params.nova, state.loaded]);

  if (diet) return <DietDetail diet={diet} openNewMeal={newMealFor === diet.id} onNewMealHandled={() => setNewMealFor(null)} />;

  const sorted = [...state.diets].sort((a, b) => Number(b.id === active) - Number(a.id === active) || a.name.localeCompare(b.name, "pt-BR"));
  const templates = state.loaded ? DIET_TEMPLATES.filter((t) => !isDietTemplateInstalled(state.diets, t)) : [];
  const revisions = state.loaded
    ? DIET_TEMPLATES.flatMap((template) => {
        const old = outdatedDiet(state.diets, state.plan, template);
        return old ? [{ template, diet: old }] : [];
      })
    : [];
  return (
    <div className="screen-stack">
      {revisions.map(({ template, diet: d }) => (
        <DietRevisionCard key={d.id} template={template} diet={d} />
      ))}
      {templates.map((t) => (
        <DietTemplateCard key={t.id} template={t} />
      ))}
      {sorted.length === 0 ? (
        <EmptyState
          icon={<IconNutrition />}
          title="Monte sua dieta"
          action={
            <Button variant="primary" icon={<IconAdd />} onClick={() => setCreating(true)}>
              Criar dieta
            </Button>
          }
        >
          Uma dieta reúne suas refeições, com horários e alimentos. Monte quantas quiser (ex.: dia de treino e dia de descanso) e escolha qual seguir em cada dia.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar toolbar--end">
            <Button variant="primary" icon={<IconAdd />} onClick={() => setCreating(true)}>
              Nova dieta
            </Button>
          </div>
          <GroupedList label="Dietas">
            {sorted.map((d) => {
              const sum = dietSummary(state.plan, d, today, entries);
              return (
                <ListRow
                  key={d.id}
                  title={d.name}
                  trailing={d.id === active ? "Ativa" : undefined}
                  detail={`${plural(sum.meals.length, "refeição", "refeições")}, ≈ ${formatKcal(sum.today.kcal)} kcal ${sum.varies ? "hoje" : "por dia"}`}
                  href={nutritionHref("dietas", { dieta: d.id })}
                />
              );
            })}
          </GroupedList>
          <p className="section-note">A dieta ativa vale em todos os dias. No Dia, você pode escolher outra só para aquela data.</p>
        </>
      )}
      <DietNameSheet
        open={creating}
        diet={null}
        onClose={() => setCreating(false)}
        onSubmit={async (name) => {
          try {
            const created = await createNewDiet(services, name);
            setCreating(false);
            showToast({ tone: "success", message: "Dieta criada. Agora adicione as refeições." });
            replaceHash(nutritionHref("dietas", { dieta: created.id }));
            setNewMealFor(created.id);
          } catch {
            showToast({ tone: "error", message: "Não foi possível criar a dieta." });
          }
        }}
      />
    </div>
  );
}

function DietDetail({ diet, openNewMeal, onNewMealHandled }: { diet: Diet; openNewMeal: boolean; onNewMealHandled: () => void }) {
  const services = useServices();
  const state = useNutrition();
  const entries = useEntries();
  const today = useToday();
  const settings = useStore(settingsStore);
  const [editor, setEditor] = useState<{ meal: PlanMeal | null } | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // "⋯" ao lado do nome (13/12/2026): renomear, duplicar e excluir à mão, sem rolar até o fim.
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [weekday, setWeekday] = useState(weekdayOfKey(today));

  useEffect(() => {
    if (!openNewMeal) return;
    setEditor({ meal: null });
    onNewMealHandled();
  }, [openNewMeal]);

  const isActive = activeDietId(state) === diet.id;
  const meals = mealsOfDiet(state.plan, diet.id);
  const varies = meals.some((m) => m.weekdays.length < 7);
  // Um dia de referência com o dia da semana escolhido, para somar as refeições daquele dia.
  const refDay = addDays(today, (weekday - weekdayOfKey(today) + 7) % 7);
  const totals = dietDayTotals(state.plan, diet.id, refDay, entries);
  const weekStart = settings?.weekStartsOn ?? 1;

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      showToast({ tone: "success", message });
    } catch {
      showToast({ tone: "error", message: "Não foi possível concluir. Tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen-stack">
      <div>
        <LinkButton variant="quiet" href={nutritionHref("dietas")} icon={<IconBack />}>
          Todas as dietas
        </LinkButton>
      </div>
      <div className="diet-head">
        <div className="diet-head__row">
          <h2 className="diet-head__name">{diet.name}</h2>
          <IconButton label="Opções da dieta" icon={<IconMore />} onClick={() => setMenu(true)} />
        </div>
        {isActive ? (
          <p className="diet-head__status">
            <IconCheck aria-hidden="true" /> Dieta ativa: vale em todos os dias sem outra escolha.
          </p>
        ) : (
          <Button size="sm" loading={busy} onClick={() => void run(() => setActiveDiet(services, diet.id), `"${diet.name}" agora é a dieta ativa.`)}>
            Usar como dieta ativa
          </Button>
        )}
      </div>

      <section className="nutri-summary" aria-label="Total da dieta">
        <p className="nutri-summary__kcal num">≈ {formatKcal(totals.kcal)} kcal</p>
        <p className="nutri-summary__ref num">{formatMacros(totals)}</p>
        {varies ? (
          <>
            <p className="nutri-summary__ref">Total de {weekdayLongLabel(weekday)} (as refeições variam por dia da semana).</p>
            <div className="chips chips--flat" role="group" aria-label="Dia da semana do total">
              {weekdayOrder(weekStart).map((d) => (
                <Chip key={d} pressed={d === weekday} onClick={() => setWeekday(d)}>
                  {weekdayShortLabel(d)}
                </Chip>
              ))}
            </div>
          </>
        ) : (
          <p className="nutri-summary__ref">Total por dia. Valores estimados.</p>
        )}
      </section>

      {meals.length === 0 ? (
        <EmptyState
          icon={<IconNutrition />}
          title="Nenhuma refeição nesta dieta"
          action={
            <Button variant="primary" icon={<IconAdd />} onClick={() => setEditor({ meal: null })}>
              Criar primeira refeição
            </Button>
          }
        >
          Crie as refeições com nome, horário, dias da semana e alimentos. Nada vem pronto: a dieta é sua.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar toolbar--end">
            <Button variant="primary" icon={<IconAdd />} onClick={() => setEditor({ meal: null })}>
              Nova refeição
            </Button>
          </div>
          <GroupedList label="Refeições da dieta">
            {meals.map((m) => {
              const t = mealTotals(m, entries);
              return (
                <ListRow
                  key={m.id}
                  title={m.name}
                  trailing={<span className="num">{m.time}</span>}
                  detail={`${weekdaysLabel(m.weekdays, weekStart)}, ${plural(m.items.length, "item", "itens")}, ≈ ${formatKcal(t.kcal)} kcal, ${formatMacros(t)}`}
                  onClick={() => setEditor({ meal: m })}
                />
              );
            })}
          </GroupedList>
          <p className="section-note">As refeições aparecem em ordem de horário. O dia vira às 04:00: uma ceia às 00:30 vem depois do jantar.</p>
        </>
      )}

      <div className="diet-manage">
        <Button variant="quiet" icon={<IconEdit />} onClick={() => setRenaming(true)}>
          Renomear
        </Button>
        <Button variant="quiet" icon={<IconDuplicate />} disabled={busy} onClick={() => void run(() => duplicateDiet(services, diet), "Dieta duplicada.")}>
          Duplicar dieta
        </Button>
        <Button variant="quiet" icon={<IconDelete />} onClick={() => setConfirmDelete(true)}>
          Excluir dieta
        </Button>
      </div>

      <BottomSheet open={menu} onClose={() => setMenu(false)} title={diet.name}>
        <div className="diet-menu">
          <Button
            fullWidth
            icon={<IconEdit />}
            onClick={() => {
              setMenu(false);
              setRenaming(true);
            }}
          >
            Renomear
          </Button>
          <Button
            fullWidth
            icon={<IconDuplicate />}
            disabled={busy}
            onClick={() => {
              setMenu(false);
              void run(() => duplicateDiet(services, diet), "Dieta duplicada.");
            }}
          >
            Duplicar dieta
          </Button>
          <Button
            fullWidth
            variant="danger"
            icon={<IconDelete />}
            onClick={() => {
              setMenu(false);
              setConfirmDelete(true);
            }}
          >
            Excluir dieta
          </Button>
        </div>
      </BottomSheet>
      <MealEditorSheet open={editor !== null} meal={editor?.meal ?? null} dietId={diet.id} onClose={() => setEditor(null)} />
      <DietNameSheet
        open={renaming}
        diet={diet}
        onClose={() => setRenaming(false)}
        onSubmit={async (name) => {
          try {
            await saveDiet(services, renameDiet(diet, name, new Date()));
            setRenaming(false);
            showToast({ tone: "success", message: "Dieta renomeada." });
          } catch {
            showToast({ tone: "error", message: "Não foi possível renomear a dieta." });
          }
        }}
      />
      <ConfirmSheet
        open={confirmDelete}
        title={`Excluir "${diet.name}"?`}
        description={`As ${plural(meals.length, "refeição", "refeições")} desta dieta saem dos próximos dias. O que já foi registrado continua no histórico.`}
        confirmLabel="Excluir dieta"
        busy={busy}
        onConfirm={() =>
          void (async () => {
            setBusy(true);
            try {
              await deleteDiet(services, diet.id);
              showToast({ tone: "success", message: "Dieta excluída." });
              setConfirmDelete(false);
              replaceHash(nutritionHref("dietas"));
            } catch {
              showToast({ tone: "error", message: "Não foi possível excluir a dieta." });
            } finally {
              setBusy(false);
            }
          })()
        }
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
