import type { ReactNode } from "react";
import type { MealStatus } from "../../../domain/nutrition/types.ts";
import type { Choice } from "../../../ui/index.ts";
import { IconStatusDone, IconStatusIgnored, IconStatusMissed, IconStatusPending } from "../../../ui/icons.ts";

export interface StatusDefinition {
  label: string;
  icon: ReactNode;
}

/** Cada estado tem ícone e texto (nunca só cor). */
export const STATUS: Record<MealStatus, StatusDefinition> = {
  pendente: { label: "Pendente", icon: <IconStatusPending /> },
  consumida: { label: "Consumida", icon: <IconStatusDone /> },
  "nao-consumida": { label: "Não consumida", icon: <IconStatusMissed /> },
  ignorada: { label: "Ignorada", icon: <IconStatusIgnored /> },
};

export const STATUS_CHOICES: readonly Choice<MealStatus>[] = (["pendente", "consumida", "nao-consumida", "ignorada"] as const).map((value) => ({
  value,
  label: STATUS[value].label,
  icon: STATUS[value].icon,
}));

export const UNIT_NAMES = { g: "Gramas", ml: "Mililitros", un: "Unidades" } as const;
