"""Interior da casa do herói para o teste de estilo da Etapa 2 (16/12/2026).

Uma sala aconchegante vista de frente, do tamanho exato da tela do celular de 1080 (270 × 552 pixels de arte, 4 pixels
do aparelho por pixel): lareira acesa com troféus dos chefes no consolo, janela com o pôr do sol, quadro de madeira
na parede para os números do herói, estante, cama, mesa com vela, tapete e a caminha do mascote.
Tudo na paleta oficial, com luz quente da lareira e da vela e luz rosada da janela.

Executar: python3 -I tools/estilo/casa.py <pasta de saída>
Gera casa-fundo.png, casa-fogo.png (quadros do fogo da lareira, lado a lado) e casa-vela.png (chama da vela).
"""
from __future__ import annotations

import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pixel as P  # noqa: E402

W, H = 270, 552
WALL_BOTTOM = 352      # onde a parede encontra o piso
FIRE = (78, 318)       # centro da boca da lareira (base do fogo)
CANDLE = (46, 432)     # pavio da vela
WINDOW = (176, 112, 246, 196)
BOARD = (160, 222, 258, 300)  # quadro dos números (a interface escreve por cima)
LIGHTS = [  # (x, y, raio, força): lareira, vela, janela
    (FIRE[0], FIRE[1] - 10, 170, 2.6),
    (CANDLE[0], CANDLE[1], 70, 1.2),
    ((WINDOW[0] + WINDOW[2]) / 2, WINDOW[3] + 40, 110, 0.7),
]


def light(c: P.Canvas, falloff: float = 1.5) -> np.ndarray:
    out = np.zeros((c.h, c.w))
    for lx, ly, r, k in LIGHTS:
        d = np.hypot(c.xx - lx, (c.yy - ly) * 1.1)
        out += k * np.clip(1 - d / r, 0, 1) ** falloff
    return out


def stones(c: P.Canvas, m: np.ndarray, x0: float, y0: float, x1: float, y1: float, rows: int, seed: int, base) -> None:
    rng = np.random.default_rng(seed)
    rh = (y1 - y0) / rows
    lv = np.full((c.h, c.w), -1.0)
    for r in range(rows):
        ya, yb = y0 + r * rh, y0 + (r + 1) * rh
        x = x0 - rng.uniform(0, rh)
        while x < x1:
            w = rng.uniform(rh * 1.2, rh * 2.1)
            st = (c.ellipse(x + w / 2, (ya + yb) / 2, w / 2 - 0.4, rh / 2 - 0.2) | c.rect(x + 1.2, ya + 0.8, x + w - 1.2, yb - 0.8)) & m
            rel = (c.yy - ya) / rh
            lv = np.where(st, rng.uniform(-0.4, 0.4) + 0.8 * (rel < 0.28) - 0.8 * (rel > 0.78), lv)
            x += w
    joint = m & (lv < -0.5)
    base_lv = np.broadcast_to(np.asarray(base, dtype=float), (c.h, c.w))
    c.shade(m, "pedra", np.where(joint, base_lv - 2.2, base_lv + lv), dither=0.25)


def room(c: P.Canvas) -> None:
    L = light(c)
    tex = P.fbm(H, W, 6, 5)
    # parede: reboco em cima, lambri de tábuas embaixo
    wall = c.rect(0, 0, W, WALL_BOTTOM)
    c.shade(wall, "parede", 2.4 + 0.35 * tex + 3.2 * L, dither=0.35)
    # enxaimel: vigas verticais e mãos-francesas na parede
    timber = c.rect(140, 42, 147, 262) | c.rect(0, 150, W, 155)
    timber |= c.poly([(147, 150), (153, 150), (172, 112), (166, 112)]) if False else np.zeros_like(wall)
    c.shade(timber & wall, "madeira", 1.6 + 0.5 * tex + 2.0 * L - 0.8 * (c.yy == 154) + 0.6 * (c.yy == 150), dither=0.2)
    wains = c.rect(0, 262, W, WALL_BOTTOM)
    board_x = (c.xx % 18)
    c.shade(wains, "madeira", 1.6 + 0.5 * tex + 2.4 * L - 1.2 * (board_x == 0) + 0.5 * (board_x == 1), dither=0.25)
    c.shade(c.rect(0, 258, W, 263), "madeira", 3.0 + 2.0 * L - 1.0 * (c.yy == 262))
    c.shade(c.rect(0, WALL_BOTTOM - 4, W, WALL_BOTTOM), "madeira", 1.4 + 1.6 * L)
    # vigas do teto e pilares
    for y0 in (0, 30):
        beam = c.rect(0, y0, W, y0 + 12)
        c.shade(beam, "madeira", 1.4 + 0.5 * tex + 1.4 * L - 1.2 * (c.yy == y0 + 11) + 0.8 * (c.yy == y0), dither=0.2)
    c.fill(c.rect(0, 12, W, 30), "wood0")
    c.shade(c.rect(0, 13, W, 29), "madeira", 0.8 + 0.5 * tex + 0.8 * L, dither=0.2)
    for x0 in (0, 262):
        post = c.rect(x0, 0, x0 + 8, WALL_BOTTOM)
        c.shade(post, "madeira", 1.6 + 1.6 * L + 0.8 * (c.xx == x0 + 1) - 0.8 * (c.xx == x0 + 7), dither=0.2)
    # piso: tábuas em perspectiva que convergem para o centro do fundo
    floor = c.rect(0, WALL_BOTTOM, W, H)
    depth = np.clip((c.yy - WALL_BOTTOM) / (H - WALL_BOTTOM), 0, 1)
    u = (c.xx - W / 2) / (0.75 + 0.6 * depth)
    plank = np.floor(u / 16.0)
    seam = np.abs(u / 16.0 - np.round(u / 16.0)) * 16 < 0.6 + 0.4 * depth
    jitter = P.value_noise(H, W, 30, 9)
    rowcut = ((c.yy - WALL_BOTTOM + (plank % 3) * 23) % 70) < 1
    lv = 2.4 + 0.6 * (np.sin(plank * 12.9898) * 0.5) + 0.4 * jitter + 3.0 * light(c, 1.3) - 1.4 * seam - 1.0 * rowcut
    lv -= 1.0 * np.clip((c.yy - 500) / 52.0, 0, 1)
    c.shade(floor, "piso", lv, dither=0.3)


def window(c: P.Canvas) -> None:
    x0, y0, x1, y1 = WINDOW
    glass = c.rect(x0, y0, x1, y1)
    t = np.clip((c.yy - y0) / (y1 - y0), 0, 1)
    c.shade(glass, "ceu", 2.0 + 5.2 * t ** 1.2, dither=0.45)
    sun = c.ellipse(205, 176, 11, 11) & glass
    c.shade(sun, "luz", 2.4 - np.hypot(c.xx - 205, c.yy - 176) / 6.0)
    hills = glass & (c.yy > 178 + 6 * np.sin(c.xx * 0.11) + 4 * np.sin(c.xx * 0.31))
    c.shade(hills, "serra_perto", 1.4 + 0.8 * (c.yy < 186))
    # caixilho em cruz, moldura e peitoril
    frame = c.rect(x0 - 4, y0 - 4, x1 + 4, y1 + 4) & ~glass
    mull = glass & (c.rect((x0 + x1) / 2 - 1, y0, (x0 + x1) / 2 + 1, y1) | c.rect(x0, y0 + 38, x1, y0 + 40))
    c.shade(frame | mull, "madeira", 2.2 + 0.8 * (c.yy < y0) - 0.8 * (c.xx > x1))
    c.outline(c.rect(x0 - 4, y0 - 4, x1 + 4, y1 + 4), "ink")
    sill = c.rect(x0 - 8, y1 + 4, x1 + 8, y1 + 9)
    c.shade(sill, "madeira", 3.6 - 1.4 * (c.yy > y1 + 6))
    c.outline(sill, "ink", where=c.yy > y1 + 6)
    # cortinas vermelhas presas dos lados
    for side in (-1, 1):
        cx = x0 - 6 if side < 0 else x1 + 6
        top = c.rect(cx - 9, y0 - 10, cx + 9, y0 + 30)
        tied = c.poly([(cx - 9, y0 + 30), (cx + 9, y0 + 30), (cx + 3 * side, y0 + 52), (cx + 7 * side, y1 + 2), (cx - 9 * side, y1 + 2), (cx - 4 * side, y0 + 52)])
        cur = top | tied
        fold = np.sin((c.xx - cx) * 1.1)
        c.shade(cur, "tecido_vermelho", 2.4 + 0.9 * fold + 0.7 * (c.xx * side < cx * side), dither=0.25)
        c.outline(cur, "ink")
        c.fill(c.rect(cx - 8, y0 + 46, cx + 8, y0 + 49), "gold2")
    rod = c.rect(x0 - 18, y0 - 13, x1 + 18, y0 - 10)
    c.shade(rod, "madeira", 3.0 - 1.0 * (c.yy > y0 - 12))
    # mancha de luz rosada no chão, vinda da janela
    patch = c.poly([(x0 - 10, WALL_BOTTOM + 6), (x1 + 10, WALL_BOTTOM + 6), (x1 + 30, WALL_BOTTOM + 50), (x0 + 6, WALL_BOTTOM + 50)])
    c.shade(patch & (P.value_noise(H, W, 2, 1) > -1), "piso", 6.6 + 0.4 * P.value_noise(H, W, 6, 2), dither=0.6)


def fireplace(c: P.Canvas) -> None:
    L = light(c)
    # chaminé de pedra até o teto, consolo de madeira, boca em arco
    chimney = c.rect(40, 42, 116, 200)
    stones(c, chimney, 40, 42, 116, 200, 11, 31, 3.0 + 2.2 * L)
    c.outline(chimney, "ink", where=c.xx >= 115)
    body = c.rect(22, 206, 134, WALL_BOTTOM + 2)
    mouth = c.rect(50, 262, 106, WALL_BOTTOM + 2) | c.ellipse(78, 264, 28, 18)
    stones(c, body & ~mouth, 22, 206, 134, WALL_BOTTOM + 2, 9, 32, 3.4 + 2.6 * L)
    c.outline(body, "ink", where=(c.xx <= 22) | (c.xx >= 133))
    inner = mouth
    depth = np.clip((c.yy - 250) / 100.0, 0, 1)
    c.shade(inner, "pedra", 0.4 + 2.4 * light(c, 2.4) * depth, dither=0.4)
    c.outline(mouth, "ink", where=c.yy < 330)
    # soleira e lenha
    hearth = c.rect(16, WALL_BOTTOM - 2, 140, WALL_BOTTOM + 8)
    c.shade(hearth, "pedra", 5.0 + 1.6 * L - 1.6 * (c.yy > WALL_BOTTOM + 4), dither=0.2)
    c.outline(hearth, "ink", where=c.yy > WALL_BOTTOM + 5)
    for (a, b) in (((60, 344), (96, 336)), ((62, 336), (98, 344))):
        log = c.poly([(a[0], a[1] - 3), (b[0], b[1] - 3), (b[0], b[1] + 3), (a[0], a[1] + 3)])
        c.shade(log, "tronco", 2.6 + 2.0 * (c.yy < (a[1] + b[1]) / 2 - 1))
        c.outline(log, "ink")
    c.fill(c.ellipse(FIRE[0], FIRE[1] + 22, 14, 3), "red1")
    c.fill(c.ellipse(FIRE[0], FIRE[1] + 22, 8, 2), "gold2")
    # consolo
    shelf = c.rect(14, 198, 142, 208)
    c.shade(shelf, "madeira", 3.0 + 1.6 * L + 1.0 * (c.yy == 198) - 1.6 * (c.yy >= 206))
    c.outline(shelf, "ink")
    for bx in (24, 126):
        br = c.poly([(bx - 4, 208), (bx + 4, 208), (bx, 218)])
        c.shade(br, "madeira", 2.2 + L)
        c.outline(br, "ink")


def trophies(c: P.Canvas) -> None:
    """Troféus dos chefes no consolo: três taças douradas (uma por chefe vencido) e uma espada cruzada na parede."""
    for i, x in enumerate((44, 78, 112)):
        cup = c.poly([(x - 7, 180), (x + 7, 180), (x + 5, 188), (x + 1, 190), (x + 1, 194), (x + 5, 196), (x - 5, 196), (x - 1, 194), (x - 1, 190), (x - 5, 188)])
        c.shade(cup, "luz", 1.2 + 1.4 * (c.xx < x) - 0.8 * (c.yy > 192), dither=0.2)
        for side in (-1, 1):
            handle = c.ellipse(x + side * 8, 184, 3, 3) & ~c.ellipse(x + side * 8, 184, 1.6, 1.6)
            c.fill(handle, "gold1")
        c.outline(cup, "gold0")
        c.fill(c.rect(x - 1, 183, x + 1, 186), ("red2", "purp3", "leaf4")[i])
    # escudo na chaminé
    sh = c.poly([(66, 92), (90, 92), (90, 112), (78, 124), (66, 112)])
    c.shade(sh, "tecido_vermelho", 2.6 + 1.0 * (c.xx < 78), dither=0.2)
    c.outline(sh, "ink")
    c.shade(c.poly([(78, 96), (86, 106), (78, 118), (70, 106)]), "luz", 1.6 + 1.0 * (c.xx < 78))


def board(c: P.Canvas) -> None:
    x0, y0, x1, y1 = BOARD
    b = c.rect(x0, y0, x1, y1)
    planks = ((c.yy - y0) % 13 == 0)
    c.shade(b, "madeira", 2.4 + 0.6 * P.fbm(H, W, 5, 44) - 1.2 * planks + 1.6 * light(c), dither=0.25)
    c.outline(b, "ink")
    c.outline(c.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1), "wood3", where=c.yy == y0 + 1)
    for (nx, ny) in ((x0 + 4, y0 + 4), (x1 - 5, y0 + 4), (x0 + 4, y1 - 5), (x1 - 5, y1 - 5)):
        c.fill(c.rect(nx, ny, nx + 2, ny + 2), "stone3")
    # corda pendurada num prego
    c.fill(c.rect((x0 + x1) // 2 - 1, y0 - 12, (x0 + x1) // 2 + 1, y0 - 10), "stone2")
    for t in np.linspace(0, 1, 30):
        for side in (-1, 1):
            px = (x0 + x1) / 2 + side * t * 30
            py = y0 - 11 + t * 11
            c.fill(c.rect(round(px), round(py), round(px) + 1, round(py) + 1), "dirt2")


def shelf(c: P.Canvas) -> None:
    """Estante de livros no canto direito, atrás da cama."""
    x0, x1 = 214, 262
    s = c.rect(x0, 214, x1, 214) if False else None
    rng = np.random.default_rng(4)
    for row, y in enumerate((236, 262)):
        plank = c.rect(150 - 0, y, 150, y)  # noqa
    # nicho de livros sob o quadro: prateleira baixa
    sx0, sx1, sy = 150, 262, 322
    c.shade(c.rect(sx0, sy, sx1, sy + 5), "madeira", 3.4 + 1.2 * light(c) - 1.2 * (c.yy >= sy + 4))
    c.outline(c.rect(sx0, sy, sx1, sy + 5), "ink", where=c.yy >= sy + 4)
    x = sx0 + 4
    cols = ["red1", "purp2", "leaf1", "gold1", "sky1", "dusk1", "wood2", "red2"]
    while x < sx1 - 30:
        w = int(rng.integers(4, 7))
        h = int(rng.integers(13, 19))
        book = c.rect(x, sy - h, x + w, sy)
        col = cols[int(rng.integers(0, len(cols)))]
        c.fill(book, col)
        c.fill(c.rect(x, sy - h, x + 1, sy), "ink")
        c.fill(c.rect(x + 1, sy - h + 3, x + w, sy - h + 4), "gold3")
        x += w + (1 if rng.random() < 0.3 else 0)
    # pote e vela apagada na ponta da prateleira
    jar = c.ellipse(sx1 - 16, sy - 7, 7, 7)
    c.shade(jar, "pedra", 4.0 + 1.5 * (c.xx < sx1 - 18))
    c.outline(jar, "ink")


def bed(c: P.Canvas) -> None:
    L = light(c)
    # cama à direita, cabeceira contra a parede: vista de cima/frente
    frame = c.rect(168, 362, 262, 470)
    head = c.rect(166, 330, 264, 366)
    c.shade(head, "madeira", 2.4 + 1.2 * L + 0.8 * (c.yy < 334) - 0.6 * ((c.xx - 166) % 12 == 0))
    c.outline(head, "ink")
    c.shade(frame, "madeira", 2.0 + 1.0 * L)
    c.outline(frame, "ink")
    sheet = c.rect(172, 364, 258, 462)
    c.shade(sheet, "reboco", 5.6 + 1.6 * L - 1.2 * (c.yy > 456), dither=0.3)
    pillow = c.ellipse(214, 376, 30, 9)
    c.shade(pillow, "reboco", 7.2 + 1.0 * L - 1.4 * (c.yy > 380))
    c.outline(pillow, "bone1", where=c.yy > 378)
    quilt = c.rect(170, 398, 260, 466)
    check = (((c.xx - 170) // 9 + (c.yy - 398) // 9) % 2 == 0)
    c.shade(quilt, "tecido_vermelho", 2.0 + 0.9 * check + 1.4 * L - 1.2 * (c.yy > 458) + 0.8 * (c.yy < 401), dither=0.25)
    c.outline(quilt, "red0", where=c.yy > 400)
    for x in (172, 258):
        leg = c.rect(x - 4, 466, x + 2, 478)
        c.shade(leg, "madeira", 1.6 + L)
    c.fill(c.rect(166, 476, 264, 480), "ink")  # sombra no chão


def table(c: P.Canvas) -> None:
    L = light(c)
    top = c.ellipse(46, 446, 36, 10)
    c.shade(top, "madeira", 3.0 + 1.8 * L + 1.0 * (c.yy < 442) - 1.2 * (c.yy > 450))
    c.outline(top, "ink")
    for x in (20, 70):
        leg = c.rect(x, 452, x + 5, 494)
        c.shade(leg, "madeira", 1.8 + L - 0.8 * (c.xx > x + 3))
        c.outline(leg, "ink")
    c.fill(c.ellipse(46, 496, 36, 4), "wood0")  # sombra
    # vela no castiçal, livro aberto e caneca
    c.fill(c.ellipse(CANDLE[0], 444, 7, 2.5), "gold1")
    stick = c.rect(CANDLE[0] - 3, CANDLE[1] + 2, CANDLE[0] + 3, 444)
    c.shade(stick, "reboco", 7.0 - 1.4 * (c.xx > CANDLE[0]))
    book = c.poly([(56, 440), (72, 437), (80, 442), (64, 445)])
    c.shade(book, "reboco", 7.4 - 0.8 * (c.xx > 66))
    c.outline(book, "bone0")
    mug = c.rect(24, 432, 32, 443)
    c.shade(mug, "madeira", 3.2 - 1.0 * (c.xx > 29))
    c.outline(mug, "ink")


def rug_and_pet(c: P.Canvas) -> None:
    L = light(c)
    rug = c.ellipse(118, 420, 78, 26)
    ring = c.ellipse(118, 420, 70, 21)
    core = c.ellipse(118, 420, 56, 15)
    c.shade(rug, "tecido_vermelho", 1.4 + 1.6 * L, dither=0.3)
    c.shade(ring & ~core, "luz", 0.2 + 1.2 * L - 0.6 * ((c.xx + c.yy) % 6 == 0), dither=0.3)
    c.shade(core, "tecido_vermelho", 2.2 + 1.6 * L, dither=0.3)
    c.outline(rug, "red0")
    fringe = rug & ~c.ellipse(118, 420, 76, 24) & ((c.xx % 3) == 0)
    c.fill(fringe, "gold2")
    # caminha do mascote ao lado da lareira
    bed = c.ellipse(158, 368, 20, 8)
    hole = c.ellipse(158, 366, 14, 5)
    c.shade(bed, "tecido_vermelho", 2.6 + 1.2 * L + 1.0 * (c.yy < 366), dither=0.25)
    c.shade(hole, "tecido_vermelho", 1.4 + 1.0 * L)
    c.outline(bed, "ink", where=c.yy > 368)


def fire_frames(n: int = 8, w: int = 44, h: int = 52) -> list[P.Canvas]:
    """Fogo da lareira em quadros (mais largo e baixo que o da fogueira da praça)."""
    return P.fire_frames(n, w, h, seed=200, cell=7.0)


def candle_frames(n: int = 4) -> list[P.Canvas]:
    frames = []
    shapes = [(0, 0), (1, -1), (0, 1), (-1, 0)]
    for k in range(n):
        f = P.Canvas(7, 11)
        dx, dh = shapes[k % len(shapes)]
        outer = f.poly([(3 + dx, 0 + max(0, -dh)), (6, 7), (5, 10), (1, 10), (0, 7)])
        inner = f.poly([(3 + dx, 4), (4, 8), (3, 10), (2, 8)])
        f.fill(outer, "gold2")
        f.fill(f.poly([(3 + dx, 2), (5, 7), (4, 10), (2, 10), (1, 7)]), "gold3")
        f.fill(inner, "white")
        frames.append(f)
    return frames


def main(out: str) -> None:
    os.makedirs(out, exist_ok=True)
    c = P.Canvas(W, H)
    room(c)
    window(c)
    fireplace(c)
    trophies(c)
    board(c)
    shelf(c)
    rug_and_pet(c)
    bed(c)
    table(c)
    c.save(os.path.join(out, "casa-fundo.png"))
    fire = fire_frames()
    sheet = P.Canvas(44 * len(fire), 52)
    for i, f in enumerate(fire):
        sheet.over(f, i * 44, 0)
    sheet.save(os.path.join(out, "casa-fogo.png"))
    vela = candle_frames()
    vs = P.Canvas(7 * len(vela), 11)
    for i, f in enumerate(vela):
        vs.over(f, i * 7, 0)
    vs.save(os.path.join(out, "casa-vela.png"))
    full = P.Canvas(W, H)
    full.over(c)
    full.over(fire[0], FIRE[0] - 22, FIRE[1] + 26 - 52)
    full.over(vela[0], CANDLE[0] - 3, CANDLE[1] - 10)
    full.save(os.path.join(out, "casa-parada.png"))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/estilo-out")
