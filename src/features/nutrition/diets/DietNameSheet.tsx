import { useEffect, useState } from "react";
import { DIET_NAME_MAX, validateDietName } from "../../../domain/nutrition/plan.ts";
import type { Diet } from "../../../domain/nutrition/types.ts";
import { BottomSheet, Button, Chip, TextField } from "../../../ui/index.ts";
import { useNutrition } from "../state.ts";

const SUGGESTIONS = ["Minha dieta", "Dia de treino", "Dia de descanso", "Fim de semana"];

interface DietNameSheetProps {
  open: boolean;
  /** null = dieta nova. */
  diet: Diet | null;
  title?: string;
  confirmLabel?: string;
  initialName?: string;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}

/** Nome de uma dieta (criar, renomear ou salvar o dia como dieta). */
export function DietNameSheet({ open, diet, title, confirmLabel, initialName = "", onClose, onSubmit }: DietNameSheetProps) {
  const { diets } = useNutrition();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(diet?.name ?? initialName);
    setError(undefined);
  }, [open, diet?.id]);

  const free = SUGGESTIONS.filter((s) => !diets.some((d) => d.name.toLocaleLowerCase("pt-BR") === s.toLocaleLowerCase("pt-BR")));

  async function submit() {
    const result = validateDietName(name, diets, diet?.id);
    if (!result.ok) return setError(result.errors.name);
    setSaving(true);
    try {
      await onSubmit(result.value);
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={title ?? (diet ? "Renomear dieta" : "Nova dieta")}
      actions={
        <>
          <Button variant="primary" loading={saving} onClick={() => void submit()}>
            {confirmLabel ?? (diet ? "Salvar nome" : "Criar dieta")}
          </Button>
          <Button onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="meal-form">
        <TextField
          label="Nome da dieta"
          value={name}
          maxLength={DIET_NAME_MAX}
          error={error}
          onChange={(v) => {
            setName(v);
            setError(undefined);
          }}
          autoFocus
        />
        {free.length > 0 && name.trim() === "" ? (
          <div className="chips" aria-label="Sugestões de nome">
            {free.map((s) => (
              <Chip key={s} onClick={() => setName(s)}>
                {s}
              </Chip>
            ))}
          </div>
        ) : null}
      </div>
    </BottomSheet>
  );
}
