"""Lobo (Treino): investida (plano da fase 2, seção 3.2).

Só peças do oficial public/game/monstros/lobo.png (123 × 110), visto de três quartos, agachado, olhando para a
direita (no app, espelhado, olha para o herói):
- "cabeca" (orelhas, olhos, focinho e dentes de cima) — nunca gira, só se desloca; "mandibula" (dentes de baixo e
  o queixo) — rosna e morde, a única mudança no rosto, declarada quadro a quadro;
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
P_JAW = [(86, 66), (122, 66), (122, 82), (86, 82)]
P_TAIL = [(-1, 48), (12, 48), (13, 74), (-1, 74)]
P_HIND_NEAR = [(0, 60), (33, 57), (37, 86), (30, 111), (-1, 111)]
P_HIND_FAR = [(35, 82), (50, 82), (53, 106), (35, 106)]
P_FRONT_NEAR = [(47, 62), (77, 60), (87, 94), (87, 111), (52, 111), (46, 96)]
P_FRONT_FAR = [(84, 80), (100, 78), (112, 90), (124, 96), (124, 111), (90, 111), (84, 96)]


def make() -> Character:
    body_fill = dict(fill_from=[(10, 20), (80, 20), (80, 60), (10, 60)])
    pieces = [
        Piece("mandibula", P_JAW, pivot=(90, 70), z=7),
        Piece("cabeca", P_HEAD, pivot=(96, 50), z=6, face=True),
        Piece("cauda", P_TAIL, pivot=(11, 60), z=0),
        Piece("tras_longe", P_HIND_FAR, pivot=(43, 84), z=1),
        Piece("frente_longe", P_FRONT_FAR, pivot=(93, 82), z=2),
        Piece("tras_perto", P_HIND_NEAR, pivot=(18, 64), z=4, fill=[(0, 56), (36, 56), (36, 80), (0, 80)], **body_fill),
        Piece("frente_perto", P_FRONT_NEAR, pivot=(62, 66), z=5, fill=[(46, 58), (79, 58), (80, 80), (46, 80)], **body_fill),
    ]
    corpo = Piece("corpo", [], pivot=(50, 60), z=3)
    return Character(KEY, PAD, pieces, corpo, FACE)


# ---------- galope (ponto de controle da fase 2) ----------

import math  # noqa: E402

from gerar import Q  # noqa: E402

LEGS = {  # pata: (defasagem no ciclo, amplitude em graus)
    "tras_perto": (0.00, 26),
    "tras_longe": (0.12, 22),
    "frente_perto": (0.50, 28),
    "frente_longe": (0.62, 24),
}


def gallop_pose(p: float, amp: float = 1.0) -> dict:
    """Pose do galope na fase `p` (0 a 1). Ângulo negativo = pata para a frente (para a direita, para onde ele
    corre). Cada pata gira no pivô escondido no corpo; enquanto vai para a frente (no ar) ela sobe um pouco. O corpo
    sobe na suspensão (patas esticadas), desce no pouso e avança e recua um pouco; a cabeça vem meio passo atrás; a
    cauda vai esticada."""
    pose = {}
    ext = math.sin(2 * math.pi * p)  # +1 esticado (suspensão), -1 recolhido
    body_dy = -3.0 * amp * ext + 1.5 * amp
    body_dx = 1.5 * amp * math.sin(2 * math.pi * (p + 0.1))
    for name, (off, a) in LEGS.items():
        ph = 2 * math.pi * (p + off)
        ang = a * amp * math.sin(ph)
        swing = -math.cos(ph)  # > 0 quando a pata está indo para a frente (ângulo diminuindo)
        lift = -4.0 * amp * max(0.0, swing)
        pose[name] = (body_dx, body_dy + lift, ang)
    head_dy = -2.0 * amp * math.sin(2 * math.pi * (p - 0.12)) + 2.0 * amp
    head_dx = body_dx + 1.0 * amp * math.sin(2 * math.pi * (p - 0.05))
    pose["corpo"] = (body_dx, body_dy, 0)
    pose["cabeca"] = (head_dx, head_dy, 0)
    pose["mandibula"] = (head_dx, head_dy, 0)
    pose["cauda"] = (body_dx + 1, body_dy - 1, -30 * amp + 8 * amp * math.sin(2 * math.pi * (p + 0.3)))
    return pose


GROUND = 109


def on_ground(c: Character, pose: dict) -> dict:
    """Nenhuma pata passa do chão: a que desceria além dele é empurrada para cima (encolhe sob o corpo)."""
    out = dict(pose)
    for name in LEGS:
        dx, dy, ang = pose[name]
        img, ox, oy = c.rotated(name, ang) if ang else (c.layer(name), 0, 0)
        bottom = oy + int(np.where(img[..., 3].any(axis=1))[0].max()) + round(dy)
        if bottom > GROUND:
            out[name] = (dx, dy - (bottom - GROUND), ang)
    return out


def gallop(c: Character, n: int = 6, ms: int = 60) -> list[Q]:
    return [Q(c.render(on_ground(c, gallop_pose(i / n))), ms, "passo" if i in (0, n // 2) else None) for i in range(n)]
