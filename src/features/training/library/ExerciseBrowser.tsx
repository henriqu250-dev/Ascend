// Biblioteca de exercícios: busca sem acentos, filtros de grupo e equipamento, favoritos e recentes.
// Usada na seção Exercícios (consulta) e ao montar um dia da ficha (seleção de vários).
import { useMemo, useState } from "react";
import { browseCatalog, entryDetail, NO_FILTER, searchCatalog, type CatalogEntry, type CatalogFilter } from "../../../domain/training/library.ts";
import { EQUIPMENT, EQUIPMENT_LABELS, MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, type Equipment, type MuscleGroup } from "../../../domain/training/types.ts";
import { BottomSheet, Button, Chip, GroupedList, SearchField } from "../../../ui/index.ts";
import { IconAdd, IconCheck, IconFilter, IconHelp, IconStar } from "../../../ui/icons.ts";
import { useCatalog } from "../state.ts";
import { TrainingRow } from "../shared/Rows.tsx";

interface BrowserProps {
  mode: "consulta" | "selecao";
  selected?: ReadonlySet<string>;
  onToggle?: (entry: CatalogEntry) => void;
  onOpen: (entry: CatalogEntry) => void;
  onCreate: (initialName: string) => void;
}

export function ExerciseBrowser({ mode, selected, onToggle, onOpen, onCreate }: BrowserProps) {
  const catalog = useCatalog();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>(NO_FILTER);
  const [equipmentOpen, setEquipmentOpen] = useState(false);

  const visibleAll = useMemo(() => [...catalog.values()].filter((e) => !e.hidden), [catalog]);
  const groups = MUSCLE_GROUPS.filter((g) => g === filter.group || visibleAll.some((e) => e.group === g));
  const equipments = EQUIPMENT.filter((q) => q === filter.equipment || visibleAll.some((e) => e.equipment === q));
  const q = query.trim();
  const results = useMemo(() => (q ? searchCatalog(catalog.values(), q, filter) : []), [catalog, q, filter]);
  const sections = useMemo(() => browseCatalog(catalog.values(), filter), [catalog, filter]);
  const filtered = filter.group !== null || filter.equipment !== null;

  const row = (e: CatalogEntry) => {
    const isSelected = selected?.has(e.id) ?? false;
    const detail = `${entryDetail(e)}${e.kind === "personalizado" ? ". Seu exercício" : ""}`;
    const star = e.favorite ? (
      <span className="trow__star" aria-label="Favorito" title="Favorito">
        <IconStar aria-hidden="true" />
      </span>
    ) : undefined;
    if (mode === "selecao") {
      return (
        <TrainingRow
          key={e.id}
          title={e.name}
          detail={detail}
          selected={isSelected}
          trailing={
            <>
              {star}
              {isSelected ? (
                <span className="trow__check">
                  <IconCheck aria-hidden="true" /> Selecionado
                </span>
              ) : null}
            </>
          }
          onClick={() => onToggle?.(e)}
          controls={
            <button type="button" className="icon-btn trow__move" aria-label={`Ajuda de ${e.name}`} title="Ajuda" onClick={() => onOpen(e)}>
              <IconHelp aria-hidden="true" />
            </button>
          }
        />
      );
    }
    return <TrainingRow key={e.id} title={e.name} detail={detail} trailing={star} onClick={() => onOpen(e)} />;
  };

  const list = (title: string, entries: CatalogEntry[]) =>
    entries.length > 0 ? (
      <section className="tlist" aria-label={title}>
        <h3 className="tlist__title">{title}</h3>
        <GroupedList label={title}>{entries.map(row)}</GroupedList>
      </section>
    ) : null;

  return (
    <div className="screen-stack exercise-browser">
      <div className="toolbar">
        <SearchField label="Buscar exercício" value={query} onChange={setQuery} placeholder="Ex.: supino, leg press" />
        {mode === "consulta" ? (
          <Button variant="primary" icon={<IconAdd />} onClick={() => onCreate(q)}>
            Novo exercício
          </Button>
        ) : null}
      </div>

      {groups.length > 1 || equipments.length > 1 || filtered ? (
        <div className="filter-bar">
          <div className="filter-row" role="group" aria-label="Grupo muscular">
            <Chip pressed={filter.group === null} onClick={() => setFilter({ ...filter, group: null })}>
              Todos
            </Chip>
            {groups.map((g) => (
              <Chip key={g} pressed={filter.group === g} onClick={() => setFilter({ ...filter, group: filter.group === g ? null : g })}>
                {MUSCLE_GROUP_LABELS[g]}
              </Chip>
            ))}
          </div>
          <Button size="sm" variant="quiet" icon={<IconFilter />} onClick={() => setEquipmentOpen(true)}>
            {`Equipamento: ${filter.equipment ? EQUIPMENT_LABELS[filter.equipment] : "Todos"}`}
          </Button>
        </div>
      ) : null}

      {visibleAll.length === 0 ? (
        <div className="inline-empty">
          <p>A biblioteca de exercícios ainda está vazia neste app. Cadastre os exercícios que você faz: nome, nomes alternativos, grupo muscular e equipamento.</p>
          <Button icon={<IconAdd />} onClick={() => onCreate(q)}>
            {q ? `Cadastrar "${q}"` : "Cadastrar exercício"}
          </Button>
        </div>
      ) : q ? (
        results.length > 0 ? (
          <GroupedList label="Resultados">{results.map(row)}</GroupedList>
        ) : (
          <div className="inline-empty">
            <p>{filtered ? `Nada encontrado para "${q}" com estes filtros.` : `Nada encontrado para "${q}".`}</p>
            <Button icon={<IconAdd />} onClick={() => onCreate(q)}>{`Cadastrar "${q}"`}</Button>
          </div>
        )
      ) : (
        <>
          {list("Favoritos", sections.favorites)}
          {list("Recentes", sections.recents)}
          {sections.all.length > 0 ? list(sections.favorites.length || sections.recents.length ? "Todos" : "Exercícios", sections.all) : <p className="inline-empty">Nenhum exercício com estes filtros.</p>}
        </>
      )}

      <EquipmentSheet
        open={equipmentOpen}
        options={equipments}
        value={filter.equipment}
        onClose={() => setEquipmentOpen(false)}
        onChange={(equipment) => {
          setFilter({ ...filter, equipment });
          setEquipmentOpen(false);
        }}
      />
    </div>
  );
}

function EquipmentSheet({ open, options, value, onClose, onChange }: { open: boolean; options: readonly Equipment[]; value: Equipment | null; onClose: () => void; onChange: (v: Equipment | null) => void }) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Equipamento">
      <GroupedList label="Equipamentos">
        <TrainingRow title="Todos" trailing={value === null ? <IconCheck aria-label="Escolhido" /> : undefined} onClick={() => onChange(null)} />
        {options.map((q) => (
          <TrainingRow key={q} title={EQUIPMENT_LABELS[q]} trailing={value === q ? <IconCheck aria-label="Escolhido" /> : undefined} onClick={() => onChange(q)} />
        ))}
      </GroupedList>
    </BottomSheet>
  );
}

export const groupChoices = MUSCLE_GROUPS.map((g) => ({ value: g as MuscleGroup, label: MUSCLE_GROUP_LABELS[g] }));
