// Alimentação: Dia, Dietas, Alimentos e Histórico.
import { useAppLocation } from "../../app/hooks.ts";
import { nutritionHref, type NutritionSection } from "../../app/router.ts";
import { ScreenHeader, SectionTabs } from "../../ui/index.ts";
import { DaySection } from "./day/DaySection.tsx";
import { FoodsSection } from "./foods/FoodsSection.tsx";
import { HistorySection } from "./history/HistorySection.tsx";
import { DietsSection } from "./diets/DietsSection.tsx";
import "./Nutrition.css";

const TABS = [
  { id: "dia", label: "Dia", href: nutritionHref("dia") },
  { id: "dietas", label: "Dietas", href: nutritionHref("dietas") },
  { id: "alimentos", label: "Alimentos", href: nutritionHref("alimentos") },
  { id: "historico", label: "Histórico", href: nutritionHref("historico") },
] as const;

export function NutritionScreen() {
  const location = useAppLocation();
  const section = (location.section ?? "dia") as NutritionSection;
  return (
    <div className="screen-stack nutrition">
      <ScreenHeader title="Alimentação" />
      <SectionTabs label="Seções da alimentação" tabs={TABS} activeId={section} />
      <div className="nutrition__section" data-section={section}>
        {section === "dietas" ? <DietsSection /> : section === "alimentos" ? <FoodsSection /> : section === "historico" ? <HistorySection /> : <DaySection />}
      </div>
    </div>
  );
}
