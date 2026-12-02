import { useState } from "react";
import { searchFoods } from "../../../domain/nutrition/food.ts";
import { formatKcal, formatMacros, formatNumber } from "../../../domain/nutrition/numbers.ts";
import type { Food } from "../../../domain/nutrition/types.ts";
import { Button, EmptyState, GroupedList, ListRow, SearchField, Section } from "../../../ui/index.ts";
import { IconAdd, IconNutrition } from "../../../ui/icons.ts";
import { useNutrition } from "../state.ts";
import { FoodEditorSheet } from "./FoodEditorSheet.tsx";

function FoodRow({ food, onOpen }: { food: Food; onOpen: () => void }) {
  return <ListRow title={food.name} detail={`${formatNumber(food.referenceAmount)} ${food.unit}: ${formatKcal(food.per.kcal)} kcal, ${formatMacros(food.per)}`} onClick={onOpen} />;
}

export function FoodsSection() {
  const { foods } = useNutrition();
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editor, setEditor] = useState<{ food: Food | null; initialName: string } | null>(null);

  const active = searchFoods(foods, query);
  const archived = searchFoods(foods, query, { includeArchived: true }).filter((f) => f.archived);
  const openNew = (name = "") => setEditor({ food: null, initialName: name });

  return (
    <div className="screen-stack">
      {foods.length === 0 ? (
        <EmptyState icon={<IconNutrition />} title="Nenhum alimento cadastrado" action={<Button variant="primary" icon={<IconAdd />} onClick={() => openNew()}>Cadastrar primeiro alimento</Button>}>
          Cadastre os alimentos que você usa, com os valores do rótulo. Eles ficam disponíveis para montar e registrar refeições.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar">
            <SearchField label="Buscar alimento" value={query} onChange={setQuery} placeholder="Ex.: frango" />
            <Button variant="primary" icon={<IconAdd />} onClick={() => openNew()}>
              Novo alimento
            </Button>
          </div>
          {active.length > 0 ? (
            <GroupedList label="Alimentos">
              {active.map((f) => (
                <FoodRow key={f.id} food={f} onOpen={() => setEditor({ food: f, initialName: "" })} />
              ))}
            </GroupedList>
          ) : (
            <div className="inline-empty">
              <p>Nenhum alimento encontrado para "{query}".</p>
              <Button icon={<IconAdd />} onClick={() => openNew(query.trim())}>
                Cadastrar "{query.trim()}"
              </Button>
            </div>
          )}
          {foods.some((f) => f.archived) ? (
            <label className="check-line">
              <input type="checkbox" className="check" checked={showArchived} onChange={(e) => setShowArchived(e.currentTarget.checked)} />
              Mostrar arquivados
            </label>
          ) : null}
          {showArchived && archived.length > 0 ? (
            <Section title="Arquivados" description="Não aparecem na busca ao montar refeições.">
              <GroupedList label="Alimentos arquivados">
                {archived.map((f) => (
                  <FoodRow key={f.id} food={f} onOpen={() => setEditor({ food: f, initialName: "" })} />
                ))}
              </GroupedList>
            </Section>
          ) : null}
        </>
      )}
      <FoodEditorSheet open={editor !== null} food={editor?.food ?? null} initialName={editor?.initialName ?? ""} onClose={() => setEditor(null)} />
    </div>
  );
}
