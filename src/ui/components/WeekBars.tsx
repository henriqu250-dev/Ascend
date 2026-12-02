import "./WeekBars.css";

export interface WeekBar {
  key: string;
  label: string;
  /** Valor do dia (ex.: kcal consumidas); null = sem registros. */
  value: number | null;
  /** Referência do dia (ex.: kcal planejadas), desenhada como um traço. */
  reference: number | null;
  isToday: boolean;
  href?: string;
}

interface WeekBarsProps {
  bars: readonly WeekBar[];
  /** Linha horizontal opcional (ex.: meta). */
  goal: number | null;
  /** Descrição do gráfico para leitores de tela. */
  title: string;
  formatValue: (n: number) => string;
}

/** Barras da semana em SVG, com tabela equivalente para leitores de tela. Cores neutras. */
export function WeekBars({ bars, goal, title, formatValue }: WeekBarsProps) {
  const max = Math.max(1, goal ?? 0, ...bars.map((b) => Math.max(b.value ?? 0, b.reference ?? 0))) * 1.1;
  const H = 160;
  const y = (v: number) => H - (v / max) * H;
  return (
    <figure className="week-bars">
      <div className="week-bars__plot" aria-hidden="true">
        <svg viewBox={`0 0 700 ${H}`} preserveAspectRatio="none" className="week-bars__svg">
          {goal !== null ? <line className="week-bars__goal" x1={0} x2={700} y1={y(goal)} y2={y(goal)} vectorEffect="non-scaling-stroke" /> : null}
          {bars.map((b, i) => {
            const x = i * 100 + 22;
            return (
              <g key={b.key}>
                {b.value !== null ? <rect className={b.isToday ? "week-bars__bar is-today" : "week-bars__bar"} x={x} y={y(b.value)} width={56} height={H - y(b.value)} rx={3} /> : null}
                {b.reference !== null ? <line className="week-bars__ref" x1={x - 6} x2={x + 62} y1={y(b.reference)} y2={y(b.reference)} vectorEffect="non-scaling-stroke" /> : null}
              </g>
            );
          })}
        </svg>
      </div>
      <ol className="week-bars__labels" aria-hidden="true">
        {bars.map((b) => (
          <li key={b.key} className={b.isToday ? "is-today" : undefined}>
            {b.label}
          </li>
        ))}
      </ol>
      <figcaption className="week-bars__legend">
        <span className="week-bars__key week-bars__key--bar" aria-hidden="true" /> consumido
        <span className="week-bars__key week-bars__key--ref" aria-hidden="true" /> planejado
        {goal !== null ? (
          <>
            <span className="week-bars__key week-bars__key--goal" aria-hidden="true" /> meta
          </>
        ) : null}
      </figcaption>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Dia</th>
            <th scope="col">Consumido</th>
            <th scope="col">Planejado</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((b) => (
            <tr key={b.key}>
              <th scope="row">{b.label}</th>
              <td>{b.value === null ? "sem registros" : formatValue(b.value)}</td>
              <td>{b.reference === null ? "—" : formatValue(b.reference)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
