import { useEffect, useState, type CSSProperties } from "react";
import "./ProgressBar.css";

interface ProgressBarProps {
  /** De 0 a 1 (valores acima de 1 aparecem cheios). */
  value: number;
  /** Rótulo acessível (ex.: "3 de 5 refeições consumidas"). */
  label: string;
}

/** Barra de progresso na cor da área: preenche do zero ao abrir e anima quando o valor muda. */
export function ProgressBar({ value, label }: ProgressBarProps) {
  const target = Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), 1);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return (
    <span className="pbar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(target * 100)}>
      <span className="pbar__fill" style={{ "--pbar-value": shown } as CSSProperties} />
    </span>
  );
}
