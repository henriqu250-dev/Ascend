// Página de ajuda do exercício: só o que a fonte (ou você) informou; ausências aparecem no lugar.
import { useEffect, useState } from "react";
import { useServices } from "../../../app/services.ts";
import { libraryDetail } from "../../../data/exercises/library.ts";
import { placesUsing } from "../../../domain/training/exercises.ts";
import type { LibraryDetail } from "../../../domain/training/types.ts";
import { helpContent, MISSING_CUSTOM, MISSING_IN_SOURCE, relatedEntries, SAFETY_NOTICE, type CatalogEntry, type HelpItem } from "../../../domain/training/library.ts";
import { BottomSheet, Button, ConfirmSheet, showToast } from "../../../ui/index.ts";
import { IconDelete, IconEdit, IconStar } from "../../../ui/icons.ts";
import { deleteCustomExercise, setFavorite, useCatalog, useTraining } from "../state.ts";
import { demoFor, type HowTo } from "../../../domain/training/demos/catalog.ts";
import { ExerciseDemo } from "./ExerciseDemo.tsx";

interface HelpSheetProps {
  entry: CatalogEntry | null;
  onClose: () => void;
  onEdit?: (entry: CatalogEntry) => void;
  /** Na seleção de exercícios: ação principal (selecionar ou tirar da seleção). */
  pick?: { label: string; onClick: () => void };
  onOpenRelated?: (entry: CatalogEntry) => void;
}

function Item({ item, missing }: { item: HelpItem; missing: string }) {
  return (
    <div className="help__item">
      <h4 className="help__label">{item.label}</h4>
      {item.lines === null ? (
        <p className="help__missing">{missing}</p>
      ) : item.ordered ? (
        <ol className="help__list">
          {item.lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ol>
      ) : (
        item.lines.map((l, i) => <p key={i}>{l}</p>)
      )}
    </div>
  );
}

function HowToSteps({ howTo }: { howTo: HowTo }) {
  return (
    <>
      {howTo.sections.map((section) => (
        <div key={section.label} className="help__item">
          <h4 className="help__label">{section.label}</h4>
          <ol className="help__list">
            {section.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      ))}
      <p className="help__meta">Descrição escrita pelo Claude, sem revisão de profissional de Educação Física.</p>
    </>
  );
}

export function ExerciseHelpSheet({ entry, onClose, onEdit, pick, onOpenRelated }: HelpSheetProps) {
  const services = useServices();
  const state = useTraining();
  const catalog = useCatalog();
  const [showOriginal, setShowOriginal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  // Sempre a versão atual do catálogo (favorito e edição refletem na hora).
  const current = entry ? (catalog.get(entry.id) ?? entry) : null;
  const libraryId = current?.library ? current.id : null;
  const [detail, setDetail] = useState<{ id: string; value: LibraryDetail | null } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Instruções da biblioteca: lidas do arquivo local (pré-cacheado) só quando a ajuda abre.
  useEffect(() => {
    if (!libraryId) return;
    let alive = true;
    setFailed(null);
    libraryDetail(libraryId).then(
      (value) => {
        if (alive) setDetail({ id: libraryId, value });
      },
      () => {
        if (alive) setFailed(libraryId);
      },
    );
    return () => {
      alive = false;
    };
  }, [libraryId, attempt]);

  const loaded = detail && detail.id === libraryId ? detail : null;
  const content = current ? helpContent(current, loaded?.value ?? null) : null;
  const detailState = !libraryId ? "ok" : failed === libraryId ? "erro" : !loaded ? "carregando" : loaded.value ? "ok" : "ausente";
  const missing = current?.library ? MISSING_IN_SOURCE : MISSING_CUSTOM;
  const places = current?.custom ? placesUsing(state.programs, current.id) : [];
  const related = current ? relatedEntries(catalog.values(), current) : [];
  const demo = current ? demoFor(current) : undefined;
  // Exercício próprio sem descrição de fonte: o texto escrito para a demonstração, identificado.
  const ownHowTo = current?.custom ? (demo?.howTo ?? null) : null;

  async function toggleFavorite() {
    if (!current) return;
    try {
      await setFavorite(services, current.id, !current.favorite);
    } catch {
      showToast({ tone: "error", message: "Não foi possível alterar o favorito." });
    }
  }

  async function remove() {
    if (!current) return;
    setBusy(true);
    try {
      const result = await deleteCustomExercise(services, current.id);
      showToast({ tone: "success", message: result === "soft" ? "Exercício excluído. Os treinos registrados com ele continuam no histórico." : "Exercício excluído." });
      setConfirm(false);
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível excluir o exercício." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open={current !== null}
      onClose={onClose}
      title={current?.name ?? "Exercício"}
      actions={
        pick ? (
          <>
            <Button variant="primary" onClick={pick.onClick}>
              {pick.label}
            </Button>
            <Button onClick={onClose}>Voltar</Button>
          </>
        ) : (
          <Button onClick={onClose}>Fechar</Button>
        )
      }
    >
      {current && content ? (
        <div className="help">
          <div className="help__top">
            <Button size="sm" variant={current.favorite ? "secondary" : "quiet"} icon={<IconStar />} onClick={() => void toggleFavorite()}>
              {current.favorite ? "Favorito" : "Favoritar"}
            </Button>
            {current.custom && onEdit ? (
              <Button size="sm" variant="quiet" icon={<IconEdit />} onClick={() => onEdit(current)}>
                Editar
              </Button>
            ) : null}
            {current.custom ? (
              <Button size="sm" variant="quiet" icon={<IconDelete />} onClick={() => setConfirm(true)}>
                Excluir
              </Button>
            ) : null}
          </div>

          <dl className="help__identity">
            {content.identity.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>

          {demo ? <ExerciseDemo key={demo.key} demo={demo} entry={current} /> : null}

          <section className="help__block" aria-label="Execução">
            <h3 className="help__title">Execução</h3>
            {ownHowTo ? <HowToSteps howTo={ownHowTo} /> : null}
            {detailState === "carregando" ? <p className="help__missing">Abrindo as instruções…</p> : null}
            {detailState === "erro" ? (
              <div className="help__item">
                <p className="help__missing">Não foi possível abrir as instruções deste exercício.</p>
                <Button size="sm" variant="quiet" onClick={() => setAttempt((n) => n + 1)}>
                  Tentar de novo
                </Button>
              </div>
            ) : null}
            {detailState === "ausente" ? <p className="help__missing">As instruções deste exercício não estão nesta versão do app.</p> : null}
            {ownHowTo
              ? null
              : content.execution.map((item) => (
                  <Item key={item.label} item={item} missing={missing} />
                ))}
          </section>

          {current.library && !content.pending ? (
            <section className="help__block" aria-label="Orientações">
              <h3 className="help__title">Orientações</h3>
              {content.guidanceMissing ? <p className="help__missing">{content.guidanceMissing}</p> : content.guidance.map((item) => <Item key={item.label} item={item} missing={missing} />)}
            </section>
          ) : null}

          <section className="help__block" aria-label="Músculos trabalhados">
            <h3 className="help__title">Músculos trabalhados</h3>
            <p>
              <span className="help__label-inline">Principal:</span> {content.muscles.primary}
            </p>
            <p>
              <span className="help__label-inline">Secundários:</span>{" "}
              <span className={content.muscles.secondary === missing ? "help__missing" : undefined}>{content.muscles.secondary}</span>
            </p>
          </section>

          {current.custom ? (
            <section className="help__block" aria-label="Suas observações">
              <h3 className="help__title">Suas observações</h3>
              {content.notes ? <p className="help__notes">{content.notes}</p> : <p className="help__missing">{MISSING_CUSTOM}</p>}
            </section>
          ) : null}

          {related.length > 0 ? (
            <section className="help__block" aria-label="Variações relacionadas">
              <h3 className="help__title">Variações relacionadas</h3>
              <ul className="help__related">
                {related.map((r) => (
                  <li key={r.id}>
                    <button type="button" className="link-btn" onClick={() => onOpenRelated?.(r)}>
                      {r.name}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="help__block" aria-label="Fonte">
            <h3 className="help__title">Fonte</h3>
            <p>{content.source.text}</p>
            {content.source.license ? <p className="help__meta">Licença: {content.source.license}</p> : null}
            {content.source.adaptation ? <p className="help__meta">{content.source.adaptation}</p> : null}
            {content.source.url ? (
              <p className="help__meta">
                <a href={content.source.url} target="_blank" rel="noreferrer">
                  Ver o registro na fonte
                </a>
              </p>
            ) : null}
            {content.original.length > 0 ? (
              <>
                <Button size="sm" variant="quiet" onClick={() => setShowOriginal(!showOriginal)}>
                  {showOriginal ? "Esconder texto original" : "Ver texto original"}
                </Button>
                {showOriginal ? (
                  <ol className="help__original">
                    {content.original.map((o, i) => (
                      <li key={i}>
                        <p lang="en">{o.source}</p>
                        <p className="help__meta">{o.translation ?? "Frase não exibida na tradução."}</p>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </>
            ) : null}
          </section>

          <p className="help__notice" role="note">
            {SAFETY_NOTICE}
          </p>
        </div>
      ) : null}

      <ConfirmSheet
        open={confirm && places.length === 0}
        title={`Excluir "${current?.name ?? ""}"?`}
        description="Se ele aparece em treinos registrados, continua legível no histórico; some da busca e das listas."
        confirmLabel="Excluir exercício"
        busy={busy}
        onConfirm={() => void remove()}
        onCancel={() => setConfirm(false)}
      />
      <BottomSheet
        open={confirm && places.length > 0}
        onClose={() => setConfirm(false)}
        title="Este exercício está em uso"
        description="Para excluir, tire-o primeiro destes dias de treino:"
        actions={<Button onClick={() => setConfirm(false)}>Entendi</Button>}
      >
        <ul className="help__places">
          {places.map((p, i) => (
            <li key={i}>
              {p.programName}: {p.dayName}
            </li>
          ))}
        </ul>
      </BottomSheet>
    </BottomSheet>
  );
}
