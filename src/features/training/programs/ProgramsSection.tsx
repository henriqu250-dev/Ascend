// Fichas: lista, detalhe da ficha (dias) e detalhe do dia (exercícios). Cada ação grava na hora.
import { useEffect, useState } from "react";
import { replaceHash, useAppLocation } from "../../../app/hooks.ts";
import { trainingHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { settingsStore } from "../../../app/state.ts";
import { plural } from "../../../domain/shared/format.ts";
import { describeConfig, weekdaysShort } from "../../../domain/training/format.ts";
import type { CatalogEntry } from "../../../domain/training/library.ts";
import { ActiveSessionError, TemplateInstalledError } from "../../../data/repositories/trainingRepository.ts";
import { isTemplateInstalled, PROGRAM_TEMPLATES, type ProgramTemplate } from "../../../domain/training/templates.ts";
import {
  addDay,
  addExercises,
  configForNewItem,
  createProgram as createProgramData,
  duplicateDay,
  duplicateProgram,
  moveDay,
  moveExercise,
  removeDay,
  removeExercise,
  replaceExercise,
  updateDay,
  updateExerciseConfig,
  updateProgramFields,
} from "../../../domain/training/program.ts";
import type { ExerciseConfig, ProgramDay, ProgramExercise, TrainingProgram } from "../../../domain/training/types.ts";
import type { ValidationResult } from "../../../domain/shared/validation.ts";
import { Button, ConfirmSheet, EmptyState, GroupedList, LinkButton, showToast, useStore } from "../../../ui/index.ts";
import { IconAdd, IconAddMany, IconArchive, IconBack, IconCheck, IconDelete, IconDuplicate, IconEdit, IconPlay, IconTraining, IconUnarchive } from "../../../ui/icons.ts";
import { ExerciseHelpSheet } from "../library/ExerciseHelpSheet.tsx";
import { ExercisePickerSheet } from "../library/ExercisesSection.tsx";
import { MoveButtons, TrainingRow } from "../shared/Rows.tsx";
import { activeProgram, archiveProgram, createProgram, deleteProgram, installTemplate, newId, saveProgram, setActiveProgram, startDaySession, useCatalog, useTraining } from "../state.ts";
import { DaySheet, ProgramFieldsSheet } from "./Sheets.tsx";
import { ExerciseConfigSheet } from "./ExerciseConfigSheet.tsx";

function useWeekStart() {
  return useStore(settingsStore)?.weekStartsOn ?? 1;
}

/** Executa uma ação que grava, com aviso de sucesso ou erro. Devolve se deu certo. */
async function run(action: () => Promise<unknown>, success: string, failure = "Não foi possível salvar. Tente de novo."): Promise<boolean> {
  try {
    await action();
    if (success) showToast({ tone: "success", message: success });
    return true;
  } catch {
    showToast({ tone: "error", message: failure });
    return false;
  }
}

/** Aplica uma mudança pura na ficha e grava; erros de validação viram aviso. */
async function apply(services: ReturnType<typeof useServices>, result: ValidationResult<TrainingProgram>, success: string): Promise<boolean> {
  if (!result.ok) {
    showToast({ tone: "error", message: Object.values(result.errors)[0] ?? "Não foi possível salvar." });
    return false;
  }
  return run(() => saveProgram(services, result.value), success);
}

function dayDetail(day: ProgramDay, weekStart: 0 | 1): string {
  const parts = [weekdaysShort(day.weekdays, weekStart) ?? "Sem dia fixo", plural(day.exercises.length, "exercício", "exercícios")];
  if (day.estimatedMinutes) parts.push(`cerca de ${day.estimatedMinutes} min`);
  return parts.join(", ");
}

export function ProgramsSection() {
  const services = useServices();
  const state = useTraining();
  const location = useAppLocation();
  const [creating, setCreating] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const program = location.params.ficha ? state.programs.find((p) => p.id === location.params.ficha) : undefined;
  const day = program && location.params.dia ? program.days.find((d) => d.id === location.params.dia) : undefined;

  // #/treino/fichas?nova=1: atalho do cartão "Monte sua ficha".
  useEffect(() => {
    if (location.params.nova !== "1" || !state.loaded) return;
    replaceHash(trainingHref("fichas"));
    setCreating(true);
  }, [location.params.nova, state.loaded]);

  // Endereço de ficha ou dia que não existe mais (ex.: excluído em outra aba): volta para o nível de cima.
  useEffect(() => {
    if (!state.loaded) return;
    if (location.params.ficha && !program) replaceHash(trainingHref("fichas"));
    else if (program && location.params.dia && !day) replaceHash(trainingHref("fichas", { ficha: program.id }));
  }, [state.loaded, location.params.ficha, location.params.dia, program, day]);

  if (program && day) return <DayDetail program={program} day={day} />;
  if (program) return <ProgramDetail program={program} />;

  const templates = PROGRAM_TEMPLATES.filter((t) => !isTemplateInstalled(state.programs, t));
  const active = activeProgram(state);
  const current = state.programs.filter((p) => !p.archived).sort((a, b) => Number(b.id === active?.id) - Number(a.id === active?.id) || a.name.localeCompare(b.name, "pt-BR"));
  const archived = state.programs.filter((p) => p.archived).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const row = (p: TrainingProgram) => (
    <TrainingRow
      key={p.id}
      title={p.name}
      trailing={p.id === active?.id ? "Ativa" : undefined}
      detail={`${plural(p.days.length, "dia", "dias")}, ${plural(
        p.days.reduce((n, d) => n + d.exercises.length, 0),
        "exercício",
        "exercícios",
      )}`}
      href={trainingHref("fichas", { ficha: p.id })}
    />
  );

  return (
    <div className="screen-stack">
      {state.loaded ? templates.map((t) => <TemplateCard key={t.id} template={t} />) : null}
      {current.length === 0 ? (
        <EmptyState
          icon={<IconTraining />}
          title="Monte sua ficha"
          action={
            <Button variant="primary" icon={<IconAdd />} onClick={() => setCreating(true)}>
              Criar ficha
            </Button>
          }
        >
          Uma ficha reúne seus dias de treino (A, B, C ou como preferir), cada um com exercícios, séries, repetições e descanso.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar toolbar--end">
            <Button variant="primary" icon={<IconAdd />} onClick={() => setCreating(true)}>
              Nova ficha
            </Button>
          </div>
          <GroupedList label="Fichas">{current.map(row)}</GroupedList>
          <p className="section-note">A ficha ativa define o próximo treino e os dias planejados da semana.</p>
        </>
      )}
      {archived.length > 0 ? (
        <>
          <Button variant="quiet" size="sm" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? "Esconder arquivadas" : `Arquivadas (${archived.length})`}
          </Button>
          {showArchived ? <GroupedList label="Fichas arquivadas">{archived.map(row)}</GroupedList> : null}
        </>
      ) : null}
      <ProgramFieldsSheet
        open={creating}
        title="Nova ficha"
        submitLabel="Criar ficha"
        initial={{ name: "", description: "" }}
        onClose={() => setCreating(false)}
        onSubmit={async (fields) => {
          const created = createProgramData(fields, new Date(), newId);
          if (!created.ok) return;
          const ok = await run(() => createProgram(services, created.value), "Ficha criada.", "Não foi possível criar a ficha.");
          if (ok) {
            setCreating(false);
            replaceHash(trainingHref("fichas", { ficha: created.value.id }));
          }
        }}
      />
    </div>
  );
}

/** Rotina pronta: um toque cria a ficha com os dias, os exercícios e as séries, e a deixa como ativa. */
function TemplateCard({ template }: { template: ProgramTemplate }) {
  const services = useServices();
  const [busy, setBusy] = useState(false);
  const exercises = template.days.reduce((n, d) => n + d.items.length, 0);

  async function add() {
    setBusy(true);
    try {
      const program = await installTemplate(services, template);
      showToast({ tone: "success", message: `"${template.name}" está nas suas fichas e é a ficha ativa.` });
      replaceHash(trainingHref("fichas", { ficha: program.id }));
    } catch (e) {
      showToast({ tone: "error", message: e instanceof TemplateInstalledError ? e.message : "Não foi possível adicionar a rotina. Tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="template-card" aria-label={`Rotina pronta: ${template.name}`}>
      <p className="template-card__label">Rotina pronta</p>
      <h2 className="template-card__name">{template.name}</h2>
      <p className="template-card__days">{template.days.map((d) => d.name).join(" · ")}</p>
      <p className="template-card__detail">
        {plural(template.days.length, "treino", "treinos")}, {plural(exercises, "exercício", "exercícios")}, séries e repetições do seu programa no {template.source.name}.
      </p>
      <Button variant="primary" icon={<IconAdd />} loading={busy} onClick={() => void add()}>
        Adicionar às minhas fichas
      </Button>
    </section>
  );
}

/** Inicia o treino do dia e abre a tela do treino. Com outro treino aberto, oferece voltar a ele. */
export const startAndOpen = (services: ReturnType<typeof useServices>, program: TrainingProgram, day: ProgramDay): Promise<void> => openSession(() => startDaySession(services, program, day));

export async function openSession(start: () => Promise<unknown>): Promise<void> {
  try {
    await start();
    window.location.hash = trainingHref("sessao");
  } catch (e) {
    if (e instanceof ActiveSessionError) {
      showToast({ tone: "info", message: `Já existe um treino em andamento (${e.existing.dayName}). Finalize ou descarte antes de iniciar outro.` });
      window.location.hash = trainingHref("sessao");
    } else showToast({ tone: "error", message: e instanceof Error && e.message ? e.message : "Não foi possível iniciar o treino." });
  }
}

function ProgramDetail({ program }: { program: TrainingProgram }) {
  const services = useServices();
  const state = useTraining();
  const weekStart = useWeekStart();
  const [renaming, setRenaming] = useState(false);
  const [newDay, setNewDay] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const isActive = activeProgram(state)?.id === program.id;

  return (
    <div className="screen-stack">
      <div>
        <LinkButton variant="quiet" href={trainingHref("fichas")} icon={<IconBack />}>
          Todas as fichas
        </LinkButton>
      </div>
      <div className="program-head">
        <h2 className="program-head__name">{program.name}</h2>
        {program.description ? <p className="program-head__description">{program.description}</p> : null}
        {program.archived ? (
          <p className="program-head__status">Ficha arquivada: não aparece na lista principal nem pode ser a ativa.</p>
        ) : isActive ? (
          <p className="program-head__status">
            <IconCheck aria-hidden="true" /> Ficha ativa
          </p>
        ) : (
          <Button size="sm" onClick={() => void run(() => setActiveProgram(services, program.id), `"${program.name}" agora é a ficha ativa.`)}>
            Usar como ficha ativa
          </Button>
        )}
      </div>

      {program.days.length === 0 ? (
        <EmptyState
          icon={<IconTraining />}
          title="Nenhum dia nesta ficha"
          action={
            <Button variant="primary" icon={<IconAdd />} onClick={() => setNewDay(true)}>
              Adicionar dia
            </Button>
          }
        >
          Crie quantos dias quiser, na ordem em que você treina. Dias da semana e duração são opcionais.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar toolbar--end">
            <Button variant="primary" icon={<IconAdd />} onClick={() => setNewDay(true)}>
              Novo dia
            </Button>
          </div>
          <GroupedList label="Dias da ficha">
            {program.days.map((d, i) => (
              <TrainingRow
                key={d.id}
                title={d.name}
                detail={dayDetail(d, weekStart)}
                href={trainingHref("fichas", { ficha: program.id, dia: d.id })}
                controls={<MoveButtons name={d.name} index={i} count={program.days.length} onMove={(dir) => void apply(services, { ok: true, value: moveDay(program, d.id, dir, new Date()) }, "")} />}
              />
            ))}
          </GroupedList>
          <p className="section-note">O próximo treino segue esta ordem, a partir do último dia feito.</p>
        </>
      )}

      <div className="program-manage">
        <Button variant="quiet" icon={<IconEdit />} onClick={() => setRenaming(true)}>
          Renomear
        </Button>
        <Button
          variant="quiet"
          icon={<IconDuplicate />}
          disabled={busy}
          onClick={() => void run(() => saveProgram(services, duplicateProgram(program, new Date(), newId)), "Ficha duplicada.")}
        >
          Duplicar ficha
        </Button>
        <Button
          variant="quiet"
          icon={program.archived ? <IconUnarchive /> : <IconArchive />}
          onClick={() => void run(() => archiveProgram(services, program, !program.archived), program.archived ? "Ficha restaurada." : "Ficha arquivada. O histórico continua.")}
        >
          {program.archived ? "Restaurar" : "Arquivar"}
        </Button>
        <Button variant="quiet" icon={<IconDelete />} onClick={() => setConfirmDelete(true)}>
          Excluir ficha
        </Button>
      </div>

      <ProgramFieldsSheet
        open={renaming}
        title="Editar ficha"
        submitLabel="Salvar"
        initial={{ name: program.name, description: program.description }}
        onClose={() => setRenaming(false)}
        onSubmit={async (fields) => {
          if (await apply(services, updateProgramFields(program, fields, new Date()), "Ficha atualizada.")) setRenaming(false);
        }}
      />
      <DaySheet
        open={newDay}
        title="Novo dia"
        submitLabel="Criar dia"
        initial={{ name: "", weekdays: [], estimatedMinutes: null }}
        onClose={() => setNewDay(false)}
        onSubmit={async (fields) => {
          const result = addDay(program, fields, new Date(), newId);
          if (await apply(services, result, "Dia criado.")) {
            setNewDay(false);
            const created = result.ok ? result.value.days[result.value.days.length - 1] : undefined;
            if (created) replaceHash(trainingHref("fichas", { ficha: program.id, dia: created.id }));
          }
        }}
      />
      <ConfirmSheet
        open={confirmDelete}
        title={`Excluir "${program.name}"?`}
        description="Os treinos já feitos com esta ficha continuam no histórico. Se quiser só tirar da lista, arquive."
        confirmLabel="Excluir ficha"
        busy={busy}
        onConfirm={() =>
          void (async () => {
            setBusy(true);
            const ok = await run(() => deleteProgram(services, program.id), "Ficha excluída.", "Não foi possível excluir a ficha.");
            setBusy(false);
            if (ok) {
              setConfirmDelete(false);
              replaceHash(trainingHref("fichas"));
            }
          })()
        }
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

function DayDetail({ program, day }: { program: TrainingProgram; day: ProgramDay }) {
  const services = useServices();
  const state = useTraining();
  const catalog = useCatalog();
  const weekStart = useWeekStart();
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [config, setConfig] = useState<ProgramExercise | null>(null);
  const [replacing, setReplacing] = useState<ProgramExercise | null>(null);
  const [help, setHelp] = useState<CatalogEntry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [starting, setStarting] = useState(false);
  const activeHere = state.activeSession !== null && state.activeSession.dayId === day.id;
  const prefsById = new Map(state.exercisePrefs.map((p) => [p.exerciseId, p]));
  const nameOf = (item: ProgramExercise) => catalog.get(item.exerciseId)?.name ?? "Exercício não encontrado";

  async function addPicked(entries: CatalogEntry[]) {
    const items = entries.map((e) => ({ exerciseId: e.id, config: configForNewItem(e.measure, state.prefs, prefsById.get(e.id)) }));
    const result = addExercises(program, day.id, items, new Date(), newId);
    if (!result.ok) {
      showToast({ tone: "error", message: Object.values(result.errors)[0] ?? "Não foi possível adicionar." });
      return;
    }
    const ok = await run(() => saveProgram(services, result.value, items), entries.length === 1 ? "Exercício adicionado." : `${entries.length} exercícios adicionados.`);
    if (ok) setPicking(false);
  }

  async function replacePicked(item: ProgramExercise, entry: CatalogEntry) {
    const result = replaceExercise(program, day.id, item.id, entry.id, new Date());
    if (!result.ok) {
      showToast({ tone: "error", message: Object.values(result.errors)[0] ?? "Não foi possível trocar." });
      return;
    }
    const ok = await run(() => saveProgram(services, result.value, [{ exerciseId: entry.id, config: null }]), `Trocado por ${entry.name}. Séries, repetições e descanso continuam os mesmos.`);
    if (ok) {
      setReplacing(null);
      setConfig(null);
    }
  }

  async function saveConfig(item: ProgramExercise, next: ExerciseConfig) {
    const result = updateExerciseConfig(program, day.id, item.id, next, new Date());
    if (!result.ok) return;
    if (await run(() => saveProgram(services, result.value, [{ exerciseId: item.exerciseId, config: next }]), "Exercício atualizado.")) setConfig(null);
  }

  return (
    <div className="screen-stack">
      <div>
        <LinkButton variant="quiet" href={trainingHref("fichas", { ficha: program.id })} icon={<IconBack />}>
          {program.name}
        </LinkButton>
      </div>
      <div className="program-head">
        <h2 className="program-head__name">{day.name}</h2>
        <p className="program-head__status">{dayDetail(day, weekStart)}</p>
        {day.exercises.length > 0 ? (
          activeHere ? (
            <LinkButton variant="primary" icon={<IconPlay />} href={trainingHref("sessao")}>
              Continuar treino
            </LinkButton>
          ) : (
            <Button
              variant="primary"
              icon={<IconPlay />}
              loading={starting}
              onClick={() =>
                void (async () => {
                  setStarting(true);
                  await startAndOpen(services, program, day);
                  setStarting(false);
                })()
              }
            >
              Iniciar treino
            </Button>
          )
        ) : null}
      </div>

      {day.exercises.length === 0 ? (
        <EmptyState
          icon={<IconTraining />}
          title="Nenhum exercício neste dia"
          action={
            <Button variant="primary" icon={<IconAddMany />} onClick={() => setPicking(true)}>
              Adicionar exercícios
            </Button>
          }
        >
          Escolha os exercícios na biblioteca ou cadastre os seus. Depois ajuste séries, repetições, descanso e método de cada um.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar toolbar--end">
            <Button icon={<IconAddMany />} onClick={() => setPicking(true)}>
              Adicionar exercícios
            </Button>
          </div>
          <GroupedList label="Exercícios do dia">
            {day.exercises.map((item, i) => (
              <TrainingRow
                key={item.id}
                title={nameOf(item)}
                detail={describeConfig(item)}
                onClick={() => setConfig(item)}
                controls={<MoveButtons name={nameOf(item)} index={i} count={day.exercises.length} onMove={(dir) => void apply(services, { ok: true, value: moveExercise(program, day.id, item.id, dir, new Date()) }, "")} />}
              />
            ))}
          </GroupedList>
          <p className="section-note">Mudar a ficha não altera os treinos já feitos.</p>
        </>
      )}

      <div className="program-manage">
        <Button variant="quiet" icon={<IconEdit />} onClick={() => setEditing(true)}>
          Editar dia
        </Button>
        <Button variant="quiet" icon={<IconDuplicate />} onClick={() => void apply(services, duplicateDay(program, day.id, new Date(), newId), "Dia duplicado.")}>
          Duplicar dia
        </Button>
        <Button variant="quiet" icon={<IconDelete />} onClick={() => setConfirmDelete(true)}>
          Excluir dia
        </Button>
      </div>

      <DaySheet
        open={editing}
        title="Editar dia"
        submitLabel="Salvar"
        initial={{ name: day.name, weekdays: day.weekdays, estimatedMinutes: day.estimatedMinutes }}
        onClose={() => setEditing(false)}
        onSubmit={async (fields) => {
          if (await apply(services, updateDay(program, day.id, fields, new Date()), "Dia atualizado.")) setEditing(false);
        }}
      />
      <ExercisePickerSheet open={picking} dayName={day.name} onClose={() => setPicking(false)} onConfirm={addPicked} />
      <ExerciseConfigSheet
        open={config !== null}
        item={config}
        name={config ? nameOf(config) : ""}
        defaultStep={state.prefs.loadStep}
        onClose={() => setConfig(null)}
        onSave={(next) => (config ? saveConfig(config, next) : Promise.resolve())}
        onRemove={async () => {
          if (!config) return;
          if (await apply(services, { ok: true, value: removeExercise(program, day.id, config.id, new Date()) }, "Exercício retirado do dia.")) setConfig(null);
        }}
        onHelp={() => {
          const entry = config ? catalog.get(config.exerciseId) : undefined;
          if (entry) setHelp(entry);
        }}
        onReplace={() => setReplacing(config)}
      />
      <ExercisePickerSheet
        open={replacing !== null}
        dayName={day.name}
        replace={replacing ? { name: nameOf(replacing), currentId: replacing.exerciseId } : undefined}
        onClose={() => setReplacing(null)}
        onConfirm={async ([entry]) => {
          if (replacing && entry) await replacePicked(replacing, entry);
        }}
      />
      <ExerciseHelpSheet entry={help} onClose={() => setHelp(null)} onOpenRelated={setHelp} />
      <ConfirmSheet
        open={confirmDelete}
        title={`Excluir "${day.name}"?`}
        description={day.exercises.length > 0 ? `Os ${plural(day.exercises.length, "exercício", "exercícios")} deste dia saem da ficha. Os treinos já feitos continuam no histórico.` : "O dia sai da ficha."}
        confirmLabel="Excluir dia"
        onConfirm={() =>
          void (async () => {
            if (await apply(services, { ok: true, value: removeDay(program, day.id, new Date()) }, "Dia excluído.")) {
              setConfirmDelete(false);
              replaceHash(trainingHref("fichas", { ficha: program.id }));
            }
          })()
        }
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
