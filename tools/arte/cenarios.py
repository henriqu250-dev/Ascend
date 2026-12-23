#!/usr/bin/env python3
"""Separa o primeiro plano dos cenários oficiais (plantas, pedras, cercas) para os personagens passarem por trás dele.

Uso: python3 tools/arte/cenarios.py

Só há transparência: cada pixel visível é o do arquivo oficial, na mesma posição, e o script confere. Os arquivos oficiais
não são tocados; o recorte vai ao lado deles, com "-frente" no nome.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

GAME = Path("public/game")


def region(shape, polygons):
    m = Image.new("L", (shape[1], shape[0]))
    for p in polygons:
        ImageDraw.Draw(m).polygon(p, fill=255)
    return np.asarray(m) > 0


def campo(rgb):
    """Pedras roxas e folhas escuras das bordas de baixo; o capim claro e a terra ficam no chão."""
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    area = region(rgb.shape, [
        [(0, 715), (60, 715), (140, 765), (225, 810), (250, 845), (340, 830), (340, 940), (0, 940)],
        [(462, 860), (520, 850), (615, 845), (615, 940), (462, 940)],
        [(680, 885), (820, 885), (820, 940), (680, 940)],
        [(1100, 880), (1260, 860), (1260, 940), (1100, 940)],
        [(1340, 880), (1400, 870), (1470, 860), (1500, 815), (1560, 780), (1620, 755), (1671, 740), (1671, 940), (1340, 940)],
    ])
    # no meio, só a folha escura da frente: o capim em volta é chão
    x = np.arange(rgb.shape[1])
    middle = (x > 345) & (x < 1335)
    return area & (((b > r + 4) & (lum < np.where(middle, 92, 128))) | (lum < 42)), 60


def vila(rgb):
    """Cercas, arbustos e flores da frente; as pedras do calçamento ficam no chão."""
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    area = region(rgb.shape, [
        [(0, 750), (60, 740), (130, 745), (160, 780), (172, 800), (215, 806), (262, 808), (280, 800), (330, 780), (350, 822), (392, 832), (436, 862), (478, 905), (500, 940), (0, 940)],
        [(1300, 905), (1350, 872), (1390, 836), (1440, 830), (1440, 790), (1500, 790), (1550, 780), (1570, 740), (1620, 690), (1671, 680), (1671, 940), (1270, 940)],
    ])
    floor = ((r > g + 4) & (b > g - 12)) | ((lum > 135) & (r > g + 18) & (b > 95))
    # a madeira tem a cor do calçamento: a cerca vai pelo contorno
    fence = region(rgb.shape, [
        [(15, 798), (40, 790), (68, 797), (68, 822), (177, 843), (177, 813), (205, 804), (228, 813), (228, 846), (302, 864), (302, 832), (330, 821), (354, 831), (354, 940), (0, 940), (0, 832), (15, 832)],
        [(1445, 800), (1470, 793), (1494, 800), (1494, 823), (1636, 818), (1636, 797), (1671, 790), (1671, 940), (1445, 940)],
    ])
    return fence | (area & ~floor), 90


def cut(name, pick):
    file = GAME / name
    rgb = np.asarray(Image.open(file).convert("RGB"))
    body, small = pick(rgb)
    body = nd.binary_opening(nd.binary_closing(np.pad(body, 8, mode="edge"), iterations=3), iterations=1)[8:-8, 8:-8]
    # furos pequenos (flores, brilho das pedras) são do objeto; pedacinhos soltos são do chão
    holes, n = nd.label(~body)
    sizes = nd.sum(~body, holes, range(1, n + 1))
    body |= np.isin(holes, 1 + np.flatnonzero(sizes < 2600))
    parts, n = nd.label(body)
    sizes = nd.sum(body, parts, range(1, n + 1))
    body = np.isin(parts, 1 + np.flatnonzero(sizes > small * 10))
    alpha = np.clip(nd.gaussian_filter(body.astype(float), 0.7) * 1.25, 0, 1)
    alpha[~nd.binary_dilation(body)] = 0
    out = np.dstack([rgb, (alpha * 255).round().astype(np.uint8)])
    out[out[..., 3] == 0] = 0
    seen = out[..., 3] > 0
    assert (out[seen][:, :3] == rgb[seen]).all() and 0.01 < seen.mean() < 0.2, name
    dest = file.with_name(file.stem + "-frente.png")
    Image.fromarray(out, "RGBA").save(dest)
    print(dest, f"{dest.stat().st_size // 1024} KB, {seen.mean():.1%} da arte")


cut("combate/campo.png", campo)
cut("missoes/vila.png", vila)
