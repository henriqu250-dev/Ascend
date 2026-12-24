#!/usr/bin/env python3
"""Recorta os NPCs da prancha oficial de 21/12/2026 (estilo cartoon) para public/game/missoes/npcs/.

Uso: python3 tools/arte/npcs.py <prancha.png> [saída]

O mercador da loja não sai daqui: é o da prancha de itens (prancha-itens.py).

Só separa cada personagem do fundo claro da prancha: nenhum pixel é redesenhado, recolorido ou redimensionado. Na borda,
onde a prancha mistura o contorno com o fundo, a mistura vira transparência; por isso o recorte, posto de volta sobre o
fundo da prancha, devolve a prancha (o script confere e falha se não devolver).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

# caixa de cada personagem na prancha de 1536x1024 (x0, y0, x1, y1) e pontos do fundo cercados pelo personagem
NPCS = {
    "mago": ((408, 50, 552, 236), [(41, 92)]),
    "cavaleiro": ((690, 50, 792, 236), []),
    "ferreiro": ((920, 48, 1064, 236), [(43, 129)]),
    "guerreira": ((1230, 48, 1342, 236), [(14, 72)]),
    "estudioso": ((1376, 44, 1492, 236), []),
    "camponesa": ((392, 246, 514, 407), [(9, 71), (113, 73)]),
    "arqueiro": ((626, 240, 734, 407), []),
    "ancia": ((968, 250, 1068, 407), []),
    "viajante": ((1188, 240, 1300, 407), [(11, 90)]),
    "criada": ((1424, 240, 1524, 407), [(6, 62)]),
}


def thinnest(rgb, bg):
    """A menor opacidade que, sobre o fundo da prancha, ainda devolve exatamente esta cor (tira o halo claro da borda)."""
    d = rgb - bg
    a = float(np.clip(np.where(d < 0, -d / np.maximum(bg, 1), d / np.maximum(255 - bg, 1)).max(), 0.004, 1))
    return a, np.clip(bg + d / a, 0, 255)


def cut(sheet: np.ndarray, box, holes, dark=False):
    x0, y0, x1, y1 = box
    rgb = sheet[y0:y1, x0:x1].astype(float)
    lum = rgb @ [0.299, 0.587, 0.114]
    light = (lum > 168) & (rgb.max(2) - rgb.min(2) < 52)
    # a sombra lilás da prancha, só no chão entre os pés
    floor = np.zeros_like(light)
    floor[-14:] = True
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    light |= floor & (lum > 112) & (r > g + 7) & (b > g + 7) & (abs(r - b) < 45)
    labels, _ = nd.label(light)
    border = set(np.unique(np.r_[labels[0], labels[-1], labels[:, 0], labels[:, -1]])) - {0}
    for hx, hy in holes:
        border.add(labels[hy, hx])
    back = np.isin(labels, list(border))
    # a cor do fundo em volta de cada ponto
    w = nd.gaussian_filter(back.astype(float), 3) + 1e-6
    bg = np.dstack([nd.gaussian_filter(rgb[..., c] * back, 3) / w for c in range(3)])
    # só o maior pedaço (os vizinhos que entram na caixa ficam de fora)
    solid, n = nd.label(~back)
    sizes = nd.sum(~back, solid, range(1, n + 1))
    body = nd.binary_fill_holes(solid == 1 + int(np.argmax(sizes))) & ~back
    alpha = body.astype(float)
    color = rgb.copy()
    edge = body & nd.binary_dilation(~body & back, iterations=2)
    for y, x in zip(*np.nonzero(edge)):
        ys, xs = slice(max(0, y - 2), y + 3), slice(max(0, x - 2), x + 3)
        near = np.where(body[ys, xs], lum[ys, xs], 999)
        i = np.unravel_index(np.argmin(near), near.shape)
        ink = rgb[ys, xs][i]
        d = bg[y, x] - ink
        a = float(np.clip((bg[y, x] - rgb[y, x]) @ d / max(d @ d, 1), 0.02, 1))
        c = (rgb[y, x] - (1 - a) * bg[y, x]) / a
        if c.min() < -1 or c.max() > 256:  # não é só mistura com o fundo: fica como está
            continue
        alpha[y, x], color[y, x] = a, c
    if dark:  # vai sobre fundo escuro: pixel claro na borda é papel da prancha, não personagem
        rim = body & nd.binary_dilation(~body, iterations=3)
        pale = rim & (lum > 105) & (rgb.max(2) - rgb.min(2) < 46)
        # só o que toca o fundo: o que fica para dentro do contorno é do personagem
        for y, x in zip(*np.nonzero(nd.binary_propagation(~body, mask=~body | pale) & body)):
            alpha[y, x], color[y, x] = thinnest(rgb[y, x], bg[y, x])
        # e, no primeiro ponto da borda, o cinza que é só o contorno preto misturado ao papel
        first = body & nd.binary_dilation(~body, np.ones((3, 3))) & (alpha == 1) & (lum > 52) & (rgb.max(2) - rgb.min(2) < 34)
        for y, x in zip(*np.nonzero(first)):
            alpha[y, x], color[y, x] = thinnest(rgb[y, x], bg[y, x])
    a8 = np.round(alpha * 255)
    c8 = np.clip(np.round(color), 0, 255)
    back_on_sheet = c8 * (a8 / 255)[..., None] + bg * (1 - a8 / 255)[..., None]
    err = np.abs(back_on_sheet - rgb)[body].max()
    ys, xs = np.nonzero(a8)
    t, b, l, r = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    out = np.dstack([c8 * (a8 > 0)[..., None], a8]).astype(np.uint8)[t:b, l:r]
    inner = nd.label(light & body)
    return out, err, inner


def main() -> None:
    sheet = np.asarray(Image.open(sys.argv[1]).convert("RGB"))
    assert sheet.shape[:2] == (1024, 1536), sheet.shape
    out = Path(sys.argv[2] if len(sys.argv) > 2 else "public/game/missoes/npcs")
    out.mkdir(parents=True, exist_ok=True)
    for name, (box, holes) in NPCS.items():
        img, err, _ = cut(sheet, box, holes)
        Image.fromarray(img, "RGBA").save(out / f"{name}.png", optimize=True)
        print(f"{name}: {img.shape[1]}x{img.shape[0]}, diferença máxima ao recompor {err:.1f}")
        assert err <= 6, name


if __name__ == "__main__":
    main()
