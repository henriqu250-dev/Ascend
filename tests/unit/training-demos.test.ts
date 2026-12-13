// Demonstrações dos 28 exercícios da rotina do Lyfta (12/12/2026): o boneco mantém o tamanho dos
// ossos, mãos e pés ficam nos alvos, o que deve ficar parado fica parado, e cada movimento segue a
// descrição da fonte (Free Exercise DB ou wger) ou o texto escrito pelo Claude para os exercícios
// próprios. Também a escolha da demonstração por exercício e os músculos pintados de rosa.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { libraryById } from "../../src/data/exercises/library.ts";
import { MUSCLE_LABELS } from "../../src/domain/training/taxonomy.ts";
import { demoFor, EXERCISE_DEMOS, gripOf, workedFor, type ExerciseDemo } from "../../src/domain/training/demos/catalog.ts";
import { bodyClashes, bodySamples, propClashes, propDistance } from "../../src/domain/training/demos/collision.ts";
import { BODY, distance, dot, normalize, poseAt, solvePose, solveTwoBone, sub, type Joints, type Vec3 } from "../../src/domain/training/demos/rig.ts";
import { PPL_UPPER_LOWER } from "../../src/domain/training/templates.ts";

const byKey = (key: string) => EXERCISE_DEMOS.find((d) => d.key === key)!;
const STEPS = 160;

function frames(demo: ExerciseDemo): Array<{ t: number; j: Joints; miss: number; phase: string }> {
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = (demo.cycleSec * i) / STEPS;
    const { pose, phase } = poseAt(demo.keys, demo.cycleSec, t);
    const { joints, miss } = solvePose(pose);
    return { t, j: joints, miss, phase };
  });
}
const angle = (a: Vec3, b: Vec3, c: Vec3) => (Math.acos(Math.max(-1, Math.min(1, dot(normalize(sub(a, b)), normalize(sub(c, b)))))) * 180) / Math.PI;
const elbowAngle = (j: Joints) => angle(j.shoulderLeft, j.elbowLeft, j.wristLeft);
const bar = (j: Joints): Vec3 => {
  const l = gripOf(j.wristLeft, j.handLeft);
  const r = gripOf(j.wristRight, j.handRight);
  return [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2];
};
/** Duração de cada fase (do quadro-chave até o próximo). */
const durations = (d: ExerciseDemo) => d.keys.map((k, i) => ({ phase: k.phase, sec: (d.keys[i + 1]?.at ?? d.cycleSec) - k.at }));

describe("boneco", () => {
  test("dois ossos: alcança o alvo, respeita os tamanhos e dobra para o lado do polo", () => {
    const r = solveTwoBone([0, 0, 0], [0, -0.4, 0], 0.29, 0.26, [0, 0, 1]);
    assert.ok(r.miss < 1e-9);
    assert.ok(Math.abs(distance([0, 0, 0], r.mid) - 0.29) < 1e-9);
    assert.ok(Math.abs(distance(r.mid, r.end) - 0.26) < 1e-9);
    assert.ok(r.mid[2] > 0, "cotovelo para o lado do polo");
    const far = solveTwoBone([0, 0, 0], [0, -2, 0], 0.29, 0.26, [0, 0, 1]);
    assert.ok(far.miss > 1, "fora de alcance: informa quanto faltou");
  });

  for (const demo of EXERCISE_DEMOS) {
    test(`${demo.key}: ossos com tamanho fixo, mãos e pés sempre nos alvos, apoios parados`, () => {
      const all = frames(demo);
      const first = all[0]!.j;
      for (const { j, miss, t } of all) {
        assert.ok(miss < 1e-6, `${t.toFixed(2)} s: alvo fora de alcance (${miss})`);
        const bones: Array<[keyof Joints, keyof Joints, number]> = [
          ["shoulderLeft", "elbowLeft", BODY.upperArm],
          ["elbowLeft", "wristLeft", BODY.forearm],
          ["shoulderRight", "elbowRight", BODY.upperArm],
          ["elbowRight", "wristRight", BODY.forearm],
          ["hipLeft", "kneeLeft", BODY.thigh],
          ["kneeLeft", "ankleLeft", BODY.shin],
          ["hipRight", "kneeRight", BODY.thigh],
          ["kneeRight", "ankleRight", BODY.shin],
        ];
        for (const [a, b, len] of bones) assert.ok(Math.abs(distance(j[a], j[b]) - len) < 1e-6, `${a}-${b}`);
        for (const k of demo.anchored) assert.ok(distance(j[k], first[k]) < 1e-6, `${t.toFixed(2)} s: ${k} saiu do lugar`);
        for (const p of [j.toeLeft, j.toeRight, j.kneeLeft, j.kneeRight, j.wristLeft, j.wristRight]) assert.ok(p[1] > 0.02, "nada atravessa o chão");
        for (const p of demo.props(j)) if (p.kind === "disc") assert.ok(p.center[1] - p.radius > 0, "anilha acima do chão");
      }
      assert.ok(new Set(all.map((f) => f.phase)).size >= (demo.keys.length > 1 ? 2 : 1), "o movimento tem fases");
      assert.ok(demo.camera.views.length === 3 && new Set(demo.camera.views.map((v) => v.label)).size === 3, "três ângulos");
    });
  }

  test("só a bicicleta e a esteira giram sem parar (velocidade constante); o resto tem quadros de pausa ou volta", () => {
    const linear = EXERCISE_DEMOS.filter((d) => d.keys.some((k) => k.linear)).map((d) => d.key);
    assert.deepEqual(linear.sort(), ["bicicleta-ergometrica", "caminhada-esteira"]);
  });
});

describe("supino reto com barra (fonte: Free Exercise DB)", () => {
  const demo = byKey("supino-reto-barra");
  const all = frames(demo);
  const ys = all.map((f) => bar(f.j)[1]);
  const top = all[ys.indexOf(Math.max(...ys))]!.j;
  const bottom = all[ys.indexOf(Math.min(...ys))]!.j;

  test("no alto, braços estendidos sobre os ombros; embaixo, a barra toca o meio do peito", () => {
    assert.ok(elbowAngle(top) >= 160, `cotovelo no alto: ${elbowAngle(top).toFixed(0)}°`);
    assert.ok(Math.abs(bar(top)[2] - top.shoulderLeft[2]) < 0.03, "barra sobre os ombros");
    const chestTop = bottom.shoulderLeft[1] + 0.13;
    assert.ok(bar(bottom)[1] - chestTop < 0.02 && bar(bottom)[1] - chestTop > -0.005, "barra encosta no peito, sem atravessar");
    assert.ok(bar(bottom)[2] > bottom.shoulderLeft[2] && bar(bottom)[2] < bottom.chest[2], "entre os ombros e o meio do tronco");
  });

  test("pegada média: cerca de 90 graus no cotovelo no meio do movimento", () => {
    const midY = (Math.max(...ys) + Math.min(...ys)) / 2;
    const mid = all.reduce((best, f) => (Math.abs(bar(f.j)[1] - midY) < Math.abs(bar(best.j)[1] - midY) ? f : best));
    const a = elbowAngle(mid.j);
    assert.ok(a > 75 && a < 105, `${a.toFixed(0)}°`);
  });

  test("barra na horizontal; anilhas nunca abaixo do chão", () => {
    for (const { j } of all) {
      assert.ok(Math.abs(gripOf(j.wristLeft, j.handLeft)[1] - gripOf(j.wristRight, j.handRight)[1]) < 1e-9);
      for (const p of demo.props(j)) if (p.kind === "disc") assert.ok(p.center[1] - p.radius > 0, "anilha acima do chão");
    }
  });

  test("tempo: segura 1 s no alto, descida com pelo menos o dobro da subida, pausa breve no peito", () => {
    const [hold, down, pause, up] = durations(demo);
    assert.ok(hold!.sec >= 1);
    assert.ok(down!.sec >= 2 * up!.sec - 1e-9, `${down!.sec} × ${up!.sec}`);
    assert.ok(pause!.sec > 0 && pause!.sec <= 0.5);
  });
});

describe("rosca direta na polia (fonte: Free Exercise DB)", () => {
  const demo = byKey("rosca-direta-polia");
  const all = frames(demo);

  test("só os antebraços se movem: ombros, cotovelos e bacia parados", () => {
    const f0 = all[0]!.j;
    for (const { j } of all) {
      for (const k of ["shoulderLeft", "shoulderRight", "elbowLeft", "elbowRight", "pelvis", "head"] as const) assert.ok(distance(j[k], f0[k]) < 1e-6, k);
      assert.ok(Math.abs(j.elbowLeft[0] - j.shoulderLeft[0]) < 0.03, "cotovelo junto ao tronco");
    }
  });

  test("da extensão até a barra na altura dos ombros, com pegada na largura dos ombros", () => {
    const ys = all.map((f) => bar(f.j)[1]);
    const top = all[ys.indexOf(Math.max(...ys))]!.j;
    const low = all[ys.indexOf(Math.min(...ys))]!.j;
    assert.ok(elbowAngle(low) >= 165, `embaixo: ${elbowAngle(low).toFixed(0)}°`);
    assert.ok(bar(top)[1] >= top.shoulderLeft[1] - 0.08, "barra na altura dos ombros");
    assert.ok(Math.abs(distance(low.wristLeft, low.wristRight) - distance(low.shoulderLeft, low.shoulderRight)) < 0.05);
  });

  test("tempo: segura 1 s em cima e desce mais devagar do que sobe", () => {
    const [, up, hold, down] = durations(demo);
    assert.ok(hold!.sec >= 1);
    assert.ok(down!.sec > up!.sec);
  });
});

describe("agachamento búlgaro sem carga (texto escrito pelo Claude)", () => {
  const demo = byKey("agachamento-bulgaro-sem-carga");
  const all = frames(demo);
  const low = all.reduce((best, f) => (f.j.pelvis[1] < best.j.pelvis[1] ? f : best)).j;

  test("pé de trás no banco e pé da frente no chão", () => {
    const pad = Math.max(...demo.props(low).filter((p) => p.kind === "box").map((p) => (p.kind === "box" ? p.max[1] : 0)));
    assert.ok(Math.abs(low.ankleRight[1] - pad) < 0.08, "peito do pé de trás sobre o banco");
    assert.ok(low.ankleLeft[1] < 0.1, "pé da frente no chão");
  });

  test("embaixo: coxa da frente perto da horizontal, joelho de trás perto do chão sem encostar", () => {
    assert.ok(Math.abs(low.hipLeft[1] - low.kneeLeft[1]) < 0.08, "coxa da frente quase horizontal");
    assert.ok(low.kneeRight[1] < 0.2 && low.kneeRight[1] > 0.06, `joelho de trás a ${low.kneeRight[1].toFixed(2)} m`);
  });

  test("joelho da frente na direção do pé e tronco quase ereto", () => {
    for (const { j } of all) {
      assert.ok(Math.abs(j.kneeLeft[0] - j.ankleLeft[0]) < 0.03, "joelho não cai para dentro");
      const lean = (Math.acos(normalize(sub(j.neck, j.pelvis))[1]) * 180) / Math.PI;
      assert.ok(lean < 15, `inclinação ${lean.toFixed(0)}°`);
    }
  });

  test("tem descrição escrita e identificada; os da biblioteca usam a da fonte", () => {
    assert.equal(demo.howTo?.author, "claude");
    assert.deepEqual(
      demo.howTo?.sections.map((s) => s.label),
      ["Posição inicial", "Movimento", "Final"],
    );
    assert.equal(byKey("supino-reto-barra").howTo, null);
    assert.equal(byKey("rosca-direta-polia").howTo, null);
  });
});

describe("qual exercício tem demonstração", () => {
  const lib = (id: string) => ({ id, name: "x", altNames: [], library: {} });
  const own = (name: string, altNames: string[] = []) => ({ id: "own:1", name, altNames, library: null });

  test("biblioteca pelo id; exercício próprio pelo nome ou pelo nome no Lyfta", () => {
    assert.equal(demoFor(lib("lib:supino-reto-barra"))?.key, "supino-reto-barra");
    assert.equal(demoFor(lib("lib:rosca-direta-polia"))?.key, "rosca-direta-polia");
    assert.equal(demoFor(own("Agachamento búlgaro sem carga"))?.key, "agachamento-bulgaro-sem-carga");
    assert.equal(demoFor(own("Meu búlgaro", ["bulgarian split squat"]))?.key, "agachamento-bulgaro-sem-carga", "sem maiúsculas nem acentos");
    assert.equal(demoFor(own("Minha flexora", ["Lever Kneeling Leg Curl"]))?.key, "flexora-ajoelhada");
  });

  test("todos os exercícios da rotina do Lyfta têm demonstração, e cada uma serve a um exercício só", () => {
    const lib = libraryById();
    const seen = new Map<string, string>();
    for (const day of PPL_UPPER_LOWER.days) {
      for (const item of day.items) {
        const o = PPL_UPPER_LOWER.own.find((x) => `modelo:${x.key}` === item.exercise);
        const e = o ? { id: "own:x", name: o.name, altNames: o.altNames, library: null } : { id: item.exercise, name: lib.get(item.exercise)!.name, altNames: [], library: lib.get(item.exercise)! };
        const d = demoFor(e);
        assert.ok(d, `${day.name}: ${e.name} sem demonstração`);
        const before = seen.get(d.key);
        assert.ok(!before || before === e.name, `${d.key} serve a ${before} e a ${e.name}`);
        seen.set(d.key, e.name);
      }
    }
    assert.equal(seen.size, 28);
    assert.equal(EXERCISE_DEMOS.length, 28, "nenhuma demonstração fora da rotina");
  });

  test("os outros ficam sem demonstração (nada inventado para eles)", () => {
    assert.equal(demoFor(lib("lib:supino-reto-halteres")), undefined);
    assert.equal(demoFor(lib("lib:remada-curvada-barra")), undefined);
    assert.equal(demoFor(lib("lib:agachamento-bulgaro-halteres")), undefined, "a versão com halteres é outro exercício");
    assert.equal(demoFor(own("Supino reto com barra")), undefined, "próprio com nome da biblioteca não pega a demonstração por nome");
  });

  test("texto escrito pelo Claude só nos exercícios próprios; os da biblioteca usam a fonte", () => {
    const written = EXERCISE_DEMOS.filter((d) => d.howTo).map((d) => d.key);
    const owns = EXERCISE_DEMOS.filter((d) => d.libraryIds.length === 0).map((d) => d.key);
    assert.deepEqual(written.sort(), owns.sort());
    assert.equal(owns.length, 8);
    for (const d of EXERCISE_DEMOS.filter((x) => x.howTo)) {
      assert.equal(d.howTo!.author, "claude");
      assert.deepEqual(
        d.howTo!.sections.map((s) => s.label),
        ["Posição inicial", "Movimento", "Final"],
        d.key,
      );
    }
  });
});

describe("músculos em rosa", () => {
  const lib = libraryById();
  const entryOf = (id: string) => ({ library: lib.get(id)!, group: lib.get(id)!.group, secondary: lib.get(id)!.secondary });

  test("cada demonstração tem a sua classificação (principal e secundários), e é ela que pinta o boneco", () => {
    for (const d of EXERCISE_DEMOS) {
      assert.ok(d.worked && d.worked.primary.length > 0, `${d.key}: sem músculo principal`);
      for (const m of [...d.worked.primary, ...d.worked.secondary]) assert.ok(m in MUSCLE_LABELS, `${d.key}: músculo desconhecido ${m}`);
      const both = d.worked.primary.filter((m) => d.worked!.secondary.includes(m));
      assert.deepEqual(both, [], `${d.key}: músculo principal e secundário ao mesmo tempo`);
    }
    // Vale mesmo para exercício da biblioteca (a lista da fonte continua na ajuda).
    assert.deepEqual(workedFor(byKey("voador"), entryOf("lib:voador")), { primary: ["peitoral-medio"], secondary: ["deltoide-anterior"] });
    assert.deepEqual(workedFor(byKey("crucifixo-inverso-maquina"), entryOf("lib:crucifixo-inverso-maquina")), { primary: ["deltoide-posterior"], secondary: ["romboides", "trapezio-medio"] });
    assert.deepEqual(workedFor(byKey("panturrilha-em-pe-halteres"), entryOf("lib:panturrilha-em-pe-halteres")), { primary: ["gastrocnemio", "soleo"], secondary: [] });
  });

  test("a classificação não contradiz a fonte: o principal da biblioteca sempre aparece em rosa", () => {
    for (const d of EXERCISE_DEMOS) {
      for (const id of d.libraryIds) {
        const source = lib.get(id);
        if (!source) continue;
        const colored = [...d.worked!.primary, ...d.worked!.secondary];
        for (const m of source.muscles.primary) assert.ok(colored.includes(m), `${d.key}: ${m} (principal na fonte) sem rosa`);
      }
    }
  });

  test("sem classificação na demonstração: os músculos da biblioteca; exercício próprio, um músculo por grupo", () => {
    const bare = (key: string) => ({ ...byKey(key), worked: undefined });
    assert.deepEqual(workedFor(bare("supino-reto-barra"), entryOf("lib:supino-reto-barra")), { primary: lib.get("lib:supino-reto-barra")!.muscles.primary, secondary: lib.get("lib:supino-reto-barra")!.muscles.secondary });
    assert.deepEqual(workedFor(bare("flexora-ajoelhada"), { library: null, group: "posteriores", secondary: ["panturrilhas"] }), { primary: ["isquiotibiais"], secondary: ["gastrocnemio"] });
    assert.equal(byKey("flexora-ajoelhada").workingSide, -1, "só a perna esquerda do boneco trabalha");
  });
});

describe("cada movimento segue a sua descrição", () => {
  const kneeAngle = (j: Joints, side: "Left" | "Right" = "Left") => angle(j[`hip${side}`], j[`knee${side}`], j[`ankle${side}`]);
  const elbowR = (j: Joints) => angle(j.shoulderRight, j.elbowRight, j.wristRight);
  const extremes = (d: ExerciseDemo, f: (j: Joints) => number) => {
    const all = frames(d).map((x) => f(x.j));
    return { min: Math.min(...all), max: Math.max(...all) };
  };
  /** Fases com "segure", "pausa" ou "contraia" e quanto tempo duram. */
  const holds = (d: ExerciseDemo) => durations(d).filter((x) => /segure|pausa|sinta|contraia|alongamento/i.test(x.phase));

  test("as fontes que pedem 1 segundo no alto têm pelo menos 1 s parado", () => {
    for (const key of ["supino-inclinado-halteres", "voador", "triceps-polia-barra", "rosca-direta-polia", "remada-cavalinho-apoio-peito", "cadeira-extensora", "cadeira-flexora", "cadeira-abdutora", "panturrilha-em-pe-halteres", "abdominal-maquina", "mesa-flexora"]) {
      const h = holds(byKey(key));
      assert.ok(h.length === 1 && h[0]!.sec >= 1 - 1e-9, `${key}: ${JSON.stringify(h)}`);
    }
  });

  test("depois da contração, a volta (devagar nas fontes) leva pelo menos o tempo da ida", () => {
    for (const key of ["supino-inclinado-halteres", "voador", "triceps-polia-barra", "rosca-direta-polia", "remada-cavalinho-apoio-peito", "cadeira-extensora", "cadeira-flexora", "panturrilha-em-pe-halteres", "abdominal-maquina"]) {
      const all = durations(byKey(key));
      const h = all.findIndex((x) => /segure|pausa|sinta|contraia/i.test(x.phase));
      assert.ok(all[h + 1]!.sec >= all[h - 1]!.sec - 1e-9, `${key}: ${JSON.stringify(all)}`);
    }
  });

  test("voador: junta as pegadas à frente com os braços na altura dos ombros", () => {
    const all = frames(byKey("voador"));
    const close = Math.min(...all.map((f) => distance(f.j.wristLeft, f.j.wristRight)));
    assert.ok(close < 0.2, `mãos a ${close.toFixed(2)} m`);
    for (const { j } of all) assert.ok(Math.abs(j.wristLeft[1] - j.shoulderLeft[1]) < 0.06, "braço paralelo ao chão");
  });

  test("elevação lateral: braços até ficarem paralelos ao chão, sem passar", () => {
    const top = extremes(byKey("elevacao-lateral-maquina"), (j) => j.wristRight[1] - j.shoulderRight[1]);
    assert.ok(top.max > -0.06 && top.max < 0.06, `${top.max.toFixed(2)}`);
  });

  test("crucifixo inverso: abre em semicírculo até as mãos ficarem para os lados", () => {
    const open = extremes(byKey("crucifixo-inverso-maquina"), (j) => j.wristRight[0] - j.shoulderRight[0]);
    assert.ok(open.max > 0.4 && open.min < 0.1);
  });

  test("tríceps na polia: do antebraço para cima até o braço estendido", () => {
    const e = extremes(byKey("triceps-polia-barra"), elbowR);
    assert.ok(e.min < 60 && e.max > 160, `${e.min.toFixed(0)}–${e.max.toFixed(0)}°`);
  });

  test("pulldown com braços estendidos: braços sempre estendidos, tronco a ~30° e mãos até as coxas", () => {
    const d = byKey("pulldown-bracos-estendidos");
    const all = frames(d);
    for (const { j } of all) {
      assert.ok(elbowR(j) > 150, `cotovelo ${elbowR(j).toFixed(0)}°`);
      const lean = (Math.acos(normalize(sub(j.neck, j.pelvis))[1]) * 180) / Math.PI;
      assert.ok(Math.abs(lean - 30) < 3, `tronco a ${lean.toFixed(0)}°`);
    }
    // No fim, as mãos chegam às coxas (por fora delas) e a barra encosta na frente das coxas, sem entrar.
    const end = solvePose(d.keys[2]!.pose).joints;
    assert.ok(end.wristRight[1] < end.hipRight[1] && end.wristRight[1] > end.kneeRight[1], "mãos na altura das coxas");
    assert.ok(end.wristRight[0] - end.hipRight[0] > 0.12, "do lado de fora das coxas");
    const barProp = d.props(end).find((p) => p.kind === "rod" && p.tone === "metal" && Math.abs(p.a[0] - p.b[0]) > 0.8)!;
    const gap = Math.min(...bodySamples(end).filter((x) => x.part === "coxa").map((x) => propDistance(x.at, barProp) - x.radius));
    assert.ok(gap > -0.012 && gap < 0.01, `barra a ${(gap * 100).toFixed(1)} cm das coxas`);
  });

  test("remadas: puxam até as mãos passarem perto do tronco, com o corpo parado no apoio", () => {
    for (const key of ["remada-cavalinho-apoio-peito", "remada-articulada"]) {
      const e = extremes(byKey(key), elbowR);
      assert.ok(e.max > 150 && e.min < 80, `${key}: ${e.min.toFixed(0)}–${e.max.toFixed(0)}°`);
    }
  });

  test("puxada aberta: pegadas mais abertas que os ombros, descendo até perto da altura dos ombros", () => {
    const all = frames(byKey("puxada-aberta-articulada"));
    for (const { j } of all) assert.ok(distance(j.wristLeft, j.wristRight) > distance(j.shoulderLeft, j.shoulderRight) + 0.2);
    const low = Math.min(...all.map((f) => f.j.wristRight[1] - f.j.shoulderRight[1]));
    assert.ok(low > -0.05 && low < 0.12, `${low.toFixed(2)}`);
  });

  test("hack: costas no encosto, joelhos sem travar no alto e um pouco abaixo de 90° embaixo; base fechada com os pés a ~8 cm", () => {
    for (const key of ["agachamento-hack", "agachamento-hack-base-fechada"]) {
      const d = byKey(key);
      const all = frames(d);
      const spine0 = normalize(sub(all[0]!.j.neck, all[0]!.j.pelvis));
      for (const { j } of all) assert.ok(distance(normalize(sub(j.neck, j.pelvis)), spine0) < 1e-6, "tronco desliza sem mudar de ângulo");
      const k = extremes(d, kneeAngle);
      assert.ok(k.max > 160 && k.max < 175, `${key} no alto: ${k.max.toFixed(0)}°`);
      assert.ok(k.min > 80 && k.min < 90, `${key} embaixo: ${k.min.toFixed(0)}°`);
    }
    const gap = (key: string) => distance(frames(byKey(key))[0]!.j.ankleLeft, frames(byKey(key))[0]!.j.ankleRight);
    assert.ok(gap("agachamento-hack-base-fechada") < 0.13 && gap("agachamento-hack") > 0.25);
  });

  test("leg press: no alto, tronco e pernas a 90° sem travar; embaixo, coxa e perna a 90°", () => {
    const d = byKey("leg-press");
    const k = extremes(d, kneeAngle);
    assert.ok(k.max > 160 && k.max < 175, `alto: ${k.max.toFixed(0)}°`);
    assert.ok(Math.abs(k.min - 90) < 2, `embaixo: ${k.min.toFixed(0)}°`);
    const top = frames(d)[0]!.j;
    const hip = angle(top.neck, top.pelvis, top.kneeLeft);
    assert.ok(Math.abs(hip - 90) < 8, `tronco × coxa ${hip.toFixed(0)}°`);
  });

  test("cadeiras: extensora de 90° até estender; flexora de estendida até dobrar bem", () => {
    const ext = extremes(byKey("cadeira-extensora"), kneeAngle);
    assert.ok(Math.abs(ext.min - 90) < 3 && ext.max > 170, `${ext.min.toFixed(0)}–${ext.max.toFixed(0)}°`);
    const flx = extremes(byKey("cadeira-flexora"), kneeAngle);
    assert.ok(flx.max > 175 && flx.min < 70, `${flx.min.toFixed(0)}–${flx.max.toFixed(0)}°`);
    const mesa = extremes(byKey("mesa-flexora"), kneeAngle);
    assert.ok(mesa.max > 170 && mesa.min < 70, `${mesa.min.toFixed(0)}–${mesa.max.toFixed(0)}°`);
  });

  test("stiff: joelhos parados e levemente flexionados, quadril para trás, barra rente às pernas até abaixo dos joelhos", () => {
    const d = byKey("stiff-barra");
    const all = frames(d);
    const k0 = all[0]!.j;
    for (const { j } of all) {
      assert.ok(distance(j.kneeLeft, k0.kneeLeft) < 0.01, "joelhos no lugar");
      assert.ok(kneeAngle(j) > 145 && kneeAngle(j) < 170, `joelho ${kneeAngle(j).toFixed(0)}°`);
      assert.ok(bar(j)[2] < j.kneeLeft[2] && bar(j)[2] > j.kneeLeft[2] - 0.2, "barra perto das pernas, na frente");
    }
    const low = all.reduce((b, f) => (bar(f.j)[1] < bar(b.j)[1] ? f : b)).j;
    assert.ok(bar(low)[1] < low.kneeLeft[1], "barra passa dos joelhos");
    assert.ok(low.pelvis[2] > k0.pelvis[2] + 0.05, "quadril vai para trás");
  });

  test("abdutora: afasta as pernas com o tronco parado", () => {
    const e = extremes(byKey("cadeira-abdutora"), (j) => distance(j.kneeLeft, j.kneeRight));
    assert.ok(e.max - e.min > 0.25, `${e.min.toFixed(2)}–${e.max.toFixed(2)} m`);
  });

  test("panturrilha: ponta dos pés parada na tábua, calcanhares saem do chão e sobem", () => {
    const d = byKey("panturrilha-em-pe-halteres");
    const e = extremes(d, (j) => j.ankleLeft[1]);
    // O calcanhar desenhado (o pé vai do calcanhar à ponta, abaixado até a sola) quase encosta no chão.
    const heel = (j: Joints) => Math.min(...bodySamples(j).filter((s) => s.part === "pé" && s.side === -1).map((s) => s.at[1] - s.radius));
    assert.ok(heel(solvePose(d.keys[0]!.pose).joints) < 0.015, "calcanhar no chão embaixo");
    assert.ok(e.max - e.min > 0.08, `sobe ${(e.max - e.min).toFixed(2)} m`);
  });

  test("abdominal na máquina: flexiona o tronco e sobe as pernas ao mesmo tempo", () => {
    const all = frames(byKey("abdominal-maquina"));
    const lift = all.map((f) => f.j.kneeLeft[1]);
    const curl = all.map((f) => angle(f.j.head, f.j.chest, f.j.pelvis));
    const i = lift.indexOf(Math.max(...lift));
    assert.equal(curl.indexOf(Math.min(...curl)), i, "o tronco fecha quando as pernas sobem");
    assert.ok(Math.max(...curl) - Math.min(...curl) > 25);
  });

  test("bicicleta: pedais num círculo, joelhos nunca travados", () => {
    const all = frames(byKey("bicicleta-ergometrica"));
    for (const { j } of all) assert.ok(kneeAngle(j) < 165 && kneeAngle(j) > 60, `joelho ${kneeAngle(j).toFixed(0)}°`);
    const ys = all.map((f) => f.j.ankleRight[1]);
    assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 0.32) < 0.01, "diâmetro do pedal");
  });

  test("esteira: braços em sentido contrário às pernas e pé de apoio na lona", () => {
    const all = frames(byKey("caminhada-esteira"));
    for (const { j } of all) {
      const legs = j.ankleLeft[2] - j.ankleRight[2];
      const arms = j.wristLeft[2] - j.wristRight[2];
      if (Math.abs(legs) > 0.2) assert.ok(Math.sign(legs) === -Math.sign(arms), "braço esquerdo vai com a perna direita");
      assert.ok(Math.min(j.ankleLeft[1], j.ankleRight[1]) < 0.27, "sempre um pé na lona");
    }
  });

  test("flexora ajoelhada: só a perna esquerda dobra, até o calcanhar perto do glúteo", () => {
    const d = byKey("flexora-ajoelhada");
    const left = extremes(d, (j) => kneeAngle(j, "Left"));
    const right = extremes(d, (j) => kneeAngle(j, "Right"));
    assert.ok(left.max > 165 && left.min < 65, `${left.min.toFixed(0)}–${left.max.toFixed(0)}°`);
    assert.ok(right.max - right.min < 1e-6, "perna de apoio parada");
  });

  test("abdominal deitado: enrola o tronco tirando os ombros do banco, lombar apoiada", () => {
    const all = frames(byKey("abdominal-deitado-maquina"));
    const sh = all.map((f) => f.j.shoulderLeft[1]);
    assert.ok(Math.max(...sh) - Math.min(...sh) > 0.1, "ombros sobem");
    for (const { j } of all) assert.ok(Math.abs(j.pelvis[1] - all[0]!.j.pelvis[1]) < 1e-9, "lombar parada");
  });
});

describe("física: corpo e aparelhos", () => {
  /** 49 quadros do ciclo, com as peças de cada um e quais peças se movem. */
  const cycle = (d: ExerciseDemo) => {
    const all = Array.from({ length: 49 }, (_, i) => {
      const t = (d.cycleSec * i) / 48;
      const j = solvePose(poseAt(d.keys, d.cycleSec, t).pose).joints;
      return { t, j, props: d.props(j) };
    });
    const moving = new Set<number>();
    all[0]!.props.forEach((p, i) => {
      if (all.some((f) => JSON.stringify(f.props[i]) !== JSON.stringify(p))) moving.add(i);
    });
    return { all, moving };
  };

  for (const demo of EXERCISE_DEMOS) {
    test(`${demo.key}: nenhum aparelho atravessa o corpo, nenhuma peça passa por outra, pés no chão ou nos apoios`, () => {
      const { all, moving } = cycle(demo);
      for (const { t, j, props } of all) {
        const body = bodyClashes(j, props);
        assert.deepEqual(body, [], `${t.toFixed(2)} s: ${JSON.stringify(body)}`);
        const parts = propClashes(props, moving);
        assert.deepEqual(parts, [], `${t.toFixed(2)} s: ${JSON.stringify(parts)}`);
        for (const s of bodySamples(j)) assert.ok(s.at[1] - s.radius > -0.012, `${t.toFixed(2)} s: ${s.part} abaixo do chão`);
      }
    });

    test(`${demo.key}: todo estofado encosta no corpo em algum momento (nada flutua perto dele)`, () => {
      const { all } = cycle(demo);
      all[0]!.props.forEach((p, i) => {
        if (p.tone !== "estofado") return;
        const gap = Math.min(...all.map(({ j, props }) => Math.min(...bodySamples(j).map((s) => propDistance(s.at, props[i]!) - s.radius))));
        assert.ok(gap < 0.015, `estofado #${i} a ${(gap * 100).toFixed(1)} cm do corpo`);
      });
    });
  }

  test("voador e crucifixo inverso não se confundem: costas no encosto e fechar, peito no apoio e abrir", () => {
    const check = (key: string, padBehind: boolean, effortOpens: boolean) => {
      const d = byKey(key);
      const j0 = solvePose(d.keys[0]!.pose).joints;
      const pad = d.props(j0).find((p) => p.kind === "obox" && p.tone === "estofado")!;
      assert.equal(pad.kind === "obox" && pad.center[2] > j0.chest[2], padBehind, `${key}: lado do apoio`);
      const effort = d.keys[1]!;
      const before = solvePose(effort.pose).joints;
      const after = solvePose(d.keys[2]!.pose).joints;
      const spread = (x: Joints) => distance(x.wristLeft, x.wristRight);
      assert.equal(spread(after) > spread(before), effortOpens, `${key}: o esforço ${effortOpens ? "abre" : "fecha"} os braços`);
    };
    check("voador", true, false);
    check("crucifixo-inverso-maquina", false, true);
    const back = solvePose(byKey("crucifixo-inverso-maquina").keys[2]!.pose).joints;
    assert.ok(back.wristRight[2] >= back.shoulderRight[2] - 0.02, "no crucifixo inverso, os braços abrem até a linha do corpo");
  });
});
