// Alimentação na Fase 0: estrutura real e estado vazio. O módulo completo é a Fase 1.
import { useNow } from "../../app/hooks.ts";
import { deviceTimeZone, formatLongDate } from "../../domain/time/dates.ts";
import { EmptyState, ScreenHeader } from "../../ui/index.ts";
import { IconNutrition } from "../../ui/icons.ts";

export function NutritionScreen() {
  const now = useNow();
  return (
    <div className="screen-stack">
      <ScreenHeader title="Alimentação" subtitle={formatLongDate(now, deviceTimeZone())} />
      <EmptyState icon={<IconNutrition />} title="Seu plano de refeições está vazio" status="Em construção">
        Aqui você vai montar suas refeições, reaproveitar alimentos e acompanhar o dia. As metas são opcionais e definidas por você.
      </EmptyState>
    </div>
  );
}
