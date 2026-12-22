// Radar hexagonal com o nível dos seis atributos. SVG desenhado aqui, sem biblioteca; o texto equivalente vai no rótulo.
import { ATTRIBUTE_NAMES, radarScale, type AttributeState } from "../../../domain/game/attributes.ts";

const W = 304;
const H = 230;
const CX = W / 2;
const CY = H / 2;
const R = 72;
const RINGS = 5;

/** Ponto do eixo `i` (o primeiro em cima, no sentido do relógio) a uma fração do raio. */
export function radarPoint(i: number, fraction: number): [number, number] {
  const angle = (Math.PI / 3) * i - Math.PI / 2;
  return [CX + Math.cos(angle) * R * fraction, CY + Math.sin(angle) * R * fraction];
}

const path = (points: ReadonlyArray<[number, number]>) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

export function Radar({ states }: { states: readonly AttributeState[] }) {
  const scale = radarScale(states);
  const label = `Radar dos atributos, escala até o nível ${scale}: ${states.map((s) => `${ATTRIBUTE_NAMES[s.id]} ${s.level}`).join(", ")}.`;
  const values = states.map((s, i) => radarPoint(i, s.level / scale));
  return (
    <svg className="radar" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {Array.from({ length: RINGS }, (_, r) => (
        <polygon key={r} className="radar__ring" points={path(states.map((_, i) => radarPoint(i, (r + 1) / RINGS)))} />
      ))}
      {states.map((s, i) => {
        const [x, y] = radarPoint(i, 1);
        return <line key={s.id} className="radar__axis" x1={CX} y1={CY} x2={x} y2={y} />;
      })}
      <polygon className="radar__area" points={path(values)} />
      {values.map(([x, y], i) => (
        <circle key={states[i]!.id} className="radar__dot" cx={x} cy={y} r={3.5} />
      ))}
      {states.map((s, i) => {
        const [x, y] = radarPoint(i, 1.13);
        const side = i === 0 || i === 3 ? "middle" : i < 3 ? "start" : "end";
        const dy = i === 0 ? -14 : i === 3 ? 8 : -3;
        return (
          <g key={s.id}>
            <text className="radar__label" x={x} y={y + dy} textAnchor={side}>
              {ATTRIBUTE_NAMES[s.id]}
            </text>
            <text className="radar__label radar__level" x={x} y={y + dy + 15} textAnchor={side}>
              {s.level}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
