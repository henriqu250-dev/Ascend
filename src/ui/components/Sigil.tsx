import "./Sigil.css";

interface SigilProps {
  level: number;
  /** Progresso até o próximo nível, de 0 a 1. */
  progress: number;
  /** Região gravada ao redor do anel. */
  inscription: string;
  /** Descrição acessível completa (o desenho é decorativo). */
  label: string;
}

const SIZE = 260;
const C = SIZE / 2;
const R = 92;
const INSCRIPTION_R = 116;
const TICKS = Array.from({ length: 60 }, (_, i) => i);

/** O Sigilo do Portador: anel de XP como filamento de luz, região inscrita e nível ao centro. */
export function Sigil({ level, progress, inscription, label }: SigilProps) {
  const p = Math.min(1, Math.max(0, progress));
  const circumference = 2 * Math.PI * R;
  const pathId = "sigil-inscription";
  return (
    <svg className="sigil" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label}>
      <defs>
        <path
          id={pathId}
          d={`M ${C - INSCRIPTION_R} ${C} a ${INSCRIPTION_R} ${INSCRIPTION_R} 0 1 1 ${2 * INSCRIPTION_R} 0 a ${INSCRIPTION_R} ${INSCRIPTION_R} 0 1 1 ${-2 * INSCRIPTION_R} 0`}
        />
      </defs>
      {TICKS.map((i) => {
        const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const major = i % 5 === 0;
        const r1 = R + (major ? 5 : 8);
        const r2 = R + 12;
        return (
          <line
            key={i}
            className={major ? "sigil__tick sigil__tick--major" : "sigil__tick"}
            x1={C + Math.cos(a) * r1}
            y1={C + Math.sin(a) * r1}
            x2={C + Math.cos(a) * r2}
            y2={C + Math.sin(a) * r2}
          />
        );
      })}
      <circle className="sigil__track" cx={C} cy={C} r={R} />
      {p > 0 ? (
        <circle
          className="sigil__xp"
          cx={C}
          cy={C}
          r={R}
          strokeDasharray={`${circumference * p} ${circumference}`}
          transform={`rotate(-90 ${C} ${C})`}
        />
      ) : (
        <circle className="sigil__spark" cx={C} cy={C - R} r={3} />
      )}
      <circle className="sigil__core" cx={C} cy={C} r={R - 14} />
      <text className="sigil__level" x={C} y={C + 16} textAnchor="middle">
        {level}
      </text>
      <text className="sigil__caption" x={C} y={C + 42} textAnchor="middle">
        nível
      </text>
      <text className="sigil__inscription">
        <textPath href={`#${pathId}`} startOffset="25%" textAnchor="middle">
          {inscription}
        </textPath>
      </text>
    </svg>
  );
}
