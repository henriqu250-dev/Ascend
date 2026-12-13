import type { SwapChoice } from "../../../domain/nutrition/swaps.ts";
import { formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import { BottomSheet, Button, cx } from "../../../ui/index.ts";
import { IconCheck } from "../../../ui/icons.ts";

interface SwapSheetProps {
  open: boolean;
  /** Nome do alimento da dieta (o original). */
  original: string;
  choices: readonly SwapChoice[];
  /** Escolha em uso (null = quantidade ajustada à mão). */
  currentKey: string | null;
  onPick: (choice: SwapChoice) => void;
  /** Abre a quantidade do alimento tocado. */
  onQuantity: () => void;
  onClose: () => void;
}

/** Diferença de proteína em relação ao original, para a troca não esconder o que muda. */
function proteinDiff(choice: SwapChoice, original: SwapChoice | undefined): string | null {
  if (!original || choice.isOriginal) return null;
  const diff = Math.round(choice.totals.protein - original.totals.protein);
  if (diff === 0) return "Mesma proteína";
  return `Proteína ${diff > 0 ? "+" : "−"}${Math.abs(diff)} g`;
}

/** Trocar um alimento da refeição por uma das opções da dieta. Vale só para o dia. */
export function SwapSheet({ open, original, choices, currentKey, onPick, onQuantity, onClose }: SwapSheetProps) {
  const base = choices.find((c) => c.isOriginal);
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`Trocar ${original}`}
      description="Opções da sua dieta, com a quantidade equivalente. A troca vale só para este dia."
      actions={
        <>
          <Button onClick={onQuantity}>Mudar quantidade</Button>
          <Button onClick={onClose}>Cancelar</Button>
        </>
      }
    >
      <ul className="option-list" aria-label={`Trocas de ${original}`}>
        {choices.map((c) => {
          const current = c.key === currentKey;
          const diff = proteinDiff(c, base);
          return (
            <li key={c.key}>
              <button type="button" className={cx("option-list__item", current && "is-selected")} aria-current={current ? "true" : undefined} onClick={() => onPick(c)}>
                <span className="option-list__text">
                  <span className="option-list__title">
                    {c.title}
                    {c.isOriginal ? <span className="swap-original"> (da dieta)</span> : null}
                  </span>
                  <span className="option-list__detail num">{c.detail}</span>
                  <span className="option-list__detail num">
                    ≈ {formatKcal(c.totals.kcal)} kcal, {formatMacros(c.totals)}
                    {diff ? `. ${diff}` : ""}
                  </span>
                </span>
                {current ? <IconCheck aria-hidden="true" /> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}
