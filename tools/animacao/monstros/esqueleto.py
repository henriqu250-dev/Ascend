"""Esqueleto (Rotina): montagem (plano da fase 2, seção 3.1).

Só peças do oficial public/game/monstros/esqueleto.png (92 × 128), recortadas por polígono:
- "cranio" (com os olhos, o nariz e os dentes de cima) — nunca gira, só se desloca;
- "mandibula" (os dentes de baixo e o osso) — abre e bate; é a única mudança no rosto, declarada quadro a quadro;
- "tronco" (coluna, costelas e clavículas: o que sobra), "bacia", as duas pernas, o braço livre, o braço da espada
  em duas peças (do ombro ao cotovelo; do cotovelo ao punho fechado) e a "espada" (lâmina, guarda e pomo).
O cabo da espada, escondido pelo punho no oficial, é completado com as linhas do próprio cabo que aparecem abaixo do
punho (para a espada solta não ficar partida ao meio). O buraco que um braço deixa no tronco é tapado com o tronco.
"""
from __future__ import annotations

import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from gerar import Character, Piece  # noqa: E402

TS_NAME = "ESQUELETO"
KEY = "monstros/esqueleto"
PAD = (70, 40, 40, 70)
FACE = [(46, 28), (87, 28), (87, 57), (46, 57)]
JAW_BOX = [48, 53, 81, 64]

P_UPPER_L = [(36, 57), (51, 57), (51, 72), (44, 80), (38, 80), (33, 76.5), (32, 72), (34, 68)]
P_ARM_L = [(36, 57), (51, 57), (51, 72), (43, 84), (22, 91.5), (4, 91.5), (4, 74.6), (24, 74.6), (30, 70.5), (34, 68)]
P_ARM_R = [(74, 59), (86, 60), (95, 92), (95, 113), (74, 113), (76, 95), (77, 70)]
P_JAW = [(50, 56.5), (81, 56.5), (81, 62.5), (50, 62.5)]
P_LEG_L = [(44, 95.5), (57, 95.5), (55, 108), (52, 120), (56, 129), (24, 129), (25, 120), (29, 104), (36, 97)]
P_LEG_R = [(60, 95.5), (77, 95.5), (79, 110), (81, 118), (89, 129), (57, 129), (59, 118), (58, 104)]
P_PELVIS = [(44, 86.5), (80, 86.5), (80, 100), (44, 100)]
P_SWORD = [(-1, -1), (32, -1), (32, 110), (-1, 110)]
P_SKULL = [(33, 7), (93, 7), (93, 57), (33, 57)]


def make() -> Character:
    pieces = [
        Piece("ombro_e", P_UPPER_L, pivot=(44, 61), z=7, fill=[(43, 57), (52, 57), (52, 73), (43, 73)]),
        Piece("antebraco_e", P_ARM_L, pivot=(35, 77), z=7),
        Piece("braco_d", P_ARM_R, pivot=(78, 63), z=4, fill=[(72, 59), (79, 59), (79, 73), (72, 73)]),
        Piece("mandibula", P_JAW, pivot=(52, 58), z=6, fill=[(50, 56.5), (81, 56.5), (81, 59.5), (50, 59.5)],
              fill_into="cranio", fill_from=[(55, 53.5), (78, 53.5), (78, 56.5), (55, 56.5)]),
        Piece("perna_e", P_LEG_L, pivot=(51, 98), z=1),
        Piece("perna_d", P_LEG_R, pivot=(69, 98), z=1),
        Piece("bacia", P_PELVIS, pivot=(61, 93), z=2),
        Piece("espada", P_SWORD, pivot=(13, 84), z=6),
        Piece("cranio", P_SKULL, pivot=(62, 40), z=5, face=True),
    ]
    tronco = Piece("tronco", [], pivot=(61, 90), z=3)
    c = Character(KEY, PAD, pieces, tronco, FACE)
    complete_grip(c)
    return c


def complete_grip(c: Character) -> None:
    """O cabo da espada escondido pelo punho: as linhas 93–96 do próprio cabo, repetidas para cima, só onde o punho
    cobre (na pose oficial nada muda; solta, a espada não fica partida)."""
    sword = c.layers["espada"][0]
    fist = c.layers["antebraco_e"][0][..., 3] > 0
    for y in range(75, 90):
        src = 93 + (y - 75) % 4
        for x in range(9, 16):
            if fist[y, x] and sword[y, x, 3] == 0 and c.official[src, x, 3] > 0:
                sword[y, x] = c.official[src, x]


# ---------- poses ----------

import math  # noqa: E402

from gerar import Q, Track, back_out, ease_in, ease_in_out, ease_out, lerp, linear  # noqa: E402

GROUND = 127  # última linha dos pés
T_PIV = (61, 90)  # o tronco gira na bacia
NECK = (62, 58)  # onde o crânio apoia
SHOULDER_L, ELBOW_L, SHOULDER_R = (44, 61), (35, 77), (78, 63)
HAND = (13, 84)  # pivô da espada, no punho
STEP = 33
EVENTOS = {
    "entrance": ["flutua", "encaixe_pernas", "encaixe_bacia", "encaixe_tronco", "encaixe_bracos", "encaixe_cranio", "espada", "pega", "estalo", "estalo"],
    "idle": [],
    "attack": ["passo", "golpe"],
    "hit": [],
    "defeat": ["cai", "desmonta"],
}


def rot(p, c, a):
    """O ponto `p` girado `a` graus (horário na tela) em volta de `c`."""
    r = math.radians(a)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(r) - y * math.sin(r), c[1] + x * math.sin(r) + y * math.cos(r))


def at(piv, moved, ang):
    """Pose de uma peça cujo pivô `piv` foi parar em `moved`, girada `ang`."""
    return (moved[0] - piv[0], moved[1] - piv[1], ang)


def ik(s, f, elbow_low=True):
    """Ombro em `s`, punho em `f`: (ângulo do braço, ângulo do antebraço) em graus na tela, com os comprimentos do
    próprio desenho; o cotovelo fica do lado de baixo (ou de cima)."""
    l1 = math.dist(SHOULDER_L, ELBOW_L)
    l2 = math.dist(ELBOW_L, HAND)
    dx, dy = f[0] - s[0], f[1] - s[1]
    d = min(max(math.hypot(dx, dy), abs(l1 - l2) + 0.5), l1 + l2 - 0.5)
    phi = math.atan2(dy, dx)
    alpha = math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))
    cands = [phi + alpha, phi - alpha]
    e = [(s[0] + l1 * math.cos(a), s[1] + l1 * math.sin(a)) for a in cands]
    k = max(range(2), key=lambda i: e[i][1] if elbow_low else -e[i][1])
    th1 = cands[k]
    th2 = math.atan2(f[1] - e[k][1], f[0] - e[k][0])
    return math.degrees(th1), math.degrees(th2)


A1 = math.degrees(math.atan2(ELBOW_L[1] - SHOULDER_L[1], ELBOW_L[0] - SHOULDER_L[0]))
A2 = math.degrees(math.atan2(HAND[1] - ELBOW_L[1], HAND[0] - ELBOW_L[0]))


def body(bx=0.0, by=0.0, lean=0.0, slump=0.0, head=(0.0, 0.0), jaw=0.0, upper=0.0, fore=0.0, arm_r=0.0,
         leg_l=0.0, leg_r=0.0, torso_j=(0, 0), sword=None, fist=None, blade=None, elbow_low=True) -> dict:
    """O esqueleto montado: `lean` inclina o tronco na bacia (positivo = para o herói), `slump` abaixa o tronco,
    `head` desloca o crânio em relação ao pescoço (o crânio nunca gira), `jaw` abre a mandíbula, `upper`/`fore`
    giram o braço da espada no ombro e no cotovelo (a espada vai junto), `arm_r` gira o braço livre no ombro, as
    pernas giram na bacia. `fist` (x, y) põe o punho num ponto (o braço se dobra para alcançar) e `blade` dá o
    ângulo da lâmina (o pulso gira). `sword`: a espada solta (dx, dy, ângulo), em vez de na mão."""
    g = (bx, by)

    def on_torso(p):
        q = rot(p, T_PIV, lean)
        return (q[0] + bx + torso_j[0], q[1] + by + slump + torso_j[1])

    pose = {
        "perna_e": (bx, by, leg_l),
        "perna_d": (bx, by, leg_r),
        "bacia": (bx, by, 0),
        "tronco": (bx + torso_j[0], by + slump + torso_j[1], lean),
    }
    # pernas giram na própria anca (o pivô da peça), sem sair do lugar
    pose["perna_e"] = (g[0], g[1], leg_l)
    pose["perna_d"] = (g[0], g[1], leg_r)
    n = on_torso(NECK)
    pose["cranio"] = (n[0] - NECK[0] + head[0], n[1] - NECK[1] + head[1], 0)
    pose["mandibula"] = (pose["cranio"][0], pose["cranio"][1] + jaw, 0)
    s = on_torso(SHOULDER_L)
    if fist is not None:
        t1, t2 = ik(s, (fist[0] + bx, fist[1] + by), elbow_low)
        a_up, a_fore = t1 - A1, t2 - A2
    else:
        a_up = lean + upper
        a_fore = a_up + fore
    pose["ombro_e"] = at(SHOULDER_L, s, a_up)
    e = rot(ELBOW_L, SHOULDER_L, a_up)
    e = (e[0] + s[0] - SHOULDER_L[0], e[1] + s[1] - SHOULDER_L[1])
    pose["antebraco_e"] = at(ELBOW_L, e, a_fore)
    h = rot(HAND, ELBOW_L, a_fore)
    h = (h[0] + e[0] - ELBOW_L[0], h[1] + e[1] - ELBOW_L[1])
    pose["espada"] = at(HAND, h, a_fore if blade is None else blade) if sword is None else sword
    pose["braco_d"] = at(SHOULDER_R, on_torso(SHOULDER_R), lean + arm_r)
    return pose


class Builder:
    def __init__(self):
        self.c = make()
        self.lying = self._lying()

    def bbox(self, name, ang):
        if ang:
            img, ox, oy = self.c.rotated(name, ang)
        else:
            img, ox, oy = self.c.layer(name), 0, 0
        ys, xs = np.where(img[..., 3] > 0)
        return ox + xs.min(), oy + ys.min(), ox + xs.max(), oy + ys.max()

    def lie(self, name, ang, cx, bottom=GROUND):
        x0, y0, x1, y1 = self.bbox(name, ang)
        return ((cx - (x0 + x1) / 2), bottom - y1, ang)

    def _lying(self):
        """Os ossos espalhados e deitados no chão; o crânio de pé (sem girar); a espada fincada no chão."""
        L = {
            "perna_e": self.lie("perna_e", 84, 20),
            "perna_d": self.lie("perna_d", -78, 104),
            "bacia": self.lie("bacia", 14, 60),
            "tronco": self.lie("tronco", -92, 42, GROUND - 1),
            "ombro_e": self.lie("ombro_e", 70, 30),
            "antebraco_e": self.lie("antebraco_e", -20, 2),
            "braco_d": self.lie("braco_d", -64, 82),
            "cranio": self.lie("cranio", 0, 68),
            "mandibula": self.lie("mandibula", 0, 93),
        }
        sx, sy, sa = self.lie("espada", 166, -30)
        L["espada"] = (sx, sy + 30, sa)  # fincada: a ponta 30 pixels dentro da terra
        return L

    def render(self, pose: dict, jaw_open=False, sword_clip=False, extra_facial=False):
        p = dict(pose)
        if sword_clip:
            dx, dy, ang = p["espada"]
            p["espada"] = {"dx": dx, "dy": dy, "ang": ang, "clip": (-999, -999, 999, GROUND + 1)}
        return self.c.render(p)


def mix(a: dict, b: dict, u: float, names=None) -> dict:
    """Pose no meio do caminho entre `a` e `b` (u de 0 a 1; pode passar de 1 na curva com volta)."""
    out = dict(a)
    for n in names or b.keys():
        ax, ay, aa = a[n]
        bx, by, ba = b[n]
        out[n] = (lerp(ax, bx, u), lerp(ay, by, u), lerp(aa, ba, u))
    return out


def jaw_moved(pose: dict) -> bool:
    c, m = pose["cranio"], pose["mandibula"]
    return round(c[0]) != round(m[0]) or round(c[1]) != round(m[1])


def frame(b: Builder, pose: dict, ms: int, event=None, sword_clip=False, jump=False) -> Q:
    q = Q(b.render(pose, sword_clip=sword_clip), ms, event, jump=jump)
    if jaw_moved(pose):
        q.facial = [JAW_BOX]
    return q


def merge(qs: list[Q]) -> list[Q]:
    """Quadros iguais seguidos viram um só (somando o tempo); quadro com evento fica."""
    out: list[Q] = []
    for q in qs:
        if out and q.event is None and np.array_equal(out[-1].r.img, q.r.img):
            out[-1].ms += q.ms
            continue
        out.append(q)
    return out


REST = body()
EXPLODE = {"perna_e": (-7, 8), "perna_d": (7, 8), "bacia": (0, 3), "tronco": (0, -5), "ombro_e": (-12, -6),
           "antebraco_e": (-18, -2), "braco_d": (13, -4), "cranio": (0, -22), "mandibula": (2, -14)}
SPIN = {"perna_e": 0.3, "perna_d": 0.3, "bacia": 0.4, "tronco": 0.25, "ombro_e": 0.3, "antebraco_e": 0.4, "braco_d": 0.3, "cranio": 0.0, "mandibula": 0.0}
SLUMP = body(lean=5, slump=8, head=(2, 4), upper=16, fore=8, arm_r=-12, torso_j=(2, 0))


def floating(b: Builder, base: dict, t: float) -> dict:
    """Os ossos no ar em volta do lugar deles (vista explodida), girando devagar, com um balanço leve."""
    out = {}
    for k, (n, (ex, ey)) in enumerate(EXPLODE.items()):
        bx, by, ba = base[n]
        la = b.lying[n][2]
        bob = math.sin((t / 260 + k * 0.9) * 1.3) * 1.2
        out[n] = (bx + ex, by + ey + bob, ba + la * SPIN[n] * (0.75 + 0.25 * math.cos(t / 300)))
    out["espada"] = b.lying["espada"]
    return out


def entrance(b: Builder) -> list[Q]:
    L = dict(b.lying)
    out: list[Q] = []
    # 1. espalhados no chão
    out.append(frame(b, L, 220, sword_clip=True))
    # 2. tremem (1 pixel, depois 2)
    for i, t in enumerate(range(220, 520, 40)):
        amp = 1 if t < 380 else 2
        jit = {n: (L[n][0] + ((i + k) % 3 - 1) * amp * (k % 2), L[n][1] - ((i + k) % 2) * (amp if k % 3 == 0 else 0), L[n][2]) for k, n in enumerate(EXPLODE)}
        out.append(frame(b, {**L, **jit}, 40, sword_clip=True))
    # 3. flutuam: do chão até a vista explodida em volta da pose curvada, girando devagar
    order = ["perna_e", "perna_d", "bacia", "tronco", "ombro_e", "antebraco_e", "braco_d", "mandibula", "cranio"]
    t0, t1 = 520, 980
    for t in range(t0, t1, STEP):
        pose = dict(L)
        for k, n in enumerate(order):
            u = ease_in_out((t - t0 - k * 25) / (t1 - t0 - 200))
            f = floating(b, SLUMP, t)[n]
            pose[n] = tuple(lerp(L[n][i], f[i], u) for i in range(3))
        out.append(frame(b, pose, STEP, "flutua" if t == t0 else None, sword_clip=True, jump=True))
    # 4. encaixes, um de cada vez, cada um com um estalo (faísca no app): pernas, bacia, tronco, braços, crânio
    groups = [["perna_e", "perna_d"], ["bacia"], ["tronco"], ["ombro_e", "antebraco_e", "braco_d"], ["cranio", "mandibula"]]
    names = ["encaixe_pernas", "encaixe_bacia", "encaixe_tronco", "encaixe_bracos", "encaixe_cranio"]
    placed: set = set()
    t = t1
    for gi, grp in enumerate(groups):
        dur = 170 if gi < 4 else 230
        start = t
        while t < start + dur:
            u = (t - start + STEP) / dur
            fl = floating(b, SLUMP, t)
            pose = {**L, **fl}
            for n in placed:
                pose[n] = SLUMP[n]
            for n in grp:
                if n in ("cranio", "mandibula"):
                    # o crânio desce de cima, sem girar, e assenta (passa um pouco e volta)
                    e = back_out(u, 2.2)
                else:
                    e = back_out(u, 1.4)
                fx_, fy_, fa = fl[n]
                sx_, sy_, sa = SLUMP[n]
                pose[n] = (lerp(fx_, sx_, e), lerp(fy_, sy_, e), lerp(fa, sa, min(1.0, e)))
            hit = t + STEP >= start + dur
            out.append(frame(b, pose, STEP, names[gi] if hit else None, sword_clip=True, jump=gi == 4))
            t += STEP
        placed |= set(grp)
        out.append(frame(b, {**L, **{n: SLUMP[n] for n in placed}, **{n: floating(b, SLUMP, t)[n] for n in EXPLODE if n not in placed}}, 60, sword_clip=True))
    # 5. levanta-se: o corpo curvado endireita em poucos quadros, passando um pouco do ponto
    up = [(0.45, 50), (0.85, 50), (1.12, 60), (1.04, 60), (1.0, 80)]
    for u, ms in up:
        pose = mix(SLUMP, REST, u)
        pose["espada"] = L["espada"]
        out.append(frame(b, pose, ms, sword_clip=True))
    # 6. a espada salta do chão girando e cai na mão
    sx0, sy0, sa0 = L["espada"]
    hx, hy, ha = REST["espada"]
    t0, t1 = 0, 330
    for t in range(t0, t1, STEP):
        u = (t + STEP) / t1
        uu = ease_out(u)
        x = lerp(sx0, hx, uu)
        y = lerp(sy0, hy, uu) - 46 * 4 * u * (1 - u)
        a = lerp(sa0, 360 + ha, ease_in_out(u))
        pose = dict(REST)
        pose["espada"] = (x, y, a % 360)
        out.append(frame(b, pose, STEP, "espada" if t == t0 else None, sword_clip=u < 0.35, jump=True))
    # pega: o braço cede com o peso e volta
    out.append(frame(b, body(upper=5, fore=6, by=0), 50, "pega"))
    out.append(frame(b, body(upper=2, fore=2), 50))
    # 7. pose de combate e a mandíbula bate duas vezes
    for k in range(2):
        out.append(frame(b, body(jaw=2), 70))
        out.append(frame(b, body(jaw=0), 80, "estalo"))
    out.append(frame(b, REST, 120))
    return merge(out)


def idle(b: Builder) -> list[Q]:
    """A cabeça sobe e desce 1 pixel, a mandíbula abre e fecha, o braço livre balança, a espada oscila e os ossos
    estremecem de vez em quando. Começa na pose oficial."""
    seq = [
        (body(), 240),
        (body(head=(0, 1), jaw=0), 200),
        (body(head=(0, 1), jaw=1, arm_r=-2), 200),
        (body(jaw=1, arm_r=-3, upper=-1.5, fore=-1), 200),
        (body(arm_r=-2, upper=-2, fore=-1.5), 200),
        (body(head=(0, 1), arm_r=-1, upper=-1, fore=-1, torso_j=(1, 0)), 70),
        (body(head=(0, 1), arm_r=-1, upper=-1, fore=-1), 160),
        (body(head=(0, 1), arm_r=1, upper=0.5), 200),
        (body(arm_r=1.5, upper=1, fore=0.5), 200),
        (body(arm_r=0.5), 180),
    ]
    return [frame(b, p, ms) for p, ms in seq]


def attack(b: Builder) -> list[Q]:
    """Antecipação (a espada vai para trás e para cima, o corpo inclina para trás), um passo à frente, o golpe de
    cima para baixo em 3 quadros (o "golpe" no quadro da lâmina apontando para o herói) e a recuperação. O braço é
    posto pelo punho (o cotovelo dobra sozinho) e a lâmina gira no pulso."""
    legs = {"leg_l": 7, "leg_r": -11}
    keys = [  # (ms, pose, curva até ela)
        (0, body(), None),
        (170, body(lean=-5, fist=(20, 60), blade=-55, arm_r=6, head=(-1, 0)), ease_out),
        (260, body(bx=5, lean=-3, fist=(24, 56), blade=-60, arm_r=4, head=(-1, 0), **legs), ease_in_out),
        (295, body(bx=7, lean=3, fist=(36, 44), blade=-8, arm_r=-2, **legs), linear),
        (330, body(bx=8, lean=8, fist=(56, 54), blade=55, arm_r=-6, head=(1, 0), **legs), linear),
        (365, body(bx=8, lean=10, fist=(68, 76), blade=104, arm_r=-9, head=(1, 1), **legs), linear),
        (450, body(bx=8, lean=10, fist=(64, 86), blade=122, arm_r=-10, head=(1, 1), **legs), ease_out),
        (490, body(bx=6, lean=6, fist=(42, 92), blade=70, arm_r=-6, head=(1, 0), leg_l=5, leg_r=-8), linear),
        (530, body(bx=3, lean=2, fist=(22, 90), blade=22, arm_r=-2, leg_l=2, leg_r=-4), linear),
        (760, body(), ease_in_out),
    ]
    events = {170: "passo", 330: "golpe"}
    out = []
    for (ta, pa, _), (tb, pb, curve) in zip(keys, keys[1:]):
        fast = tb - ta <= 40
        t = ta
        while t < tb:
            ms = (tb - ta) if fast else min(STEP, tb - t)
            u = (t - ta + ms) / (tb - ta)
            out.append(frame(b, pb if fast else mix(pa, pb, curve(u)), ms, events.get(t), jump=True))
            t += ms
    return merge(out)


def hit(b: Builder) -> list[Q]:
    """Clarão (do app), o crânio salta 2 pixels, as costelas chacoalham e ele recua."""
    seq = [
        (body(bx=-3, head=(-1, -3), torso_j=(1, 0), jaw=2, arm_r=5, upper=-4), 60),
        (body(bx=-4, head=(0, -1), torso_j=(-1, 0), jaw=1, arm_r=3, upper=-3), 60),
        (body(bx=-2, head=(0, 0), torso_j=(1, 0), arm_r=2), 60),
        (body(bx=-1, arm_r=1), 60),
        (body(), 60),
    ]
    return [frame(b, p, ms, jump=True) for p, ms in seq]


def defeat(b: Builder) -> list[Q]:
    """Desmonta: o crânio cai primeiro; os ossos se soltam e caem quicando até virar uma pilha; no fim do clipe o
    app desfaz a pilha em blocos dos próprios pixels."""
    L = b.lying
    out: list[Q] = []
    # o crânio cai (quica uma vez) com a mandíbula
    sk0 = REST["cranio"]
    skL = L["cranio"]
    fall = [(0.0, 40), (0.18, 33), (0.45, 33), (0.8, 33), (1.0, 33), (0.9, 40), (1.0, 50)]
    for k, (u, ms) in enumerate(fall):
        pose = dict(REST)
        x = lerp(sk0[0], skL[0], min(u, 1))
        y = lerp(sk0[1], skL[1], u)
        pose["cranio"] = (x, y, 0)
        pose["mandibula"] = (x + lerp(0, L["mandibula"][0] - skL[0], u), lerp(REST["mandibula"][1], L["mandibula"][1], u), 0)
        out.append(frame(b, pose, ms, "cai" if k == 0 else None, jump=True))
    # o resto se solta e cai, uma peça logo depois da outra, quicando
    rest = ["braco_d", "ombro_e", "antebraco_e", "espada", "tronco", "bacia", "perna_e", "perna_d"]
    Lr = dict(L)
    sx, sy, sa = b.lie("espada", 96, 8)
    Lr["espada"] = (sx, sy, sa)
    t, dur = 0, 620
    while t < dur:
        pose = dict(REST)
        pose["cranio"], pose["mandibula"] = skL, L["mandibula"]
        for k, n in enumerate(rest):
            u = (t - k * 40) / 300
            u = max(0.0, min(1.0, u))
            e = ease_in(u) if u < 1 else 1
            bounce = 4 * math.sin(math.pi * min(1, max(0, (t - k * 40 - 300) / 120))) if u >= 1 else 0
            a0, b0 = REST[n], Lr[n]
            pose[n] = (lerp(a0[0], b0[0], e), lerp(a0[1], b0[1], e) - bounce, lerp(a0[2], b0[2], ease_out(u)))
        out.append(frame(b, pose, STEP, "desmonta" if t == 0 else None, jump=True))
        t += STEP
    pile = dict(Lr)
    pile["cranio"], pile["mandibula"] = skL, L["mandibula"]
    out.append(frame(b, pile, 200))
    return merge(out)


def exit_(ent: list[Q]) -> list[Q]:
    """Saída da cobrança, só com quadros que já existem: a entrada de trás para a frente (desmonta e os ossos voltam
    para o chão; a espada volta para a terra)."""
    out = [Q(q.r, max(33, min(q.ms, 60)), facial=q.facial, jump=True) for q in reversed(ent)]
    return merge(out)


def build():
    b = Builder()
    ent = entrance(b)
    clips = {"entrance": ent, "idle": idle(b), "attack": attack(b), "hit": hit(b), "defeat": defeat(b), "exit": exit_(ent)}
    return b.c, clips
