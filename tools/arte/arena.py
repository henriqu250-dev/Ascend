"""Arena de batalha do Jogo (ASCEND), vista de lado, ao pôr do sol. Desenho original do Claude, aprovado em 16/12/2026.

Executar: python3 tools/arte/arena.py  (precisa de Python 3 com Pillow e NumPy; não faz parte do app).
Tudo fica preso à base da imagem: o app recorta a largura pelo centro e a altura por cima.
"""
from __future__ import annotations

import math
import os
import random
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import props as P  # noqa: E402  (cachos de folha, tufos, flores, cerca, capim)

from pal import C  # noqa: E402
from spr import Canvas, grid  # noqa: E402

SAFE = 192

SHADE = {  # sombra sem transparência: cada cor vira a de baixo, puxando para o roxo
    "dirt4": "stone3", "dusk3": "stone2", "stone3": "stone2", "stone2": "stone1", "stone1": "purp1", "purp1": "purp0",
    "leaf5": "leaf4", "leaf4": "leaf3", "leaf3": "leaf2", "leaf2": "leaf1", "leaf1": "leaf0",
}


def ellipse(w: int, h: int) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w]
    return ((xx - (w - 1) / 2) / (w / 2)) ** 2 + ((yy - (h - 1) / 2) / (h / 2)) ** 2 <= 1.0


class Layout:
    pass


def layout(W: int, H: int) -> Layout:
    L = Layout()
    L.W, L.H = W, H
    L.S = (W - SAFE) // 2
    L.PT = H - 64  # topo do painel de baixo
    L.HZ = H - 236  # horizonte (pé da mata)
    L.FT = L.HZ + 26  # começo do chão de lajes
    L.FY = L.FT + int((L.PT - L.FT) * 0.64)  # linha dos pés
    S = L.S
    L.hero = (S + 50, L.FY)
    L.pet = (S + 24, L.FY + 2)
    L.skeleton = (S + 120, L.FY - 8)
    L.ghost = (S + 164, L.FY + 6)
    return L


SKY = [  # do horizonte para cima: (cor, altura)
    ("gold3", 10), ("dusk3", 12), ("red3", 14), ("dusk2", 18), ("dusk1", 22), ("dusk0", 30), ("purp1", 40),
]


def sky(cv: Canvas, L: Layout, r: random.Random) -> None:
    W = L.W
    y = L.HZ
    cv.rect(0, 0, W, L.HZ, "purp0")
    tops = []
    for color, h in SKY:
        cv.rect(0, y - h, W, h, color)
        tops.append((y - h, color))
        y -= h
    # bordas das faixas em degraus largos (não linha reta, não pontilhado)
    prev = "gold3"
    yb = L.HZ
    for color, h in SKY:
        top = yb - h
        x = 0
        while x < W:
            seg = r.randint(10, 26)
            if r.random() < 0.5:
                cv.rect(x, top, seg, 1, prev)  # a faixa de baixo sobe 1 px
            x += seg
        prev = color
        yb = top
    # estrelas (cruzinhas) na parte escura
    star = grid("""
.w.
wWw
.w.
""", {"w": "purp3", "W": "sky4"})
    tiny = grid("W", {"W": "purp3"})
    top_dark = L.HZ - sum(h for _, h in SKY)
    for i in range(14):
        sx, sy = r.randint(2, W - 4), r.randint(2, max(3, top_dark - 4))
        cv.stamp(star if i % 3 == 0 else tiny, sx, sy)


def sun(cv: Canvas, L: Layout) -> None:
    cx, cy = L.S + 96, L.HZ - 22
    for rad, col in [(25, "dusk3"), (20, "gold3"), (15, "gold4")]:
        for yy in range(cy - rad, cy + rad + 1):
            for xx in range(cx - rad, cx + rad + 1):
                if (xx - cx) ** 2 + (yy - cy) ** 2 <= rad * rad and 0 <= yy < L.H and 0 <= xx < L.W:
                    cur = tuple(int(v) for v in cv.rgb[yy, xx])
                    # o halo só clareia o céu; o disco sempre aparece
                    if col == "gold4" or cur not in (C["gold4"],):
                        cv.rgb[yy, xx] = C[col]
    # brilho branco no topo do disco
    cv.rect(cx - 6, cy - 13, 7, 1, "white")
    cv.rect(cx - 10, cy - 11, 4, 1, "white")
    cv.rect(cx - 12, cy - 9, 2, 1, "white")


CLOUD_A = grid("""
.........bbbbbb..............
....bbbbbBBBBBBbbbb..........
..bbBBBBBBBBBBBBBBBbbbbbbb...
bbBBLLLLBBBBBBBLLLLBBBBBBBbb.
.LLLLLLLLLLLLLLLLLLLLLLLLLLLL
...LLLLLLL....LLLLLLLLLL.....
""", {"b": "dusk0", "B": "dusk1", "L": "dusk3"})
CLOUD_B = grid("""
.....bbbbbbbb.........
..bbbBBBBBBBBbbbbb....
bbBBBBBLLBBBBBBBBBbbb.
.LLLLLLLLLLLLLLLLLLLLL
....LLLLLL...LLLLL....
""", {"b": "dusk0", "B": "dusk1", "L": "dusk2"})
CLOUD_C = grid("""
......pppppp.........
..ppppbbbbbbpppp.....
ppbbbbbbbbbbbbbbppp..
.BBBBBBBBBBBBBBBBBBBB
...BBBBB...BBBBBB....
""", {"p": "purp1", "b": "dusk0", "B": "dusk1"})


BIG_CLOUD = grid("""
...............pppppppp...................
..........pppppbbbbbbbbppppp..............
......ppppbbbbbbbbbbbbbbbbbbppppp.........
...ppbbbbbbbbbbbBBBBbbbbbbbbbbbbbpppp.....
.ppbbbbbBBBBBBBBBBBBBBBBBbbbbbbbbbbbbpp...
pbbbBBBBBBBBBBBBBBBBBBBBBBBBBBBbbbbbbbbbp.
.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.
...BBBBBBBB.......BBBBBBBBBBBB....BBBBB...
""", {"p": "purp1", "b": "dusk0", "B": "dusk1"})


def clouds(cv: Canvas, L: Layout) -> None:
    S, HZ = L.S, L.HZ
    for dx, dy in [(-14, -148), (110, -138), (-150, -120), (240, -126)]:
        cv.stamp(BIG_CLOUD, S + dx, HZ + dy)
    for c, x, y in [
        (CLOUD_C, S - 18, HZ - 104), (CLOUD_C, S + 128, HZ - 112), (CLOUD_A, S + 120, HZ - 80),
        (CLOUD_B, S + 2, HZ - 74), (CLOUD_A, S - 26, HZ - 52), (CLOUD_B, S + 158, HZ - 50),
    ]:
        cv.stamp(c, x, y)


def ridge(cv: Canvas, L: Layout, peaks: list[tuple[int, int]], base: int, body: str, rim: str, shade: str) -> None:
    """Serra desenhada por picos: encostas retas em degraus, borda de cima iluminada pelo sol."""
    W = L.W
    hts = np.zeros(W, int)
    for x in range(W):
        h = 0
        for px, ph in peaks:
            d = abs(x - px)
            h = max(h, ph - d * (0.62 if x < px else 0.8))
        hts[x] = max(0, int(h))
    for x in range(W):
        top = base - hts[x]
        cv.rect(x, top, 1, base - top + 1, body)
    # borda iluminada (1 px) e lado de sombra (à direita de cada pico)
    for x in range(W):
        top = base - hts[x]
        if hts[x] > 0:
            cv.px(x, top, rim)
            if x > 0 and hts[x] < hts[x - 1] - 0:  # descida: sombra
                cv.rect(x, top + 1, 1, 3, shade)


def treeline(cv: Canvas, L: Layout, r: random.Random) -> None:
    dark = {"leaf0": "leaf0", "leaf1": "leaf0", "leaf2": "leaf1", "leaf3": "leaf1", "leaf4": "leaf2", "leaf5": "leaf3"}
    x = -10
    while x < L.W:
        c = r.choice([P.CLUMP_L, P.CLUMP_M, P.CLUMP_S])
        cv.stamp(c.recolor(dark), x, L.HZ - 18 + r.randint(-4, 3))
        x += r.randint(9, 13)
    cv.rect(0, L.HZ - 4, L.W, 6, "leaf0")


TOWER = grid("""
..........zz.........zz....
.........zAAz..zz...zMAz...
........zIMAz.zMAz.zIMAAz..
.......zIMMAaazMAaazIMMAaz.
......zIMMMAaaaMAaaaMMAAaz.
......zIMMMAaMMMAaMMMAAaaz.
......zMxxxxxxxxxxxxxxxaaz.
......zIMMAaIIMMAaIMMMAaaz.
......zIMMAaIMMMAaIMMAAaaz.
......zMxxxxxxxxxxxxxxxxaz.
......zIIMMAaIMMMAaIIMAaaz.
......zIMMMAaIMzzzzMMMAaaz.
......zIMMMAazzXXXXzzMAAaz.
......zMxxxxzXXXXXXXXzxxaz.
......zIIMAazXXXXXXXXzAaaz.
......zIMMAazXXXXXXXXzAaaz.
......zIMMAazXXXXXXXXzAaaz.
......zMxxxxzXXXXXXXXzxxaz.
......zIIMMAzzzzzzzzzzAaaz.
......zIMMMAaIMMAaIMMMAaaz.
......zIMMMAaIMMMAaIMMAAaz.
......zMxxxxxxxxxxxxxxxxaz.
......zIMMAaIIMMAaIMMMAaaz.
.....zIIMMAaIMMMAaIMMAAaaaz
.....zIMMMAaIMMMAaIIMAAaaaz
.....zMxxxxxxxxxxxxxxxxxxaz
.....zIIMMAaIIMMMAaIMMMAaaz
....zIIMMMAaIMMMMAaIMMMAaaaz
....zIMMMAaIMMMMAaIMMMAAaaaz
...zzzzzzzzzzzzzzzzzzzzzzzzz
""", {"z": "purp0", "a": "purp1", "A": "stone1", "M": "stone2", "I": "dusk3", "x": "purp1", "X": "ink"})

BANNER = grid("""
gGGGGGGGGGg
.qRRRRRRRq.
.qRRRRRRrq.
.qRRRGRRrq.
.qRRGYGRrq.
.qRGYRYGrq.
.qGYRRRYGq.
.qRRRGRRrq.
.qRRGYGRrq.
.qRGYRYGrq.
.qRRRRRRrq.
.qRRRRRRrq.
.qRRrqRRrq.
.qRrq.qRrq.
.qrq...qrq.
..q.....q..
""", {"g": "gold1", "G": "gold2", "Y": "gold3", "q": "red0", "R": "red2", "r": "red1"})

VINE = grid("""
.l.
lL.
.lL
..l
.lL
lL.
l..
.l.
""", {"l": "leaf2", "L": "leaf3"})

WARM_TREE = {"o": "leaf0", "h": "leaf1", "G": "leaf2", "L": "leaf3", "l": "leaf4", "y": "leaf5"}


def big_tree(cv: Canvas, L: Layout, r: random.Random) -> None:
    S, HZ = L.S, L.HZ
    base = HZ + 44
    tx = S + 2
    # tronco: 12 de largura, sobe até dentro da copa, com raízes
    for y in range(base - 62, base + 1):
        for i in range(12):
            col = "wood2"
            if i == 0 or i == 11:
                col = "wood0"
            elif i in (1, 2):
                col = "wood1"
            elif i in (7, 8):
                col = "wood3" if (y // 3) % 4 != 0 else "wood2"
            elif i == 10:
                col = "wood1"
            elif i == 4 and y % 9 < 4:
                col = "wood1"  # veio da casca
            cv.px(tx + i, y, col)
    roots = grid("""
...o..........o..
..odo........odo.
.odDdo......odDdo
odDDDdo....odDDDo
oooooooo..oooooo.
""", {"o": "wood0", "d": "wood1", "D": "wood2"})
    cv.stamp(roots, tx - 3, base - 3)
    lit = {"leaf3": "leaf4", "leaf4": "leaf5", "leaf2": "leaf3"}
    shade = {"leaf4": "leaf3", "leaf3": "leaf2", "leaf2": "leaf1"}
    top = base - 100
    rows = [
        [(-14, 0), (2, -2), (16, 2)],
        [(-24, 10), (-8, 8), (8, 9), (24, 12)],
        [(-28, 20), (-12, 18), (4, 19), (20, 21), (34, 24)],
        [(-30, 31), (-16, 29), (0, 30), (16, 32), (30, 35)],
        [(-24, 41), (-8, 40), (8, 42), (22, 44)],
    ]
    for ri, row in enumerate(rows):
        for dx, dy in row:
            c = r.choice([P.CLUMP_L, P.CLUMP_M])
            c = c.recolor(lit) if ri < 2 else (c if ri < 4 else c.recolor(shade))
            cv.stamp(c, tx + 6 + dx - 8, top + dy)


def tower(cv: Canvas, L: Layout) -> None:
    """Ruína: torre de pedra quebrada, lado esquerdo iluminado pelo sol, direito na sombra roxa."""
    S, HZ = L.S, L.HZ
    w, h = 38, 100
    x0 = S + 152
    base = HZ + 18
    top = base - h
    # silhueta do topo quebrado (altura que falta em cada coluna)
    broken = [6, 4, 0, 0, 2, 5, 9, 12, 12, 10, 7, 3, 0, 0, 0, 4, 8, 14, 18, 20, 20, 17, 13, 10, 8, 8, 10, 13, 16, 18, 22, 26, 28, 28, 30, 32, 34, 36]
    for i in range(w):
        x = x0 + i
        yt = top + broken[i]
        for y in range(yt, base + 1):
            if not (0 <= x < L.W and 0 <= y < L.H):
                continue
            ry = (y - top) // 6
            bx = (i + (3 if ry % 2 else 0)) % 9
            mortar_h = (y - top) % 6 == 5
            mortar_v = bx == 8
            if i == 0 or i == w - 1 or y == yt or y == base:
                col = "purp0"
            elif mortar_h or mortar_v:
                col = "purp1" if i < w * 0.55 else "purp0"
            else:
                lit = i < w * 0.55
                if lit:
                    col = "dusk3" if (y - top) % 6 == 0 and bx < 7 else ("stone3" if bx < 2 else "stone2")
                else:
                    col = "stone1" if bx < 5 else "purp1"
            cv.px(x, y, col)
    # janela em arco
    wx, wy = x0 + 14, top + 30
    win = grid("""
..zzzz..
.zXXXXz.
zXXXXXXz
zXXXXXXz
zXXXXXXz
zXXXXXXz
zXXXXXXz
zzzzzzzz
""", {"z": "purp0", "X": "ink"})
    cv.stamp(win, wx, wy)
    # porta no pé
    door = grid("""
..zzzzzz..
.zXXXXXXz.
zXXXXXXXXz
zXXXXXXXXz
zXXXXXXXXz
zXXXXXXXXz
zXXXXXXXXz
zXXXXXXXXz
""", {"z": "purp0", "X": "ink"})
    cv.stamp(door, x0 + 13, base - 8)
    cv.stamp(BANNER, x0 + 4, wy + 12)
    cv.stamp(VINE, x0 + 2, top + 18)
    cv.stamp(VINE, x0 + 3, top + 50)
    cv.stamp(VINE, x0 + 28, top + 40)
    rubble = grid("""
..zz.....zzz.
.zIMz...zIMAz
zIMAaz.zIMAaz
zzzzzzzzzzzzz
""", {"z": "purp0", "I": "dusk3", "M": "stone2", "A": "stone1", "a": "purp1"})
    cv.stamp(rubble, x0 - 10, base - 3)


def meadow(cv: Canvas, L: Layout, r: random.Random) -> None:
    S, HZ, W = L.S, L.HZ, L.W
    cv.rect(0, HZ + 2, W, L.H - HZ - 2, "leaf2")
    cv.rect(0, HZ + 2, W, 3, "leaf1")  # sombra da mata no chão
    # luz quente rasante no gramado (faixas de leaf4 no fundo)
    for y in range(HZ + 7, HZ + 22, 5):
        x = r.randint(-6, 6)
        while x < W:
            seg = r.randint(14, 30)
            cv.rect(x, y, seg, 1, "leaf3")
            x += seg + r.randint(8, 20)
    # cerca de madeira no fundo à esquerda
    for i, fx in enumerate(range(S + 60, S + 132, 13)):
        cv.stamp(P.FENCE_POST, fx, HZ + 12 - P.FENCE_POST.h + 2)
    for i, fx in enumerate(range(S + 62, S + 128, 13)):
        if i != 3:
            cv.stamp(P.FENCE_RAIL, fx, HZ + 7)


def flagstones(cv: Canvas, L: Layout, r: random.Random) -> np.ndarray:
    """Clareira de pedras: cinza-lilás, topo aquecido pelo pôr do sol, juntas roxas, cantos arredondados."""
    W, S = L.W, L.S
    area = np.zeros((L.H, W), bool)
    cx, cy = S + 98, L.FY - 6
    rx, ry = 96, 50
    top, bot = cy - ry, cy + ry
    for y in range(top, min(L.H, bot)):
        t = (y - cy) / ry
        half = rx * math.sqrt(max(0.0, 1 - t * t)) + 2 * math.sin(y * 0.6)
        area[y, max(0, int(cx - half)):min(W, int(cx + half))] = True
    for y in range(top, min(L.H, bot)):
        cv.rgb[y][area[y]] = C["purp1"]
    y = top
    row_h = 4.0
    while y < bot:
        h = int(row_h)
        x = int(cx - 130) - r.randint(0, 10)
        if y > cy:
            row_h = max(5.0, row_h)
        while x < cx + 130:
            w = int(r.randint(6, 14) + row_h)
            split = row_h >= 7 and r.random() < 0.35  # duas pedras baixas empilhadas
            parts = [(y, h // 2), (y + h // 2, h - h // 2)] if split else [(y, h)]
            for py, ph in parts:
                tint = r.choice(["stone2", "stone2", "stone3", "stone2", "stone1"])
                warm = r.random() < 0.45
                hi = {"stone1": "stone2", "stone2": "dusk3" if warm else "stone3", "stone3": "dirt4" if warm else "stone4"}[tint]
                lo = {"stone1": "purp1", "stone2": "stone1", "stone3": "stone2"}[tint]
                for yy in range(py, min(py + ph - 1, L.H)):
                    for xx in range(x, x + w - 1):
                        if not (0 <= xx < W) or not area[yy, xx]:
                            continue
                        first, last = yy == py, yy == py + ph - 2
                        left, right = xx == x, xx == x + w - 2
                        if (first or last) and (left or right):
                            continue
                        if first:
                            col = hi
                        elif last or right:
                            col = lo
                        else:
                            col = tint
                        cv.rgb[yy, xx] = C[col]
            x += w + (1 if r.random() < 0.2 else 0)
        y += h
        row_h = min(9.0, row_h * 1.12 + 0.3)
    # tufos nascendo entre as pedras (poucos)
    for (fx, fy) in [(0.12, 0.35), (0.86, 0.4), (0.3, 0.88), (0.7, 0.9), (0.5, 0.08)]:
        xx = int(cx - rx + fx * 2 * rx)
        yy = int(top + fy * (bot - top))
        if area[min(L.H - 1, yy + 2), min(W - 1, xx + 1)]:
            cv.stamp(P.TUFT_B, xx, yy)
    edge = area & (~np.roll(area, 1, 1) | ~np.roll(area, -1, 1) | ~np.roll(area, 1, 0))
    cv.rgb[edge] = C["leaf2"]
    return area


def cast_shadows(cv: Canvas, L: Layout) -> None:
    """Sol atrás: as sombras vêm para a frente, compridas e roxas-esverdeadas."""
    S, HZ = L.S, L.HZ
    grass = {"leaf3": "leaf1", "leaf4": "leaf2", "leaf2": "leaf1", "leaf1": "leaf0"}
    # torre
    for i, y in enumerate(range(HZ + 18, HZ + 64)):
        x0 = S + 156 + i // 3
        w = 22 + i // 5
        m = np.ones((1, w), bool)
        cv.remap_mask(m, x0 + (i % 2), y, grass)
    # árvore
    for i, y in enumerate(range(HZ + 44, HZ + 70)):
        m = np.ones((1, 12 + i // 3), bool)
        cv.remap_mask(m, S + 2 - i // 4, y, grass)
    # cantos de baixo mais escuros
    for (x, y) in [(L.S - 50, L.PT - 60), (L.S + 140, L.PT - 50)]:
        cv.remap_mask(ellipse(120, 90), x, y, grass)


def foreground(cv: Canvas, L: Layout, r: random.Random, area: np.ndarray) -> None:
    S, W = L.S, L.W
    # tufos no gramado (fora das lajes)
    dusk_tuft = {"leaf2": "leaf1", "leaf4": "leaf3"}
    tufts = [P.TUFT_A.recolor(dusk_tuft), P.TUFT_B.recolor(dusk_tuft), P.TUFT_C.recolor(dusk_tuft)]
    for gy in range(L.HZ + 8, L.H, 11):
        for gx in range(-4, W, 13):
            x = gx + r.randint(-4, 4)
            y = gy + r.randint(-3, 3)
            t = tufts[r.randrange(3)]
            if 0 <= y < L.H - t.h and 0 <= x < W - t.w and not area[y:y + t.h + 1, max(0, x - 1):x + t.w + 1].any():
                if r.random() < 0.7:
                    cv.stamp(t, x, y)
    # pedras roxas e flores nas laterais
    rock = grid("""
....zzzzz....
..zzIIMMAzz..
.zIIMMMMAAaz.
zIMMMMMAAAaaz
zMMMAAAAaaaaz
.zzzzzzzzzzz.
""", {"z": "purp0", "I": "dusk3", "M": "stone2", "A": "stone1", "a": "purp1"})
    small_rock = grid("""
.zzzz.
zIMAaz
zMAaaz
.zzzz.
""", {"z": "purp0", "I": "dusk3", "M": "stone2", "A": "stone1", "a": "purp1"})
    for spr_, x, y in [
        (rock, S - 8, L.PT - 30), (small_rock, S + 4, L.PT - 16), (rock, S + 178, L.PT - 40),
        (small_rock, S + 186, L.FT + 6), (small_rock, S + 2, L.FT + 14),
    ]:
        cv.stamp(spr_, x, y)
    flowers = [P.FLOWER_PATCH, P.FLOWER_WHITE, P.FLOWER_YELLOW, P.FLOWER_RED, P.FLOWER_PURPLE]
    for i, (x, y) in enumerate([(S + 12, L.FT + 2), (S + 176, L.FT + 26), (S + 6, L.PT - 46), (S + 184, L.PT - 52),
                                (S + 168, L.HZ + 10), (S + 30, L.HZ + 12), (S + 140, L.PT - 14)]):
        cv.stamp(flowers[i % len(flowers)], x, y)
    tall = P.TALL_GRASS
    for x, y in [(S - 6, L.PT - 18), (S + 190, L.PT - 22), (S + 16, L.HZ + 6), (S + 132, L.HZ + 12)]:
        cv.stamp(tall, x, y)


def build(W: int, H: int) -> tuple[Canvas, Layout]:
    L = layout(W, H)
    r = random.Random(11)
    cv = Canvas(W, H, "purp0")
    sky(cv, L, r)
    sun(cv, L)
    clouds(cv, L)
    ridge(cv, L, [(L.S - 20, 40), (L.S + 52, 42), (L.S + 132, 50), (L.S + 214, 40)], L.HZ - 4, "purp2", "dusk2", "purp1")
    ridge(cv, L, [(L.S + 20, 24), (L.S + 66, 16), (L.S + 118, 22), (L.S + 160, 28)], L.HZ - 1, "purp1", "dusk1", "purp0")
    treeline(cv, L, r)
    meadow(cv, L, r)
    tower(cv, L)
    cast_shadows(cv, L)
    area = flagstones(cv, L, r)
    big_tree(cv, L, r)
    foreground(cv, L, r, area)
    return cv, L


if __name__ == "__main__":
    # Gera a arena do app: larga (para telas deitadas) e alta (para telas compridas); o app recorta pela base.
    from spr import off_palette
    W, H = 1024, 560
    cv, L = build(W, H)
    bad = off_palette(cv.rgb)
    assert not bad, f"cores fora da paleta: {bad}"
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/game/cenario/arena.png")
    cv.image().save(out)
    print(f"arena {W}x{H}, área segura começa em x={L.S}; horizonte a {H - L.HZ} px da base; salva em public/game/cenario/arena.png")
