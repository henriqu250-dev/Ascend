"""Lobo (Treino): investida (plano da fase 2, seção 3.2).

Só peças do oficial public/game/monstros/lobo.png (123 × 110), visto de três quartos, agachado, olhando para a
direita (no app, espelhado, olha para o herói):
- "cabeca" (orelhas, olhos, focinho e dentes de cima) — nunca gira, só se desloca; "mandibula" (dentes de baixo e
  o queixo) — rosna e morde, a única mudança no rosto, declarada quadro a quadro;
- "orelha_longe" e "orelha_perto" (fora do rosto): giram na base, para a frente no ataque e para trás no dano;
- "corpo" (o tronco e a crina: o que sobra) e a "cauda";
- as 4 patas: traseira de perto ("tras_perto"), traseira de longe ("tras_longe", a mais escura), dianteira de perto
  ("frente_perto") e dianteira de longe ("frente_longe", embaixo da cabeça). Cada pata gira num pivô escondido no
  corpo; o buraco que ela deixa é tapado com o pelo do corpo mais próximo.
"""
from __future__ import annotations

import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from gerar import Character, Piece  # noqa: E402

TS_NAME = "LOBO"
KEY = "monstros/lobo"
PAD = (40, 30, 40, 60)
FACE = [(84, 36), (123, 36), (123, 80), (84, 80)]

P_HEAD = [(66, 4), (124, 4), (124, 82), (86, 82), (80, 70), (74, 52), (68, 36)]
P_JAW = [(91, 66.5), (106, 66.5), (113, 68.5), (115.5, 73), (115.5, 82), (91, 82)]
P_EAR_FAR = [(68.5, 9), (80, 8.5), (86.5, 19), (86.5, 34), (78, 38.5), (68.5, 38.5)]
P_EAR_NEAR = [(108.5, 14), (114, 10.5), (121, 10.5), (121, 34.5), (109, 34.5)]
P_TAIL = [(-1, 48), (12, 48), (13, 74), (-1, 74)]
P_HIND_NEAR = [(0, 60), (33, 57), (37, 86), (30, 111), (-1, 111)]
P_HIND_FAR = [(35, 82), (50, 82), (53, 106), (35, 106)]
P_FRONT_NEAR = [(47, 62), (77, 60), (87, 94), (87, 111), (52, 111), (46, 96)]
P_FRONT_FAR = [(84, 80), (100, 78), (112, 90), (124, 96), (124, 111), (90, 111), (84, 96)]


def make() -> Character:
    body_fill = dict(fill_from=[(10, 20), (80, 20), (80, 60), (10, 60)])
    pieces = [
        Piece("mandibula", P_JAW, pivot=(92, 68), z=7, fill=[(91, 66.5), (114, 66.5), (114, 71.5), (91, 71.5)],
              fill_into="cabeca", fill_from=[(96, 58.5), (107, 58.5), (107, 65.5), (96, 65.5)]),
        Piece("orelha_longe", P_EAR_FAR, pivot=(77, 36), z=6.5, fill=[(68, 12), (87, 12), (87, 39), (68, 39)], fill_into="cabeca",
              fill_from=[(62, 4), (96, 4), (96, 46), (62, 46)], fill_no_outline=True),
        Piece("orelha_perto", P_EAR_NEAR, pivot=(114, 33), z=6.5, fill=[(108, 20), (122, 20), (122, 35), (108, 35)], fill_into="cabeca",
              fill_from=[(95, 10), (124, 10), (124, 46), (95, 46)], fill_no_outline=True),
        Piece("cabeca", P_HEAD, pivot=(96, 50), z=6, face=True),
        Piece("cauda", P_TAIL, pivot=(11, 60), z=0),
        Piece("tras_longe", P_HIND_FAR, pivot=(43, 84), z=1),
        Piece("frente_longe", P_FRONT_FAR, pivot=(93, 82), z=2),
        Piece("tras_perto", P_HIND_NEAR, pivot=(18, 64), z=4, fill=[(0, 56), (36, 56), (36, 80), (0, 80)], **body_fill),
        Piece("frente_perto", P_FRONT_NEAR, pivot=(62, 66), z=5, fill=[(46, 58), (79, 58), (80, 80), (46, 80)], **body_fill),
    ]
    corpo = Piece("corpo", [], pivot=(50, 60), z=3)
    return Character(KEY, PAD, pieces, corpo, FACE)


# ---------- poses ----------

import math  # noqa: E402

from gerar import Q, Track, ease_in, ease_in_out, ease_out, lerp, linear  # noqa: E402

GROUND = 109  # última linha das patas
B_PIV = (50, 60)  # o corpo gira aqui (só um pouco: pelo)
NECK = (82, 52)  # onde a cabeça se apoia no corpo
TAIL_BASE = (11, 60)
LEG_NAMES = ("tras_perto", "tras_longe", "frente_perto", "frente_longe")
LEG_PIVOTS = {"tras_perto": (18, 64), "tras_longe": (43, 84), "frente_perto": (62, 66), "frente_longe": (93, 82)}
STEP = 33
EVENTOS = {
    "entrance": ["corre", "passo", "passo", "passo", "passo", "passo", "trota", "pisa", "derrapa", "rosna"],
    "idle": ["rosna", "arranha"],
    "attack": ["salto", "golpe", "volta", "pouso"],
    "hit": ["ganido"],
    "defeat": ["cede", "tomba"],
    "exit": ["foge", "passo", "passo", "passo", "passo", "passo", "passo", "passo"],
}


def rot(p, c, a):
    r = math.radians(a)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(r) - y * math.sin(r), c[1] + x * math.sin(r) + y * math.cos(r))


def wolf(bx=0.0, by=0.0, body=(0.0, 0.0), tilt=0.0, head=(0.0, 0.0), jaw=0.0, ears=0.0, legs=None, tail=0.0) -> dict:
    """O lobo inteiro: (bx, by) leva tudo; `body` desloca o tronco e `tilt` o inclina um pouco (positivo = focinho
    para baixo); patas, cabeça e cauda vão presas a ele. `head` desloca a cabeça (nunca gira), `jaw` abre (+) ou
    fecha (−) a boca, `ears` gira as orelhas (− para trás, + para a frente), `legs` pata → (ângulo, subida) com
    ângulo − para a frente e subida − para cima, `tail` gira a cauda (− para cima/trás)."""
    legs = legs or {}
    ox, oy = bx + body[0], by + body[1]

    def on_body(p):
        q = rot(p, B_PIV, tilt)
        return (q[0] + ox, q[1] + oy)

    pose = {"corpo": (ox, oy, tilt)}
    for n in LEG_NAMES:
        ang, lift = legs.get(n, (0.0, 0.0))
        pv = LEG_PIVOTS[n]
        q = on_body(pv)
        pose[n] = (q[0] - pv[0], q[1] - pv[1] + lift, tilt + ang)
    q = on_body(NECK)
    hx, hy = q[0] - NECK[0] + head[0], q[1] - NECK[1] + head[1]
    pose["cabeca"] = (hx, hy, 0)
    pose["mandibula"] = (hx, hy + jaw, 0)
    pose["orelha_longe"] = (hx, hy, ears)
    pose["orelha_perto"] = (hx, hy, ears * 0.9)
    q = on_body(TAIL_BASE)
    pose["cauda"] = (q[0] - TAIL_BASE[0], q[1] - TAIL_BASE[1], tilt + tail)
    return pose


def leg_bottom(c: Character, name: str, ang: float) -> int:
    img, ox, oy = c.rotated(name, ang) if ang else (c.layer(name), 0, 0)
    return oy + int(np.where(img[..., 3].any(axis=1))[0].max())


def on_ground(c: Character, pose: dict, plant=()) -> dict:
    """Nenhuma pata passa do chão: a que desceria além dele sobe (encolhe sob o corpo). As de `plant` ficam
    exatamente no chão (contato: derrapagem, arranhar). A cabeça também para no chão."""
    out = dict(pose)
    for name in LEG_NAMES:
        dx, dy, ang = pose[name]
        bottom = leg_bottom(c, name, ang) + round(dy)
        if bottom > GROUND or name in plant:
            out[name] = (dx, dy - (bottom - GROUND), ang)
    # a cabeça também não entra no chão (na derrota ela cai até encostar)
    head = ("cabeca", "mandibula", "orelha_longe", "orelha_perto")
    low = max(leg_bottom(c, n, 0) + round(out[n][1]) for n in ("cabeca", "mandibula"))
    if low > GROUND:
        for n in head:
            dx, dy, ang = out[n]
            out[n] = (dx, dy - (low - GROUND), ang)
    return out


def jaw_moved(pose: dict) -> bool:
    h, m = pose["cabeca"], pose["mandibula"]
    return round(h[0]) != round(m[0]) or round(h[1]) != round(m[1])


JAW_BOX = [88, 56, 118, 84]


class Builder:
    def __init__(self):
        self.c = make()

    def q(self, pose: dict, ms: int, event=None, plant=(), jump=False) -> Q:
        p = on_ground(self.c, pose, plant)
        q = Q(self.c.render(p), ms, event, jump=jump)
        if jaw_moved(p):
            q.facial = [JAW_BOX]
        return q


def merge(qs: list[Q]) -> list[Q]:
    out: list[Q] = []
    for q in qs:
        if out and q.event is None and np.array_equal(out[-1].r.img, q.r.img):
            out[-1].ms += q.ms
            continue
        out.append(q)
    return out


# ---------- galope e trote ----------

GALLOP_LEGS = {  # pata: (defasagem no ciclo, amplitude em graus) — galope rotativo: traseiras, depois dianteiras
    "tras_perto": (0.00, 26),
    "tras_longe": (0.12, 22),
    "frente_perto": (0.50, 28),
    "frente_longe": (0.62, 24),
}
GALLOP_AMP = 1.15


def gallop_pose(p: float, amp: float = GALLOP_AMP) -> dict:
    """Galope na fase `p` (0 a 1): as patas giram (− = para a frente, para onde ele corre) e sobem enquanto vão
    para a frente; o corpo sobe na suspensão e desce no pouso, avançando e recuando um pouco; a cabeça vem meio passo
    atrás, as orelhas deitadas para trás e a cauda esticada."""
    ext = math.sin(2 * math.pi * p)  # +1 esticado (suspensão), −1 recolhido
    legs = {}
    for name, (off, a) in GALLOP_LEGS.items():
        ph = 2 * math.pi * (p + off)
        legs[name] = (a * amp * math.sin(ph), -4.0 * amp * max(0.0, -math.cos(ph)))
    return wolf(
        bx=1.5 * amp * math.sin(2 * math.pi * (p + 0.1)),
        by=-3.0 * amp * ext + 1.5 * amp,
        head=(1.0 * amp * math.sin(2 * math.pi * (p - 0.05)), -2.0 * amp * math.sin(2 * math.pi * (p - 0.12)) + 0.5 * amp),
        jaw=1 if ext < -0.3 else 0,
        ears=-12,
        legs=legs,
        tail=-30 * amp + 8 * amp * math.sin(2 * math.pi * (p + 0.3)),
    )


def gallop(b: Builder, cycles: int = 1, first_event: str | None = "passo") -> list[Q]:
    out = []
    for k in range(cycles):
        for i in range(6):
            ev = (first_event if k == 0 else "passo") if i == 0 else ("passo" if i == 3 else None)
            out.append(b.q(gallop_pose(i / 6), 60, ev, jump=True))
    return out


TROT_LEGS = {  # trote: pares diagonais juntos (dianteira de perto com traseira de longe, e o contrário)
    "frente_perto": (0.0, 16),
    "tras_longe": (0.0, 13),
    "frente_longe": (0.5, 15),
    "tras_perto": (0.5, 14),
}


def trot_pose(p: float) -> dict:
    """Trote: mais econômico — dois tempos, cada par diagonal pisa junto; passo curto mas a pata sobe nítida
    (levanta e põe, em vez de varrer); o corpo quica duas vezes por ciclo, pouco; a cabeça quase parada, acenando a
    cada passo; a boca ofega; a cauda mais baixa, balançando."""
    legs = {}
    for name, (off, a) in TROT_LEGS.items():
        ph = 2 * math.pi * (p + off)
        swing = max(0.0, -math.cos(ph))
        legs[name] = (a * math.sin(ph), -6.0 * swing ** 1.5)
    bob = math.cos(4 * math.pi * p)
    return wolf(
        bx=0.6 * math.sin(4 * math.pi * p),
        by=1.2 * bob + 0.6,
        head=(0, 0.8 * math.cos(4 * math.pi * (p - 0.1)) + 1.0),
        jaw=1 if (p % 0.5) < 0.25 else 0,
        ears=-5 + 3 * math.sin(4 * math.pi * p),
        legs=legs,
        tail=-14 + 7 * math.sin(2 * math.pi * p),
    )


def trot(b: Builder, cycles: int = 1, first_event: str | None = "trota") -> list[Q]:
    out = []
    for k in range(cycles):
        for i in range(6):
            ev = (first_event if k == 0 and i == 0 else ("pisa" if i == 3 else None))
            out.append(b.q(trot_pose(i / 6), 70, ev, jump=True))
    return out


# ---------- derrapagem e guarda ----------

FRONT_PLANT = ("frente_perto", "frente_longe")
ALL = LEG_NAMES


def skid(b: Builder) -> list[Q]:
    """Derrapagem: crava as patas da frente bem à frente e as de trás se recolhem embaixo; o corpo joga o peso para
    trás e o traseiro baixa; escorrega (a poeira é do app); o peso vem para a frente — a cabeça avança e mergulha —,
    volta e assenta. As patas ficam no chão o tempo todo."""
    keys = skid_keys()
    times = [0]
    for ms, _ in keys[:-1]:
        times.append(times[-1] + ms)
    end = times[-1] + keys[-1][0]
    # curvas: freia de uma vez (sai rápido), escorrega, o peso vem para a frente acelerando, volta e assenta devagar
    curves = [ease_out, ease_out, ease_in_out, ease_in_out, ease_out, ease_in_out]
    out: list[Q] = [b.q(keys[0][1], STEP, "derrapa", plant=ALL)]
    t = STEP
    while t < end:
        k = max(i for i, t0 in enumerate(times) if t0 <= t)
        if k + 1 < len(keys):
            u = curves[k + 1]((t - times[k]) / (times[k + 1] - times[k]))
            pose = mixw(keys[k][1], keys[k + 1][1], u)
        else:
            pose = keys[-1][1]
        out.append(b.q(pose, min(STEP, end - t), plant=ALL))
        t += STEP
    return merge(out)


def skid_keys() -> list:
    return [  # (ms, pose)
        (70, wolf(body=(-3, 2), tilt=-4, head=(-2, -2), ears=-16, tail=-42,
                  legs={"frente_perto": (-34, 0), "frente_longe": (-30, 0), "tras_perto": (-18, 0), "tras_longe": (-15, 0)})),
        (60, wolf(body=(-2, 2), tilt=-4, head=(-2, -1), ears=-16, tail=-40,
                  legs={"frente_perto": (-32, 0), "frente_longe": (-28, 0), "tras_perto": (-17, 0), "tras_longe": (-14, 0)})),
        (90, wolf(body=(1, 3), tilt=3, head=(3, 3), ears=-10, tail=-28,
                  legs={"frente_perto": (-20, 0), "frente_longe": (-18, 0), "tras_perto": (-9, 0), "tras_longe": (-8, 0)})),
        (80, wolf(body=(2, 2), tilt=4, head=(4, 3), jaw=1, ears=-6, tail=-20,
                  legs={"frente_perto": (-12, 0), "frente_longe": (-11, 0), "tras_perto": (-5, 0), "tras_longe": (-4, 0)})),
        (90, wolf(body=(-1, 1), tilt=0, head=(0, 1), ears=-3, tail=-10,
                  legs={"frente_perto": (-4, 0), "frente_longe": (-3, 0), "tras_perto": (-2, 0), "tras_longe": (-1, 0)})),
        (80, wolf(body=(0, 1), head=(0, 1))),
    ]


def guard(b: Builder) -> list[Q]:
    """Assume a guarda rosnando: a cabeça baixa e avança, as orelhas deitam, os dentes se fecham num rosnado que
    vibra, e volta à pose oficial."""
    seq = [
        (wolf(head=(1, 2), jaw=-1, ears=-12), 90, "rosna"),
        (wolf(head=(2, 2), jaw=-2, ears=-14), 60, None),
        (wolf(head=(1, 2), jaw=-2, ears=-14), 60, None),
        (wolf(head=(2, 2), jaw=-2, ears=-12), 60, None),
        (wolf(head=(1, 1), jaw=-1, ears=-6), 80, None),
        (wolf(), 120, None),
    ]
    return [b.q(p, ms, ev) for p, ms, ev in seq]


def entrance(b: Builder) -> list[Q]:
    """Vem correndo do fundo (o caminho é do app): 3 ciclos de galope, 1 de trote, derrapagem e guarda."""
    tr = trot(b, 1)
    sk = skid(b)
    # do trote para a freada: um quadro no meio do caminho (sem estalo)
    brake = on_ground(b.c, mixw(trot_pose(5 / 6), skid_keys()[0][1], 0.5), ALL)
    mid = Q(b.c.render(brake), 40, jump=True)
    out = gallop(b, 3, first_event="corre") + tr + [mid] + sk + guard(b)
    return merge(out)


# ---------- espera ----------

def idle(b: Builder) -> list[Q]:
    """Baixo, respirando pesado; rosna (a cabeça avança, os dentes se fecham e vibram); arranha o chão com a pata da
    frente e volta. Os olhos ficam no herói. Começa na pose oficial."""
    seq = [
        (wolf(), 260, None, ()),
        (wolf(body=(0, -1), head=(0, 0), tail=-3), 230, None, ()),
        (wolf(body=(0, -1), head=(0, -1), tail=-4), 230, None, ()),
        (wolf(body=(0, 0), head=(0, -1), tail=-2), 220, None, ()),
        (wolf(body=(0, 1), head=(1, 1), jaw=-1, ears=-8), 120, "rosna", ()),
        (wolf(body=(0, 1), head=(2, 1), jaw=-2, ears=-10), 70, None, ()),
        (wolf(body=(0, 1), head=(1, 1), jaw=-2, ears=-10), 70, None, ()),
        (wolf(body=(0, 1), head=(2, 1), jaw=-2, ears=-10), 70, None, ()),
        (wolf(body=(0, 1), head=(1, 1), jaw=-1, ears=-6), 90, None, ()),
        (wolf(), 240, None, ()),
        (wolf(head=(1, 0), legs={"frente_perto": (-12, -5)}), 110, None, ()),
        (wolf(head=(1, 1), legs={"frente_perto": (9, 0)}), 120, "arranha", ("frente_perto",)),
        (wolf(head=(0, 1), legs={"frente_perto": (4, 0)}), 100, None, ("frente_perto",)),
        (wolf(tail=3), 220, None, ()),
    ]
    return [b.q(p, ms, ev, plant=pl) for p, ms, ev, pl in seq]


# ---------- ataque ----------

def attack(b: Builder) -> list[Q]:
    """Antecipação (agacha, recolhe as patas de trás, a cabeça baixa e recua, treme de tensão), salto (estica:
    traseiras para trás, dianteiras para a frente, boca escancarada — o app acelera o salto até o herói), mordida
    (fecha a boca de uma vez, as patas da frente batem no chão, a câmera treme), sacode a cabeça, volta num pulo e
    assenta. Os instantes saem dos eventos (o app sincroniza o caminho com eles)."""
    crouch = wolf(bx=-2, body=(-1, 7), tilt=2, head=(-5, 7), jaw=1, ears=-20, tail=-42,
                  legs={"tras_perto": (-18, 0), "tras_longe": (-16, 0), "frente_perto": (-6, 0), "frente_longe": (-5, 0)})
    stretch = wolf(by=-7, body=(3, 0), head=(5, -2), jaw=3, ears=10, tail=-20,
                   legs={"tras_perto": (34, -2), "tras_longe": (30, -2), "frente_perto": (-36, -4), "frente_longe": (-32, -4)})
    bite = wolf(body=(2, 1), tilt=3, head=(3, 2), jaw=-3, ears=-10, tail=-24,
                legs={"frente_perto": (-12, 0), "frente_longe": (-10, 0), "tras_perto": (6, 0), "tras_longe": (5, 0)})
    hop = wolf(by=-3, body=(-1, 0), head=(0, 0), jaw=1, ears=-4, tail=-16,
               legs={"frente_perto": (10, -3), "frente_longe": (8, -3), "tras_perto": (-10, -2), "tras_longe": (-9, -2)})
    land = wolf(body=(0, 3), head=(0, 2), ears=-4, tail=-8,
                legs={"frente_perto": (-4, 0), "frente_longe": (-3, 0)})
    out: list[Q] = []

    def tween(a, b_, t0, t1, curve, event=None, plant=()):
        n = max(1, round((t1 - t0) / STEP))
        for i in range(n):
            ms = (t1 - t0) * (i + 1) // n - (t1 - t0) * i // n
            u = curve((i + 1) / n)
            out.append(b.q(mixw(a, b_, u), ms, event if i == 0 else None, plant=plant, jump=True))

    tween(wolf(), crouch, 0, 230, ease_out)  # desce rápido e segura
    for dx in (1, -1, 1):  # treme de tensão, preso no chão
        out.append(b.q(mixw(crouch, crouch, 1, dx=dx), 30, None, jump=True))
    out.append(b.q(stretch, 50, "salto", jump=True))
    out.append(b.q(wolf(by=-6, body=(3, 0), head=(5, -1), jaw=3, ears=10, tail=-22,
                        legs={"tras_perto": (30, -2), "tras_longe": (27, -2), "frente_perto": (-30, -2), "frente_longe": (-27, -2)}), 60, jump=True))
    out.append(b.q(bite, 50, "golpe", jump=True))
    for dx in (2, -1, 2):  # sacode a cabeça com os dentes fechados
        out.append(b.q(mixw(bite, bite, 1, head_dx=dx), 35, jump=True))
    out.append(b.q(hop, 60, "volta", jump=True))
    out.append(b.q(mixw(hop, wolf(by=-2), 0.5), 60, jump=True))
    out.append(b.q(land, 60, "pouso", jump=True))
    tween(land, wolf(by=-1), 0, 110, ease_out)  # o corpo sobe um pouco ao se recompor
    tween(wolf(by=-1), wolf(), 0, 120, ease_in_out)
    return merge(out)


def mixw(a: dict, b_: dict, u: float, dx: float = 0, head_dx: float = 0) -> dict:
    out = {}
    for n in a:
        ax, ay, aa = a[n]
        bx_, by_, ba = b_[n]
        out[n] = (lerp(ax, bx_, u) + dx, lerp(ay, by_, u), lerp(aa, ba, u))
    for n in ("cabeca", "mandibula", "orelha_longe", "orelha_perto"):
        x, y, a_ = out[n]
        out[n] = (x + head_dx, y, a_)
    return out


# ---------- dano, derrota, saída ----------

def hit(b: Builder) -> list[Q]:
    """Ganido: encolhe e é empurrado para trás, a cabeça vai para trás, as orelhas baixam, a boca abre e a cauda
    se recolhe; volta em três quadros."""
    seq = [
        (wolf(bx=-6, body=(0, 3), tilt=-3, head=(-6, -2), jaw=3, ears=-34, tail=24, legs={"frente_perto": (12, -3), "frente_longe": (10, -3), "tras_perto": (6, 0), "tras_longe": (5, 0)}), 60, "ganido"),
        (wolf(bx=-7, body=(0, 3), tilt=-3, head=(-6, -1), jaw=3, ears=-34, tail=24, legs={"frente_perto": (10, -2), "frente_longe": (8, -2), "tras_perto": (5, 0), "tras_longe": (4, 0)}), 60, None),
        (wolf(bx=-5, body=(0, 2), tilt=-1, head=(-3, 1), jaw=2, ears=-24, tail=14, legs={"frente_perto": (5, 0), "frente_longe": (4, 0)}), 70, None),
        (wolf(bx=-2, body=(0, 1), head=(-1, 1), jaw=1, ears=-12, tail=6), 70, None),
        (wolf(bx=-1, ears=-4, tail=2), 60, None),
        (wolf(), 60, None),
    ]
    return [b.q(p, ms, ev, jump=True) for p, ms, ev in seq]


def defeat(b: Builder) -> list[Q]:
    """As patas da frente cedem (o focinho afunda), ele tomba e desaba no chão com as patas abertas, a cabeça cai
    por último e quica; fica caído — no fim do clipe o app o desfaz em blocos."""
    buckle = wolf(body=(0, 4), tilt=6, head=(2, 8), jaw=2, ears=-26, tail=12,
                  legs={"frente_perto": (28, 0), "frente_longe": (24, 0), "tras_perto": (-6, 0), "tras_longe": (-4, 0)})
    down = wolf(body=(-2, 12), tilt=4, head=(3, 22), jaw=2, ears=-30, tail=30,
                legs={"frente_perto": (62, 0), "frente_longe": (-40, 0), "tras_perto": (55, 0), "tras_longe": (-34, 0)})
    out: list[Q] = []
    t = 0
    while t < 240:
        u = ease_out((t + STEP) / 240)
        out.append(b.q(mixw(wolf(), buckle, u), STEP, "cede" if t == 0 else None, jump=True))
        t += STEP
    t = 0
    while t < 300:
        u = ease_in((t + STEP) / 300)
        p = mixw(buckle, down, u)
        out.append(b.q(p, STEP, None, jump=True))
        t += STEP
    # a cabeça quica uma vez no chão
    out.append(b.q(mixw(down, down, 1, head_dx=0) | {}, 40, "tomba", jump=True))
    up = dict(down)
    for n in ("cabeca", "mandibula", "orelha_longe", "orelha_perto"):
        x, y, a = up[n]
        up[n] = (x, y - 3, a)
    out.append(b.q(up, 60, jump=True))
    out.append(b.q(down, 420, jump=True))
    return merge(out)


def exit_(ent: list[Q]) -> list[Q]:
    """Saída da cobrança: foge correndo — os quadros do galope da entrada (o app vira o desenho e o leva embora)."""
    run = [q for q in ent[:6]]
    out = []
    for k in range(4):
        for i, q in enumerate(run):
            ev = ("foge" if k == 0 else "passo") if i == 0 else ("passo" if i == 3 else None)
            out.append(Q(q.r, q.ms, ev, facial=q.facial, jump=True))
    return out


def build():
    b = Builder()
    ent = entrance(b)
    clips = {"entrance": ent, "idle": idle(b), "attack": attack(b), "hit": hit(b), "defeat": defeat(b), "exit": exit_(ent)}
    return b.c, clips
