// Sorteio com semente para efeitos e ambiente: o mesmo começo dá sempre a mesma sequência (testes e capturas
// repetíveis), sem Math.random.

export type Rand = () => number;

/** mulberry32: rápido e bom o bastante para partículas. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (r: Rand, a: number, b: number) => a + (b - a) * r();
