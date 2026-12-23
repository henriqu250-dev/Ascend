#!/usr/bin/env python3
"""Recorta a prancha "Master Asset Concept Board" (23/12/2026): pets, espadas, armaduras, mercador e loja.

Uso: python3 tools/arte/prancha-itens.py <prancha.jpg> [saída=public/game]

Só separa cada desenho do fundo claro e da sombra do chão: nada é redesenhado, recolorido ou redimensionado. Na borda, onde a
prancha mistura o desenho com o fundo, a mistura vira transparência (posta de volta sobre o fundo, devolve a prancha). O suporte
das espadas, os pés do manequim e o rosto liso dele ficam de fora por contornos desenhados à mão, em pixels da prancha.
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

SIZE = (2576, 1449)

# caixa na prancha e pontos de fundo cercados pelo desenho
PETS = {
    "dragao": (62, 196, 335, 452), "raposa": (316, 196, 512, 452), "lobo": (505, 200, 702, 450), "gato": (706, 206, 886, 450),
    "coruja": (880, 228, 1030, 450), "slime": (1036, 268, 1200, 450), "coelho": (1206, 196, 1360, 450), "golem": (1354, 208, 1532, 450),
    "fenix": (1524, 198, 1682, 452), "grifo": (1664, 216, 1868, 452), "ourico": (1860, 248, 2042, 450), "treant": (2024, 186, 2186, 450),
    "pinguim": (2188, 244, 2336, 452), "tartaruga": (2334, 280, 2512, 452),
}
OTHERS = {"mercador": (1732, 1070, 1950, 1372), "barraca": (2008, 1060, 2470, 1374)}


def background(rgb):
    """O fundo da prancha em cada ponto: o degradê creme, medido onde não há desenho."""
    small = cv2.resize(rgb, None, fx=0.125, fy=0.125, interpolation=cv2.INTER_AREA).astype(np.float32)
    ok = (small.min(2) > 205) & (np.ptp(small, axis=2) < 26)
    w = cv2.GaussianBlur(ok.astype(np.float32), (0, 0), 9) + 1e-4
    bg = np.dstack([cv2.GaussianBlur(small[..., c] * ok, (0, 0), 9) / w for c in range(3)])
    return cv2.resize(bg, (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_CUBIC)


HOLES = {"mercador": [(1782, 1252)], "gato": [(840, 345)], "coruja": [(953, 423)], "fenix": [(1594, 421)], "grifo": [(1738, 419)], "sombra": [(1501 - 107 + 42, 562 + 257), (1501 - 107 + 173, 562 + 258)], "magico": [(2137 - 107 + 37, 562 + 257), (2137 - 107 + 175, 562 + 257)], "ferro": [(854 - 107 + 73, 562 + 156)], "barraca": [(2144, 1217), (2409, 1303), (2390, 1306), (2420, 1314)]}
# cristais e lâminas claras com contorno falhado: corpo, e não brilho (na caixa de cada um)
SOLID = {
    "espada-relampago": [[(52, 127), (58, 118), (75, 100), (80, 80), (95, 65), (108, 40), (149, 8), (140, 50), (124, 75), (108, 92), (106, 118), (84, 128), (80, 150), (60, 158), (52, 150)]],
    "espada-elemental": [[(48, 128), (60, 110), (92, 70), (112, 32), (145, 6), (142, 40), (125, 70), (106, 95), (88, 125), (76, 160), (62, 160), (46, 150)]],
    "espada-celestial": [[(50, 130), (62, 112), (98, 55), (110, 32), (143, 6), (138, 50), (116, 90), (98, 118), (84, 158), (70, 165), (50, 150)]],
    "celestial": [[(8, 141), (30, 151), (56, 160), (60, 178), (14, 174)], [(213, 141), (190, 151), (166, 160), (160, 178), (206, 174)], [(14, 210), (36, 222), (36, 244), (14, 244)], [(207, 210), (186, 222), (186, 244), (207, 244)]],
}
# as armaduras, inteiras: o centro do manequim na prancha
SETS = {"tecido": 206, "couro": 423, "cacador": 639, "ferro": 854, "aco": 1070, "paladino": 1287, "sombra": 1501, "druida": 1712, "gelido": 1920, "magico": 2137, "celestial": 2371}
ARMORS = {k: (x - 113, 562, x + 113, 938) for k, x in SETS.items()}

# cada espada: o canto da caixa (166 x 270), o contorno do suporte (fica de fora), onde a mão segura e a ponta
SWORDS = {
    "madeira": ((76, 1112), [(33, 212), (47, 187), (53, 178), (57, 179), (72, 188), (80, 184), (166, 184), (166, 270), (0, 270), (0, 240), (22, 228)], (37, 193), (149, 12)),
    "ferro": ((210, 1112), [(30, 211), (50, 184), (55, 181), (56, 195), (61, 195), (61, 181), (80, 189), (88, 180), (166, 180), (166, 270), (0, 270), (0, 236), (18, 230), (30, 222)], (38, 194), (148, 12)),
    "aco": ((338, 1105), [(31, 216), (48, 191), (54, 187), (56, 207), (61, 207), (62, 187), (80, 197), (88, 190), (166, 190), (166, 270), (0, 270), (0, 242), (18, 239), (31, 228)], (36, 203), (154, 10)),
    "elfica": ((466, 1102), [(30, 240), (33, 222), (50, 188), (58, 184), (64, 195), (65, 209), (72, 209), (76, 190), (166, 190), (166, 270), (0, 270), (0, 244), (20, 243)], (37, 202), (136, 10)),
    "cavaleiro": ((598, 1105), [(27, 232), (27, 214), (45, 186), (50, 182), (57, 181), (73, 196), (97, 182), (166, 182), (166, 270), (0, 270), (0, 240), (16, 239)], (33, 201), (151, 8)),
    "runica": ((732, 1102), [(28, 232), (26, 216), (44, 191), (49, 187), (55, 187), (66, 203), (80, 201), (98, 184), (166, 180), (166, 270), (0, 270), (0, 244), (12, 243)], (33, 205), (152, 9)),
    "gelida": ((862, 1105), [(31, 232), (31, 216), (44, 191), (48, 184), (54, 183), (66, 191), (92, 189), (96, 180), (166, 180), (166, 270), (0, 270), (0, 241), (14, 240)], (36, 203), (143, 6)),
    "vulcanica": ((990, 1098), [(30, 235), (27, 218), (43, 193), (50, 188), (56, 189), (66, 204), (80, 202), (97, 180), (166, 176), (166, 270), (0, 270), (0, 246), (12, 246)], (33, 207), (135, 10)),
    "relampago": ((1120, 1105), [(30, 232), (28, 218), (43, 194), (50, 184), (56, 181), (66, 200), (80, 196), (104, 170), (166, 170), (166, 270), (0, 270), (0, 0), (60, 0), (60, 80), (4, 80), (4, 244), (10, 244)], (33, 206), (149, 7)),
    "elemental": ((1260, 1105), [(25, 234), (24, 218), (40, 190), (46, 182), (54, 181), (67, 195), (92, 189), (96, 180), (166, 180), (166, 270), (0, 270), (0, 240), (12, 238)], (30, 204), (145, 6)),
    "celestial": ((1390, 1105), [(32, 234), (31, 218), (46, 188), (49, 181), (56, 180), (66, 185), (70, 194), (65, 206), (84, 206), (100, 191), (166, 185), (166, 270), (0, 270), (0, 242), (16, 241)], (36, 202), (144, 6)),
}


def mirror(polygon, axis=107):
    return [(2 * axis - x, y) for x, y in polygon]


# onde cada conjunto se divide em elmo, armadura e botas, em pixels da caixa menos 6 (o manequim fica no meio, x = 107)
HELMS = {
    "tecido": [(38, 0), (38, 143), (52, 157), (75, 163), (107, 171), (140, 163), (162, 157), (177, 143), (177, 0)],
    "couro": [(45, 0), (45, 159), (170, 159), (170, 0)],
    "cacador": [(40, 0), (40, 146), (60, 150), (76, 148), (80, 158), (134, 158), (138, 148), (155, 150), (175, 146), (175, 0)],
    "ferro": [(40, 0), (40, 146), (60, 150), (76, 148), (80, 158), (134, 158), (138, 148), (155, 150), (175, 146), (175, 0)],
    "aco": [(45, 0), (45, 128), (61, 136), (66, 148), (85, 158), (107, 166), (130, 158), (149, 148), (154, 136), (170, 128), (170, 0)],
    "paladino": [(30, 0), (30, 122), (57, 122), (59, 141), (72, 151), (96, 166), (107, 174), (119, 166), (142, 151), (155, 141), (157, 122), (184, 122), (184, 0)],
    "sombra": [(36, 0), (36, 140), (45, 152), (58, 161), (85, 171), (107, 177), (130, 171), (158, 161), (168, 152), (178, 140), (178, 0)],
    "druida": [(10, 0), (10, 108), (36, 126), (54, 128), (55, 143), (66, 158), (84, 171), (107, 171), (129, 171), (148, 158), (160, 143), (161, 128), (178, 126), (204, 108), (204, 0)],
    "gelido": [(30, 0), (30, 124), (58, 124), (61, 140), (75, 152), (97, 167), (108, 175), (119, 167), (141, 152), (155, 140), (157, 124), (186, 124), (186, 0)],
    "magico": [(30, 0), (30, 122), (57, 122), (60, 138), (73, 150), (98, 167), (108, 174), (119, 167), (142, 150), (156, 138), (158, 122), (186, 122), (186, 0)],
    "celestial": [(20, 0), (20, 120), (53, 122), (56, 137), (70, 151), (94, 166), (104, 174), (115, 166), (138, 151), (153, 137), (156, 122), (185, 120), (185, 0)],
}
FLAT = lambda y: [(38, y), (106, y), (106, 374), (38, 374)]
BOOTS = {
    "tecido": FLAT(320), "couro": FLAT(317), "cacador": FLAT(317), "ferro": FLAT(317),
    "aco": [(44, 296), (84, 296), (88, 300), (106, 300), (106, 374), (38, 374)],
    "paladino": [(60, 329), (84, 329), (96, 337), (104, 345), (104, 374), (38, 374), (40, 345), (56, 337)],
    "sombra": [(52, 298), (86, 298), (88, 326), (100, 333), (106, 374), (38, 374), (48, 345), (50, 320)],
    "druida": [(60, 304), (78, 300), (92, 312), (100, 322), (106, 374), (38, 374), (46, 330), (52, 306)],
    "gelido": [(55, 298), (88, 298), (90, 318), (102, 330), (106, 374), (38, 374), (48, 320)],
    "magico": [(61, 296), (88, 296), (90, 326), (104, 340), (106, 374), (40, 374), (52, 342), (61, 330)],
    "celestial": [(57, 331), (82, 331), (93, 338), (103, 345), (103, 374), (36, 374), (42, 348), (52, 340)],
}
AXIS = {"celestial": 104.5}
OPEN = ("tecido", "couro", "cacador", "ferro")


class Board:
    def __init__(self, path):
        self.rgb = np.asarray(Image.open(path).convert("RGB"))
        assert self.rgb.shape[1::-1] == SIZE, self.rgb.shape
        self.bg = background(self.rgb)

    def outside(self, box, holes=(), keep=()):
        """O que é papel ou sombra do chão, ligado à borda da caixa (ou a um dos furos)."""
        x0, y0, x1, y1 = box
        a = self.rgb[y0:y1, x0:x1].astype(np.float32)
        b = self.bg[y0:y1, x0:x1]
        d = a - b
        dark = -d.mean(2)  # quanto escureceu
        hue = np.abs(d - d.mean(2, keepdims=True)).max(2)  # e quanto mudou de cor
        # papel: quase igual ao fundo. sombra do chão: mais escura, mesma cor, só embaixo
        # (o JPEG suja o papel em volta dos contornos: claro e quase sem cor ainda é papel)
        paper = (np.abs(d).max(2) < 15) | ((d.mean(2) > -34) & (hue < 12) & (a.min(2) > 176))
        floor = np.zeros(paper.shape, bool)
        floor[int(paper.shape[0] * 0.78):] = True
        shade = floor & (dark > 0) & (dark < 62) & (hue < 13)
        free = (paper | shade).astype(np.uint8)
        for k in keep:
            free[tuple(slice(p, q) for p, q in k)] = 0
        n, lab = cv2.connectedComponents(free, connectivity=4)
        good = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
        for hx, hy in holes:
            v = lab[hy - y0, hx - x0]
            assert v, f"furo em cima do desenho: {hx},{hy}"
            good.add(v)
        out = np.isin(lab, list(good))
        # pedaços soltos: vizinho cortado pela caixa e sujeira do JPEG saem; brilhos e folhas da arte ficam
        n, lab2, stats, _ = cv2.connectedComponentsWithStats((~out).astype(np.uint8), connectivity=8)
        h, w = out.shape
        big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        for i in range(1, n):
            x, y, ww, hh, area = stats[i]
            touches = x == 0 or y == 0 or x + ww == w or y + hh == h
            if i != big and (touches or area < 14 or (area < 60 and y > h * 0.82)):
                out[lab2 == i] = True
        return out, lab, free

    def matte(self, box, out, mask=None, rim=3, solid=()):
        """RGBA do que não é `out`: a borda mais fina que devolve a prancha."""
        x0, y0, x1, y1 = box
        a = self.rgb[y0:y1, x0:x1].astype(np.float32)
        b = self.bg[y0:y1, x0:x1]
        body = ~out
        alpha = body.astype(np.float32)
        color = a.copy()
        near = cv2.dilate(out.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=rim).astype(bool) & body
        d = a - b
        lum = a.mean(2)
        # brilho mágico em volta (claro, sem contorno, ligado ao papel): fica com a cor que tem, e some onde vira papel
        pale = body & (lum > b.mean(2) - 52)
        for p in solid:
            pale &= shape((x1 - x0, y1 - y0), p) < 0.5
        n, lab = cv2.connectedComponents((out | pale).astype(np.uint8), connectivity=4)
        glow = pale & np.isin(lab, np.unique(lab[out])) & (cv2.distanceTransform(body.astype(np.uint8), cv2.DIST_L2, 3) < 42)
        thin = np.clip(np.where(d < 0, -d / np.maximum(b, 1), d / np.maximum(255 - b, 1)).max(2), 0.004, 1)
        # contorno escuro: a opacidade é o quanto ele já escureceu o papel em direção à tinta mais escura em volta
        ink = cv2.erode(np.where(body, lum, 999).astype(np.float32), np.ones((5, 5), np.uint8))
        bl = b.mean(2)
        mix = np.clip((bl - lum) / np.maximum(bl - ink, 1), 0, 1)
        al = np.where(ink < 120, np.maximum(mix, thin), 1)
        edge = near & (al < 0.995)
        alpha[edge] = al[edge]
        color[edge] = np.clip(b[edge] + d[edge] / alpha[edge][:, None], 0, 255)
        k = np.clip((np.abs(d).max(2) - 12) / 34, 0, 1)
        # (colado num contorno escuro e sem cor própria, é a sujeira do JPEG: vale o cálculo do contorno)
        dirt = (ink < 118) & (np.abs(d - d.mean(2, keepdims=True)).max(2) < 20)
        light = glow & ~dirt
        alpha[light] = (k * k * (3 - 2 * k))[light]
        color[light] = a[light]
        alpha[glow & dirt & (d.mean(2) > -8)] = 0
        if mask is not None:
            alpha *= mask
        a8 = np.round(alpha * 255).astype(np.uint8)
        return np.dstack([np.round(color).astype(np.uint8) * (a8 > 0)[..., None], a8])


def crop(img):
    ys, xs = np.nonzero(img[..., 3] > 6)
    return img[ys.min(): ys.max() + 1, xs.min(): xs.max() + 1], int(xs.min()), int(ys.min())


SS = 8


def shape(size, polygon):
    """Um contorno desenhado à mão, com borda suave (0 a 1)."""
    w, h = size
    m = np.zeros((h * SS, w * SS), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(polygon, float) * SS).astype(np.int32)], 255)
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def whole(board, name, box):
    out, _, _ = board.outside(box, HOLES.get(name, ()))
    return board.matte(box, out, solid=SOLID.get(name, ()))


def sword(board, name):
    (x, y), stand, grip, tip = SWORDS[name]
    box = (x, y, x + 166, y + 270)
    out, _, _ = board.outside(box)
    img = board.matte(box, out, mask=1 - shape((166, 270), stand), solid=SOLID.get(f"espada-{name}", ()))
    # o que sobrou solto do suporte
    n, lab, st, _ = cv2.connectedComponentsWithStats((img[..., 3] > 40).astype(np.uint8), connectivity=8)
    keep = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    for i in range(1, n):
        if i != keep and (st[i][1] > 165 or st[i][4] < 12):
            img[lab == i] = 0
    im, l, t = crop(img)
    return im, (grip[0] - l, grip[1] - t), (tip[0] - l, tip[1] - t)


def armor(board, name):
    """O conjunto separado em elmo, armadura e botas, cada um no lugar que tem no manequim; e a abertura do rosto."""
    box = ARMORS[name]
    img = whole(board, name, box)
    size = (box[2] - box[0], box[3] - box[1])
    at = lambda p: [(x + 6, y) for x, y in p]
    helm = shape(size, at(HELMS[name]))
    boots = np.maximum(shape(size, at(BOOTS[name])), shape(size, at(mirror(BOOTS[name], AXIS.get(name, 107)))))
    face = np.zeros(helm.shape, np.float32)
    if name in OPEN:
        # a pele lisa do manequim: sai do elmo, e o rosto do herói aparece por ali
        rgb = img[..., :3].astype(int)
        skin = (rgb[..., 0] > 150) & (rgb[..., 0] - rgb[..., 2] > 42) & (rgb[..., 0] - rgb[..., 2] < 95) & (rgb[..., 1] > 120) & (img[..., 3] > 200)
        skin[:70] = skin[165:] = False
        n, lab = cv2.connectedComponents(cv2.erode(skin.astype(np.uint8), np.ones((3, 3), np.uint8)), connectivity=4)
        ys, xs = np.nonzero(lab == lab[118, 113])
        hull = cv2.convexHull(np.stack([xs, ys], 1).astype(np.int32))[:, 0]
        blob = cv2.GaussianBlur(cv2.dilate((shape(size, hull) > 0.5).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 3)
        face = cv2.GaussianBlur((blob > 0.5).astype(np.float32), (0, 0), 0.7)
    part = lambda m: np.dstack([img[..., :3] * (img[..., 3:] * m[..., None] > 1), np.round(img[..., 3] * m).astype(np.uint8)]).astype(np.uint8)
    parts = {"elmo": part(helm * (1 - face)), "corpo": part((1 - helm) * (1 - boots)), "botas": part(boots)}
    for img in parts.values():  # lascas do vizinho na linha do corte
        n, lab, st, _ = cv2.connectedComponentsWithStats((img[..., 3] > 0).astype(np.uint8), connectivity=8)
        for i in range(1, n):
            if st[i][4] < 60 and not (img is parts["elmo"] and st[i][1] < 90):
                img[lab == i] = 0
    return parts, face


# o elmo veste a cabeça do herói: escala do elmo e do corpo em relação ao desenho do herói de frente (135 x 224)
HEAD_SCALE = 0.75
CHIN = ((113, 158), (64, 102.5))
HERO_HEAD = [(0, 0), (135, 0), (135, 86), (112, 92), (95, 93), (84, 98), (74, 101.5), (64, 102.5), (52, 101.5), (42, 97), (33, 93), (0, 92)]


def main():
    board = Board(sys.argv[1])
    root = Path(sys.argv[2] if len(sys.argv) > 2 else "public/game")

    def save(folder, name, img):
        (root / folder).mkdir(parents=True, exist_ok=True)
        Image.fromarray(img, "RGBA").save(root / folder / f"{name}.png", optimize=True)
        return img.shape[1], img.shape[0]

    lines = ["  pets: {"]
    for name, box in PETS.items():
        w, h = save("companheiros", name, crop(whole(board, name, box))[0])
        lines.append(f"    {name}: {{ w: {w}, h: {h} }},")
    lines += ["  },", "  espadas: {"]
    for name in SWORDS:
        img, grip, tip = sword(board, name)
        w, h = save("espadas", name, img)
        lines.append(f"    {name}: {{ w: {w}, h: {h}, grip: [{grip[0]}, {grip[1]}], tip: [{tip[0]}, {tip[1]}] }},")
    lines += ["  },", "  armaduras: {"]
    hero = np.asarray(Image.open(root / "combate/heroi-frente.png").convert("RGBA")) if (root / "combate/heroi-frente.png").exists() else np.asarray(Image.open("public/game/combate/heroi-frente.png").convert("RGBA"))
    for name in ARMORS:
        parts, face = armor(board, name)
        row = []
        for part, img in parts.items():
            im, x, y = crop(img)
            w, h = save("armaduras", f"{name}-{part}", im)
            row.append(f"{part}: {{ x: {x}, y: {y}, w: {w}, h: {h} }}")
        if face.max() > 0:
            # o rosto do herói, do desenho oficial dele, só no formato da abertura
            (ax, ay), (hx, hy) = CHIN
            k = HEAD_SCALE
            m = cv2.warpAffine(face, np.float32([[k, 0, hx - ax * k], [0, k, hy - ay * k]]), (hero.shape[1], hero.shape[0]))
            f = hero.copy()
            f[..., 3] = np.round(f[..., 3] * m).astype(np.uint8)
            im, x, y = crop(f)
            w, h = save("armaduras", f"{name}-rosto", im)
            row.append(f"rosto: {{ x: {x}, y: {y}, w: {w}, h: {h} }}")
        lines.append(f"    {name}: {{ {', '.join(row)} }},")
    # a túnica do herói como item: o desenho oficial dele, sem a cabeça
    neck = 1 - shape((hero.shape[1], hero.shape[0]), HERO_HEAD)
    tunic = hero.copy()
    tunic[..., 3] = np.round(tunic[..., 3] * neck).astype(np.uint8)
    save("armaduras", "heroi-corpo", crop(tunic)[0])
    lines += ["  },"]
    for name, box in OTHERS.items():
        w, h = save("loja", name, crop(whole(board, name, box))[0])
        lines.append(f"  {name}: {{ w: {w}, h: {h} }},")
    text = "// Gerado por tools/arte/prancha-itens.py: o tamanho de cada recorte da prancha de 23/12/2026 e onde ele encaixa. Não editar.\n// Armaduras: canto e tamanho na caixa do manequim (226 x 376). Rosto: no desenho do herói de frente. Espadas: onde a mão segura e a ponta.\nexport const PRANCHA = {\n" + "\n".join(lines) + "\n} as const;\n"
    out = Path("src/features/game/itens-arte/prancha.manifest.ts") if len(sys.argv) < 3 else root / "prancha.manifest.ts"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text)
    print(text)


if __name__ == "__main__":
    main()
