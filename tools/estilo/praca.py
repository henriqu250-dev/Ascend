"""Praça do teste de estilo (Etapa 2, 16/12/2026): mundo em pé de 400 × 600 pixels de arte (o celular de 1080 vê o
miolo de 270 de largura, com 4 pixels do aparelho por pixel). Desenho original em pixel art, na paleta oficial,
guiado pela referência aprovada (pôr do sol, montanhas, árvore, lampião, praça) e com a casa do herói ao fundo.

Executar: python3 tools/estilo/praca.py <pasta de saída>
"""
from __future__ import annotations

import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pixel as P  # noqa: E402

W, H = 400, 600
HORIZON = 392          # linha do fundo da praça (pé da casa)
SUN = (212.0, 286.0)   # sol atrás das montanhas, um pouco à esquerda do centro
LIGHTS: list[tuple[float, float, float, float]] = []  # (x, y, raio, força) das luzes quentes no chão


def ridge(seed: int, base: float, amp: float, cell: float, x: np.ndarray) -> np.ndarray:
    n = P.value_noise(1, len(x) + 4, cell, seed)[0, : len(x)]
    n2 = P.value_noise(1, len(x) + 4, cell / 3, seed + 7)[0, : len(x)]
    return base - amp * (0.75 * n + 0.25 * n2)


def warm(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Quanto as luzes quentes (lampião, fogueira, janelas) iluminam cada ponto do chão."""
    out = np.zeros_like(x, dtype=float)
    for lx, ly, r, k in LIGHTS:
        d = np.hypot((x - lx) / 1.0, (y - ly) / 0.6)
        out += k * np.clip(1 - d / r, 0, 1) ** 1.6
    return out


def sky(c: P.Canvas) -> None:
    yy, xx = c.yy.astype(float), c.xx.astype(float)
    t = np.clip(yy / 330.0, 0, 1)
    level = 0.6 + 5.6 * t ** 1.5
    d = np.hypot(xx - SUN[0], (yy - SUN[1]) * 1.4)
    level += 2.2 * np.exp(-d / 70.0) + 0.9 * np.exp(-d / 160.0)
    c.shade(c.rect(0, 0, W, 360), "ceu", level, dither=0.45)
    # sol: disco com anéis em degraus
    sx, sy = SUN
    for r, col in ((30, "gold3"), (25, "gold4"), (18, "white")):
        c.fill(c.ellipse(sx, sy, r, r), col)


def clouds(c: P.Canvas) -> None:
    rng = np.random.default_rng(5)
    specs = [  # (centro x, y, largura, altura, intensidade)
        (60, 96, 120, 16, 0.4), (300, 70, 150, 18, 0.3), (180, 150, 160, 14, 0.8),
        (350, 170, 120, 12, 0.9), (40, 205, 110, 10, 1.4), (250, 222, 120, 10, 1.8), (120, 250, 90, 7, 2.2),
    ]
    for cx, cy, w, h, k in specs:
        m = np.zeros((H, W), bool)
        n = int(w / 14)
        for i in range(n):
            ex = cx - w / 2 + (i + 0.5) * w / n + rng.normal(0, 4)
            ey = cy + rng.normal(0, h * 0.18)
            rx = w / n * rng.uniform(0.9, 1.6)
            ry = h * rng.uniform(0.45, 1.0) * (1 - abs(i - n / 2) / n * 0.6)
            m |= c.ellipse(ex, ey, rx, ry)
        # base reta embaixo (nuvem de pôr do sol), luz por baixo e do lado do sol
        m &= c.yy < cy + h * 0.55
        rel = (c.yy - (cy - h)) / (2 * h)
        toward = np.exp(-np.abs(c.xx - SUN[0]) / 180.0)
        level = 1.0 + 2.6 * np.clip(rel, 0, 1) ** 1.4 + k * (1.2 + 1.4 * toward)
        c.shade(m, "nuvem", level, dither=0.4)


def facets(c: P.Canvas, top: np.ndarray, seed: int) -> np.ndarray:
    """Faces da montanha: o lado virado para o sol fica mais claro; vincos descem dos picos."""
    slope = np.gradient(np.convolve(top, np.ones(7) / 7, mode="same"))
    dx = SUN[0] - np.arange(W)
    toward_sign = dx / (np.abs(dx) + 12.0)
    lit_col = np.tanh(-slope * toward_sign * 1.6)  # +1 = face voltada para o sol
    depth = np.clip((c.yy - top[None, :]) / 70.0, 0, 1)
    return lit_col[None, :] * (1 - depth) * 0.9


def mountains(c: P.Canvas) -> None:
    xs = np.arange(W)
    far = ridge(11, 300, 60, 90, xs)
    # dois picos que emolduram o sol, com o vale bem atrás dele
    far -= 58 * np.exp(-((xs - 292) / 44.0) ** 2) + 40 * np.exp(-((xs - 128) / 34.0) ** 2)
    far += 22 * np.exp(-((xs - SUN[0]) / 26.0) ** 2)
    yy = c.yy
    mfar = (yy >= far[None, :]) & (yy < 360)
    toward = np.exp(-np.abs(c.xx - SUN[0]) / 120.0)
    depth = np.clip((yy - far[None, :]) / 60.0, 0, 1)
    level = 1.5 + 1.1 * depth + 1.2 * toward * (1 - depth) + facets(c, far, 31)
    rim = (yy - far[None, :] < 1.5 + 1.5 * toward) & mfar
    c.shade(mfar, "serra_longe", level)
    c.shade(rim, "serra_longe", 3.8 + 1.4 * toward)
    near = ridge(23, 336, 44, 60, xs)
    near -= 18 * np.exp(-((xs - 40) / 50.0) ** 2) + 14 * np.exp(-((xs - 360) / 40.0) ** 2)
    mnear = (yy >= near[None, :]) & (yy < 380)
    depth = np.clip((yy - near[None, :]) / 40.0, 0, 1)
    level = 2.2 + 1.0 * depth + 1.2 * toward * (1 - depth) + facets(c, near, 57)
    c.shade(mnear, "serra_perto", level)
    rim = (yy - near[None, :] < 1.5 + toward) & mnear
    c.shade(rim, "serra_perto", 4.6 + 1.4 * toward)


def castle(c: P.Canvas) -> None:
    """Castelo distante na serra da direita (silhueta com janelas acesas), da referência aprovada."""
    x0, base = 276, 304
    parts = [(0, 18, 26), (6, 10, 40), (14, 8, 48), (22, 10, 36), (30, 14, 24)]
    m = np.zeros((H, W), bool)
    for dx, w, h in parts:
        m |= c.rect(x0 + dx, base - h, x0 + dx + w, base)
        # telhado pontudo
        m |= c.poly([(x0 + dx - 1, base - h), (x0 + dx + w / 2, base - h - w * 0.9), (x0 + dx + w + 1, base - h)])
    c.shade(m, "serra_perto", 1.6 + 0.4 * (c.yy > base - 20))
    c.outline(m, "dusk1", where=c.yy < base - 18)
    for wx, wy in ((x0 + 9, base - 30), (x0 + 18, base - 38), (x0 + 26, base - 26), (x0 + 34, base - 16)):
        c.fill(c.rect(wx, wy, wx + 1, wy + 2), "gold3")


def forest(c: P.Canvas) -> None:
    rng = np.random.default_rng(9)
    c.shade(c.rect(0, 360, W, HORIZON + 4), "mata", 0.6 + 0.3 * P.fbm(H, W, 6, 2))
    toward = np.exp(-np.abs(c.xx - SUN[0]) / 130.0)
    for row, (base, hmin, hmax, lv) in enumerate(((352, 26, 46, 1.6), (372, 30, 56, 1.0), (392, 26, 40, 0.6))):
        x = -10
        while x < W + 10:
            h = rng.uniform(hmin, hmax)
            w = h * rng.uniform(0.42, 0.55)
            m = np.zeros((H, W), bool)
            tiers = 4
            for k in range(tiers):  # camadas de galhos do pinheiro
                top = base - h + k * h / tiers * 0.85
                bot = top + h / tiers * 1.5
                half = w / 2 * (0.45 + 0.55 * (k + 1) / tiers)
                m |= c.poly([(x, top), (x + half, bot), (x - half, bot)])
            m |= c.rect(x - 1, base - 6, x + 2, base + 4)
            side = np.clip((c.xx - x) / max(1, w / 2), -1, 1) * np.sign(SUN[0] - x)  # lado virado para o sol
            level = lv + 0.9 * np.clip(side, 0, 1) * toward + 0.5 * (c.yy - (base - h)) / h
            c.shade(m, "mata", level)
            c.outline(m, "dusk1", where=(np.clip(side, 0, 1) > 0.5) & (toward > 0.35) & (c.yy < base - 4))
            x += w * rng.uniform(0.55, 0.85)


# ---------- casa ----------

HOUSE = {"x0": 107, "x1": 225, "ground": HORIZON, "wall_top": 300, "peak": (166, 212), "eave": 9}


def stones_wall(c: P.Canvas, m: np.ndarray, x0: int, y0: int, x1: int, y1: int, seed: int, base: float, rows: int) -> None:
    """Parede de pedras irregulares (fundação, chaminé): fiadas com juntas escuras e cada pedra com sua luz."""
    rng = np.random.default_rng(seed)
    rh = (y1 - y0) / rows
    level = np.full((H, W), base - 1.6)
    stones = np.zeros((H, W), bool)
    for r in range(rows):
        ya, yb = y0 + r * rh, y0 + (r + 1) * rh
        x = x0 - rng.uniform(0, 8)
        while x < x1:
            w = rng.uniform(rh * 1.1, rh * 2.2)
            st = c.ellipse((x + x + w) / 2, (ya + yb) / 2, w / 2 - 0.6, rh / 2 - 0.4)
            st |= c.rect(x + 1.5, ya + 1, x + w - 1.5, yb - 1)
            st &= m
            stones |= st
            tone = rng.uniform(-0.5, 0.6)
            rel = (c.yy - ya) / max(1, rh)
            level = np.where(st, base + tone + 0.9 * (rel < 0.3) - 0.7 * (rel > 0.75), level)
            x += w
    c.shade(m, "pedra", level)


def house(c: P.Canvas) -> None:
    hx0, hx1, g, top = HOUSE["x0"], HOUSE["x1"], HOUSE["ground"], HOUSE["wall_top"]
    px, py = HOUSE["peak"]
    e = HOUSE["eave"]
    tex = P.fbm(H, W, 6, 77)
    # anexo à direita (telhado baixo), atrás da casa
    shed = c.rect(hx1 - 2, 338, hx1 + 34, g)
    c.shade(shed, "madeira", 2.4 + 0.8 * tex + 0.6 * ((c.xx - hx1) % 7 == 0) * -1)
    shed_roof = c.poly([(hx1 - 4, 334), (hx1 + 38, 344), (hx1 + 38, 350), (hx1 - 4, 340)])
    c.shade(shed_roof, "telhado", 2.6 + 0.6 * tex)
    c.outline(shed_roof, "dusk2", where=c.yy < 340)
    # paredes: enxaimel (reboco entre vigas de madeira)
    wall = c.rect(hx0, top, hx1, g - 20)
    plaster = 2.6 + 1.0 * tex + 0.4 * (c.yy - top) / 70.0 + 2.2 * np.exp(-np.hypot(c.xx - 191, c.yy - 329) / 26.0) + 1.6 * np.exp(-np.hypot(c.xx - 156, c.yy - 340) / 16.0)
    c.shade(wall, "reboco", plaster)
    beams = c.rect(hx0, top, hx0 + 4, g - 20) | c.rect(hx1 - 4, top, hx1, g - 20) | c.rect(163, top, 167, g - 20)
    beams |= c.rect(hx0, top, hx1, top + 4) | c.rect(hx0, 334, hx1, 337)
    for (a, b) in (((hx0 + 4, 337), (163, 368)), ((167, 368), (hx1 - 4, 337))):
        beams |= c.poly([(a[0], a[1]), (a[0] + 4, a[1]), (b[0], b[1]), (b[0] - 4, b[1])])
    c.shade(beams & wall, "madeira", 2.0 + 0.6 * tex + 0.8 * (c.xx % 9 == 0) * -0.5)
    # fundação de pedra
    found = c.rect(hx0 - 3, g - 20, hx1 + 3, g)
    stones_wall(c, found, hx0 - 3, g - 20, hx1 + 3, g, 4, 4.0, 3)
    # porta em arco com tábuas, dobradiças e maçaneta
    dx0, dx1, dy0 = 126, 150, 330
    door = c.rect(dx0, dy0 + 6, dx1, g - 1) | c.ellipse((dx0 + dx1) / 2, dy0 + 7, (dx1 - dx0) / 2, 8)
    frame = c.rect(dx0 - 3, dy0 + 6, dx1 + 3, g - 1) | c.ellipse((dx0 + dx1) / 2, dy0 + 7, (dx1 - dx0) / 2 + 3, 11)
    stones_wall(c, frame & ~door, dx0 - 4, dy0 - 4, dx1 + 4, g, 12, 4.6, 6)
    planks = 2.4 + 0.5 * tex - 1.4 * (((c.xx - dx0) % 6) == 0) + 0.6 * (((c.xx - dx0) % 6) == 1)
    c.shade(door, "madeira", planks)
    c.fill(door & (c.rect(dx0, 345, dx1, 347) | c.rect(dx0, 362, dx1, 364)), "ink")
    c.fill(c.rect(dx1 - 6, 355, dx1 - 4, 358), "gold3")
    c.fill(c.rect(dx1 - 5, 354, dx1 - 4, 355), "gold4")
    c.outline(door, "ink")
    # degrau
    step = c.rect(dx0 - 6, g - 2, dx1 + 6, g + 3)
    c.shade(step, "pedra", 5.0 - 1.4 * (c.yy > g))
    # janela com luz de dentro, venezianas e floreira
    wx0, wx1, wy0, wy1 = 176, 206, 314, 344
    win = c.rect(wx0, wy0, wx1, wy1)
    glow = np.hypot(c.xx - (wx0 + wx1) / 2, c.yy - (wy0 + wy1) / 2 - 4)
    c.shade(win, "vidro", 5.2 - glow / 9.0)
    mull = c.rect(wx0, wy0 + 12, wx1, wy0 + 14) | c.rect(190, wy0, 192, wy1)
    c.fill(win & mull, "wood0")
    c.outline(c.rect(wx0 - 1, wy0 - 1, wx1 + 1, wy1 + 1), "wood0")
    sill = c.rect(wx0 - 4, wy1, wx1 + 4, wy1 + 3)
    c.shade(sill, "madeira", 4.4 - 1.5 * (c.yy > wy1 + 1))
    for sx0 in (wx0 - 11, wx1 + 1):  # venezianas abertas
        sh = c.rect(sx0, wy0 - 1, sx0 + 10, wy1 + 1)
        c.shade(sh, "madeira", 2.2 + 0.8 * (((c.yy - wy0) % 4) == 0) * -1 + 0.4 * tex)
        c.outline(sh, "ink")
    box = c.rect(wx0 - 2, wy1 + 3, wx1 + 2, wy1 + 9)
    c.shade(box, "madeira", 2.6 - 0.8 * (c.yy > wy1 + 6))
    rng = np.random.default_rng(3)
    for i in range(14):  # flores e folhas na floreira
        fx = wx0 + rng.uniform(-1, 32)
        fy = wy1 + rng.uniform(-1, 4)
        c.fill(c.ellipse(fx, fy, 2.2, 1.8), "leaf2" if i % 3 else "leaf3")
    for i in range(9):
        fx = wx0 + 1 + i * 3.4 + rng.uniform(-1, 1)
        fy = wy1 + rng.uniform(-3, 1)
        col = ("red3", "dusk2", "gold3")[i % 3]
        c.fill(c.rect(round(fx), round(fy), round(fx) + 2, round(fy) + 2), col)
        c.fill(c.rect(round(fx), round(fy), round(fx) + 1, round(fy) + 1), "gold4" if col != "gold3" else "white")
    # telhado de duas águas com fiadas de telhas
    roof = c.poly([(px, py), (hx1 + e, top + 2), (hx1 + e, top + 7), (px, py + 6), (hx0 - e, top + 7), (hx0 - e, top + 2)])
    roof_area = c.poly([(px, py), (hx1 + e, top + 4), (hx0 - e, top + 4)])
    gable = c.poly([(px, py + 8), (hx1 - 4, top), (hx0 + 4, top)])
    c.shade(gable, "reboco", 2.0 + 1.0 * tex + 0.6 * (c.yy - py) / 90.0)
    c.shade(c.rect(px - 2, py + 8, px + 2, top) & gable, "madeira", 2.0 + 0.5 * tex)
    # janelinha redonda acesa no sótão
    c.fill(c.ellipse(px, 266, 8, 8), "wood0")
    c.shade(c.ellipse(px, 266, 6, 6), "vidro", 5.0 - np.hypot(c.xx - px, c.yy - 266) / 4)
    c.fill(c.ellipse(px, 266, 6, 6) & (c.rect(px - 1, 258, px + 1, 274) | c.rect(px - 7, 265, px + 7, 267)), "wood0")
    # duas águas do telhado (faixas inclinadas): cada fiada de telhas com a borda de baixo escura
    for side in (-1, 1):
        x_end = hx0 - e if side < 0 else hx1 + e
        half = c.poly([(px, py), (x_end, top + 4), (x_end, top + 10), (px, py + 7)]) if False else None
        u = np.abs(c.xx - px) / abs(x_end - px)  # 0 no cume, 1 na beirada
        slope_y = py + u * (top + 4 - py)
        local = c.yy - slope_y  # distância abaixo da linha do telhado
        band = c.poly([(px, py - 1), (x_end, top + 1), (x_end, top + 10), (px, py + 9)]) & ((c.xx - px) * side >= 0)
        row = np.floor((c.xx - px) * side / 6.0)
        shingle = ((c.yy - slope_y + (row % 2) * 1.5) % 4 < 1)
        lv = 3.0 + 0.6 * P.fbm(H, W, 4, 90 + side) - 1.2 * shingle - 0.9 * (local > 6)
        # o pôr do sol acende a beirada de cima do lado direito do telhado
        lv += 1.8 * (local < 1.5) * (side > 0) + 0.9 * (local < 1.5) * (side < 0)
        c.shade(band, "telhado", lv)
    c.outline(roof, "ink", where=c.yy > top - 2)
    # chaminé de pedra
    ch = c.rect(196, 222, 210, 262) & ~c.poly([(px, py - 2), (hx1 + e, top + 2), (hx1 + e, H), (px, H)]) | c.rect(196, 222, 210, 240)
    stones_wall(c, ch, 196, 222, 210, 262, 21, 3.6, 7)
    c.shade(c.rect(194, 218, 212, 223), "pedra", 5.2)
    c.outline(c.rect(196, 218, 210, 241), "ink")
    # lampião pendurado ao lado da porta
    lamp(c, 156, 330, small=True)
    LIGHTS.append((138, HORIZON + 4, 46, 1.4))
    LIGHTS.append((191, HORIZON + 4, 40, 1.0))


def lamp(c: P.Canvas, x: float, y: float, small: bool = False) -> None:
    """Lampião de ferro com vidro aceso (x, y = topo do gancho)."""
    w = 8 if small else 12
    h = 12 if small else 18
    c.fill(c.rect(x - 1, y, x + 1, y + 3), "ink")
    body = c.rect(x - w / 2, y + 3, x + w / 2, y + 3 + h)
    glass = c.rect(x - w / 2 + 2, y + 5, x + w / 2 - 2, y + 1 + h)
    c.fill(body, "ink")
    c.shade(glass, "fogo", 6.4 - np.hypot(c.xx - x, c.yy - (y + 3 + h / 2)) / (2.2 if small else 3.0))
    cap = c.poly([(x - w / 2 - 1, y + 4), (x, y + 1), (x + w / 2 + 1, y + 4)])
    c.fill(cap, "stone1")
    c.fill(c.rect(x - w / 2 - 1, y + 3 + h, x + w / 2 + 1, y + 5 + h), "stone1")


# ---------- árvore ----------

def clump(c: P.Canvas, cx: float, cy: float, r: float, base: float, rim_side: float) -> np.ndarray:
    """Um tufo de folhas: bola com 4 tons em faixas limpas (luz do lado do sol, sombra embaixo), borda recortada."""
    edge = P.value_noise(H, W, max(2.0, r / 2.5), int(cx * 13 + cy * 7))
    d = np.hypot((c.xx + 0.5 - cx) / r, (c.yy + 0.5 - cy) / (r * 0.86))
    m = d <= 0.92 + 0.22 * (edge - 0.5) * 2
    u = (c.xx - cx) / r
    v = (c.yy - cy) / r
    # luz de trás e de cima, do lado do sol: bandas, não ruído
    lv = base + 1.2 * (u * rim_side) - 1.5 * v - 0.6 * d
    c.shade(m, "folha", lv, dither=0.2)
    # borda acesa (contraluz) num arco do lado do sol
    lit = m & ~np.roll(m, -1 if rim_side > 0 else 1, axis=1) & (v < 0.3)
    lit |= m & ~np.roll(m, 1, axis=0) & (u * rim_side > -0.1)
    c.shade(lit, "folha", 7.8 + 0.6 * u * rim_side, dither=0.2)
    c.outline(m, "purp0", where=(v > 0.25))
    return m


def tree(c: P.Canvas) -> None:
    rng = np.random.default_rng(14)
    # tronco que sobe torto para a direita e abre em dois galhos
    trunk = c.poly([(48, 402), (90, 402), (84, 372), (80, 330), (86, 280), (100, 236), (118, 206), (108, 200), (88, 228), (70, 262), (60, 300), (56, 350)])
    trunk |= c.poly([(84, 286), (118, 240), (144, 212), (152, 216), (126, 250), (92, 296)])
    trunk |= c.poly([(40, 402), (98, 402), (90, 392), (52, 392)])  # raízes
    # casca: faixas verticais escuras e finas, borda direita acesa
    bark = P.value_noise(H, W, 3.2, 8)
    left_edge = np.full(W, 1e9)
    for x in range(W):
        ys = np.where(trunk[:, x])[0]
    xs_by_row = [np.where(trunk[y])[0] for y in range(H)]
    rel = np.zeros((H, W))
    for y, xs in enumerate(xs_by_row):
        if len(xs):
            rel[y, xs] = (xs - xs.min()) / max(1, xs.max() - xs.min())
    lv = 2.2 + 2.4 * rel ** 1.5 - 1.2 * ((bark > 0.62) & (rel < 0.85))
    c.shade(trunk, "tronco", lv, dither=0.15)
    c.outline(trunk, "ink", where=rel < 0.5)
    c.outline(trunk, "dirt3", where=(rel > 0.5) & (c.yy < 330))
    # copa: dezenas de tufos, os de trás mais escuros, os da frente e da borda virada para o sol mais claros
    clusters = [(30, 120, 56, 40), (82, 96, 60, 42), (140, 120, 50, 34), (40, 176, 54, 32), (104, 168, 58, 34),
                (160, 188, 44, 26), (64, 56, 58, 40), (130, 60, 46, 34), (12, 70, 40, 46), (186, 160, 28, 20), (178, 214, 22, 14),
                (120, 214, 34, 18), (70, 214, 40, 20)]
    canopy = np.zeros((H, W), bool)
    # massa escura contínua atrás dos tufos (a copa é um volume só, não bolinhas soltas)
    mass = np.zeros((H, W), bool)
    for (cx, cy, rx, ry) in clusters:
        edge = P.value_noise(H, W, 5, int(cx * 7 + cy))
        mass |= ((c.xx - cx) / rx) ** 2 + ((c.yy - cy) / ry) ** 2 <= 0.62 + 0.4 * edge
    c.shade(mass, "folha", 1.6 + 0.8 * P.value_noise(H, W, 4, 3), dither=0.2)
    canopy |= mass
    for layer, base in ((0, 2.4), (1, 3.4), (2, 4.2)):
        for (cx, cy, rx, ry) in clusters:
            n = int(rx * ry / 170) + 3
            for _ in range(n):
                ang = rng.uniform(0, math.tau)
                rr = rng.uniform(0, 0.75)
                x = cx + math.cos(ang) * rx * rr
                y = cy + math.sin(ang) * ry * rr - layer * 4
                r = rng.uniform(7, 12) - layer * 1.5
                canopy |= clump(c, x, y, r, base + (x - 60) / 160.0, 1.0 if x > 50 else 0.6)
    np.save("/tmp/estilo_copa_mask.npy", canopy)


# ---------- lampião do poste, fogueira ----------

def lamp_post(c: P.Canvas) -> None:
    x = 272
    post = c.rect(x - 3, 306, x + 3, HORIZON + 2)
    tex = P.fbm(H, W, 3, 62)
    c.shade(post, "madeira", 2.6 + 1.4 * ((c.xx - (x - 3)) / 6.0) + 0.5 * tex)
    arm = c.rect(244, 312, x + 3, 317) | c.poly([(x - 3, 317), (x - 3, 330), (x - 16, 317)])
    c.shade(arm, "madeira", 3.2 - 1.0 * (c.yy > 314) + 0.5 * tex)
    c.outline(post | arm, "ink")
    base = c.ellipse(x, HORIZON + 2, 9, 4) | c.rect(x - 7, HORIZON - 4, x + 7, HORIZON + 2)
    stones_wall(c, base, x - 8, HORIZON - 5, x + 8, HORIZON + 5, 44, 4.2, 2)
    lamp(c, 250, 317)
    LIGHTS.append((250, HORIZON + 8, 70, 2.0))


def campfire_base(c: P.Canvas, x: float, y: float) -> None:
    """Roda de pedras e lenha (o fogo é animado em quadros à parte)."""
    rng = np.random.default_rng(8)
    for i in range(11):
        a = i / 11 * math.tau
        sx, sy = x + 15 * math.cos(a), y + 5.5 * math.sin(a)
        st = c.ellipse(sx, sy, 3.6, 2.8)
        c.shade(st, "pedra", 4.0 + 1.2 * (c.yy < sy) + 0.8 * math.sin(a) - (1.0 if math.sin(a) < 0 else 0))
        c.outline(st, "ink", where=c.yy > sy)
    for (a, b) in (((x - 12, y + 1), (x + 9, y - 5)), ((x - 9, y - 5), (x + 12, y + 1))):
        log = c.poly([(a[0], a[1] - 2), (b[0], b[1] - 2), (b[0], b[1] + 2), (a[0], a[1] + 2)])
        c.shade(log, "tronco", 3.0 + 1.5 * (c.yy < (a[1] + b[1]) / 2))
        c.outline(log, "ink")
    c.fill(c.ellipse(x, y - 1, 6, 2.5), "red1")
    c.fill(c.ellipse(x, y - 1, 3, 1.5), "gold2")
    LIGHTS.append((x, y, 92, 2.6))


def fire_frames(n: int = 8, w: int = 28, h: int = 40) -> list[P.Canvas]:
    """Fogo da fogueira em quadros (o mesmo desenho de fogo da lareira, mais estreito e alto)."""
    return P.fire_frames(n, w, h, seed=100, cell=5.0)


def barrel(c: P.Canvas, x: float, base: float, w: float = 16, h: float = 20) -> None:
    """Barril de madeira com aros de ferro, iluminado pelo lampião (luz da esquerda)."""
    body = c.rect(x - w / 2, base - h, x + w / 2, base) | c.ellipse(x, base - h, w / 2, 2.5) | c.ellipse(x, base, w / 2, 2.5)
    u = (c.xx - x) / (w / 2)
    staves = ((c.xx - x + w) % 4 == 0)
    bulge = 1 - u ** 2
    c.shade(body, "madeira", 2.0 + 2.6 * bulge * (u < 0.3) + 0.8 * bulge - 0.9 * staves, dither=0.25)
    for hy in (base - h + 4, base - 4):
        hoop = body & (np.abs(c.yy - hy) < 1)
        c.shade(hoop, "metal", 3.0 + 2.0 * (u < -0.2))
    top = c.ellipse(x, base - h, w / 2 - 1, 2)
    c.shade(top, "madeira", 4.6 - 1.2 * (c.xx > x))
    c.outline(body, "ink")


def crate(c: P.Canvas, x0: float, base: float, w: float = 18, h: float = 14) -> None:
    box = c.rect(x0, base - h, x0 + w, base)
    c.shade(box, "madeira", 3.0 - 1.4 * ((c.yy - (base - h)) % 5 == 0) + 0.8 * (c.xx < x0 + w / 2), dither=0.25)
    diag = box & (np.abs((c.xx - x0) / w - (c.yy - (base - h)) / h) < 0.08)
    c.shade(diag, "madeira", 1.6)
    c.outline(box, "ink")


def props(c: P.Canvas) -> None:
    """Barris e caixote encostados no anexo, do outro lado do lampião."""
    crate(c, 286, 398)
    barrel(c, 310, 400)
    barrel(c, 298, 384, 14, 16)
    barrel(c, 326, 402, 15, 19)


# ---------- praça e frente ----------

def plaza(c: P.Canvas) -> None:
    """Calçamento em perspectiva: fiadas finas no fundo, pedras arredondadas de tamanhos variados, juntas escuras;
    luz quente das lâmpadas e da fogueira, brilho do pôr do sol no fundo e a borda de grama."""
    rng = np.random.default_rng(12)
    top = HORIZON
    area = c.rect(0, top - 2, W, H)
    lv = np.full((H, W), 1.8)
    mortar = np.ones((H, W), bool)
    y = float(top)
    while y < H:
        rh = 2.6 + (y - top) * 0.075
        y2 = y + rh
        x = -rng.uniform(0, rh * 2)
        while x < W:
            wst = rh * rng.uniform(1.3, 2.3)
            cx, cy = x + wst / 2 + rng.uniform(-0.4, 0.4), (y + y2) / 2 + rng.uniform(-0.3, 0.3)
            rx, ry = wst / 2 - 0.7, rh / 2 - 0.45
            if rx > 0.5 and ry > 0.4:
                st = ((c.xx + 0.5 - cx) / rx) ** 2 + ((c.yy + 0.5 - cy) / ry) ** 2 <= 1.0 + 0.25 * rng.uniform()
                st &= area
                mortar &= ~st
                u = (c.xx - cx) / rx
                v = (c.yy - cy) / ry
                tone = rng.uniform(-0.35, 0.35)
                # cada pedra: um tom só, com luz em cima à esquerda e sombra embaixo à direita
                lv = np.where(st, 5.4 + tone + 0.9 * ((u + v) < -0.9) - 0.9 * ((u + v) > 0.95), lv)
            x += wst
        y = y2
    glare = 1.4 * np.exp(-np.hypot(c.xx - SUN[0], (c.yy - top) * 2.6) / 80.0)
    vign = -0.7 * np.clip((c.yy - 540) / 60.0, 0, 1) - 0.8 * (np.abs(c.xx - 200) / 200) ** 2
    light = warm(c.xx.astype(float), c.yy.astype(float)) + glare + vign
    stones = area & ~mortar
    c.shade(area, "calcada", np.where(mortar, 1.4 + 0.5 * light, lv - 0.6 + light), dither=0.25)
    # grama: bordas em perspectiva (a praça estreita no fundo), tufos nas juntas
    gtex = P.fbm(H, W, 5, 71)
    left = c.xx < 18 + 26 * (gtex - 0.5) + 0.16 * (c.yy - top)
    right = c.xx > W - 22 - 26 * (gtex - 0.5) - 0.2 * (c.yy - top)
    back = c.yy < top + 3 + 5 * gtex
    front = c.yy > H - 22 - 10 * gtex
    grass = (left | right | back | front) & area
    grass |= mortar & area & (P.value_noise(H, W, 3, 19) > 0.84) & (c.yy < H - 40)
    glv = 3.2 + 1.2 * (gtex - 0.5) * 2 + 0.8 * warm(c.xx.astype(float), c.yy.astype(float)) + vign + 0.9 * (P.value_noise(H, W, 1.4, 4) > 0.62)
    c.shade(grass, "grama", glv)
    np.save("/tmp/estilo_grama.npy", grass)


def foreground(c: P.Canvas) -> P.Canvas:
    """Frente escura (moldura): capim, flores e pedras em contraluz, numa camada própria (balança no vento)."""
    f = P.Canvas(W, H)
    rng = np.random.default_rng(66)
    for i in range(170):
        x = rng.uniform(0, W)
        side = min(x, W - x)
        base = H - rng.uniform(0, 26) + 10 * (side < 70) * -1
        hgt = rng.uniform(6, 18) * (1.4 if side < 70 else 0.8)
        lean = rng.uniform(-3, 3)
        blade = f.poly([(x - 1.2, base), (x + lean, base - hgt), (x + 1.2, base)])
        f.shade(blade, "grama", 1.4 + 2.2 * (f.yy < base - hgt * 0.6) + rng.uniform(-0.4, 0.6))
    for (x, y, r) in ((14, 596, 16), (382, 592, 20), (350, 600, 12), (40, 600, 10)):
        rock = f.ellipse(x, y, r, r * 0.7)
        f.shade(rock, "pedra", 2.0 + 1.6 * (f.yy < y - r * 0.3) + 0.6 * P.fbm(H, W, 3, int(x)))
        f.outline(rock, "ink", where=f.yy > y - r * 0.4)
    for i in range(16):  # flores
        x = rng.choice([rng.uniform(6, 70), rng.uniform(330, 394)])
        y = H - rng.uniform(6, 22)
        col = ("dusk2", "red3", "gold3", "purp3")[i % 4]
        f.fill(f.rect(round(x), round(y), round(x) + 2, round(y) + 2), col)
        f.fill(f.rect(round(x), round(y), round(x) + 1, round(y) + 1), "gold4")
    return f


def main(out: str) -> None:
    os.makedirs(out, exist_ok=True)
    c = P.Canvas(W, H)
    sky(c)
    clouds(c)
    mountains(c)
    castle(c)
    forest(c)
    LIGHTS.clear()
    house(c)
    lamp_post(c)
    campfire_base(c, 120, 446)
    plaza(c)
    # a praça é pintada depois das luzes existirem; a casa, o poste e a fogueira voltam por cima
    c2 = P.Canvas(W, H)
    c2.over(c)
    house(c2)
    lamp_post(c2)
    props(c2)
    campfire_base(c2, 120, 446)
    tree(c2)
    c2.save(os.path.join(out, "praca-fundo.png"))
    fg = foreground(c2)
    fg.save(os.path.join(out, "praca-frente.png"))
    full = P.Canvas(W, H)
    full.over(c2)
    full.over(fg)
    fire = fire_frames()
    sheet = P.Canvas(28 * len(fire), 40)
    for i, f in enumerate(fire):
        sheet.over(f, i * 28, 0)
    sheet.save(os.path.join(out, "fogueira.png"))
    full.over(fire[0], 120 - 14, 446 - 40)
    full.save(os.path.join(out, "praca-parada.png")) 


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "/tmp/estilo")
