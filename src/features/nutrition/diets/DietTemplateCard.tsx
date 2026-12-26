import { useState } from "react";
import { useServices } from "../../../app/services.ts";
import { replaceHash } from "../../../app/hooks.ts";
import { nutritionHref } from "../../../app/router.ts";
import type { DietTemplate } from "../../../domain/nutrition/dietTemplates.ts";
import type { Diet } from "../../../domain/nutrition/types.ts";
import { plural } from "../../../domain/shared/format.ts";
import { Button, showToast } from "../../../ui/index.ts";
import { IconAdd, IconCheck } from "../../../ui/icons.ts";
import { applyDietRevision, installDietTemplate } from "../state.ts";

/** Dieta pronta: um toque cria a dieta com as refeições, os horários, as trocas e as opções. */
export function DietTemplateCard({ template }: { template: DietTemplate }) {
  const services = useServices();
  const [busy, setBusy] = useState(false);
  const review = template.meals.reduce((n, m) => n + m.items.filter((i) => i.review).length, 0);
  const withOptions = template.meals.filter((m) => (m.options ?? []).length > 0).map((m) => m.name);

  async function add() {
    setBusy(true);
    try {
      const diet = await installDietTemplate(services, template);
      showToast({ tone: "success", message: `"${diet.name}" está nas suas dietas.` });
      replaceHash(nutritionHref("dietas", { dieta: diet.id }));
    } catch {
      showToast({ tone: "error", message: "Não foi possível adicionar a dieta. Tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="diet-template" aria-label={`Dieta pronta: ${template.name}`}>
      <p className="diet-template__label">Dieta pronta</p>
      <h2 className="diet-template__name">{template.name}</h2>
      <p className="diet-template__meals">{template.meals.map((m) => `${m.name} ${m.time}`).join(", ")}</p>
      <p className="diet-template__detail">
        {template.source}. {plural(template.meals.length, "refeição", "refeições")}, com trocas de alimento
        {withOptions.length > 0 ? ` e opções da refeição inteira (${withOptions.join(", ")})` : ""}. Tocar num alimento no Dia mostra as trocas.
        {review > 0 ? ` ${plural(review, "alimento sem quantidade no texto usa", "alimentos sem quantidade no texto usam")} a medida da tabela, marcada "a conferir".` : ""}
      </p>
      <Button variant="primary" icon={<IconAdd />} loading={busy} onClick={() => void add()}>
        Adicionar às minhas dietas
      </Button>
    </section>
  );
}

/** A dieta pronta mudou depois de adicionada: um toque leva as porções novas para ela, sem mexer no que já foi marcado. */
export function DietRevisionCard({ template, diet }: { template: DietTemplate; diet: Diet }) {
  const services = useServices();
  const [busy, setBusy] = useState(false);

  async function update() {
    setBusy(true);
    try {
      await applyDietRevision(services, template, diet);
      showToast({ tone: "success", message: `"${diet.name}" está com as porções novas.` });
      replaceHash(nutritionHref("dietas", { dieta: diet.id }));
    } catch {
      showToast({ tone: "error", message: "Não foi possível atualizar a dieta. Tente de novo." });
      setBusy(false);
    }
  }

  return (
    <section className="diet-template" aria-label={`Porções novas: ${diet.name}`}>
      <p className="diet-template__label">Porções novas</p>
      <h2 className="diet-template__name">{diet.name}</h2>
      <p className="diet-template__detail">
        Põe nesta dieta as quantidades que você enviou. Mudanças que você fez nos alimentos, nas trocas e nas opções dela são substituídas. Horários, dias, refeições que você criou ou renomeou e o que já foi marcado ficam como estão.
      </p>
      <Button variant="primary" icon={<IconCheck />} loading={busy} onClick={() => void update()}>
        Atualizar porções
      </Button>
    </section>
  );
}
