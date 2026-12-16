"""Quadros novos do herói para o teste de estilo da Etapa 2, montados só com partes das artes oficiais.

Regras (aprovadas pelo usuário em 16/12):
- nada de redesenho: cada pixel de cada quadro novo vem de um pixel de um quadro oficial (ou da espada oficial);
- a cabeça/rosto é sempre a do quadro oficial, só deslocada (nunca girada, nunca redesenhada);
- o único retoque no rosto é o quadro de piscar (olho fechado com a pele e a cor do cílio do próprio rosto);
- giros (braço, espada) usam RotSprite: amplia 8x sem filtro, gira sem filtro e reduz pela cor mais frequente,
  então nenhuma cor nova aparece e não há borrão.

Uso: python3 -I tools/estilo/heroi.py <pasta de saída>
Gera heroi-*.png (um por quadro), heroi-quadros.json (âncora dos pés por quadro) e uma folha de contato.
"""

from __future__ import annotations

import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..")
QUADROS = os.path.join(RAIZ, "public", "game", "protagonista", "quadros")
ESPADA = os.path.join(RAIZ, "public", "game", "equipamentos", "espada.png")

# lado-4: pose em pé, de perfil, virado para a direita (base de todos os quadros de combate)
BASE = "lado-4"
HEAD_ROWS = 48          # linhas 0..47 = cabeça inteira (cabelo, rosto, queixo)
WAIST = 82              # daqui para baixo: quadril e pernas
ARM_POLY = [(18, 59), (31, 58), (34, 64), (35, 73), (35, 81), (21, 81), (18, 72)]
SHOULDER = (26.0, 60.0)  # pivô do braço
FIST = (28.5, 77.0)      # centro do punho na pose oficial
EYE = (40, 46, 27, 37)   # x0, x1, y0, y1 (inclusive): o olho visível (barra de cima + íris)
LASH_ROW = 34
STRIDE = "lado-1"        # passada mais aberta da caminhada oficial
STRIDE_X0 = 18           # em lado-1, à esquerda disto é capa
STRIDE_DX, STRIDE_DY = -2, 1  # encaixe das pernas de lado-1 sob o quadril de lado-4 (borda do quadril e sola)
CAPE_X1 = 17             # em lado-4, abaixo da cintura e à esquerda disto é a ponta da capa

COVER: dict[int, np.ndarray] = {}  # máscara do que a espada e o braço cobrem em cada quadro (para a verificação)
CANVAS = (150, 120)      # quadro grande o bastante para a espada
FEET = (60, 112)         # onde os pés do herói ficam no quadro (âncora)


def load(name: str) -> np.ndarray:
    return np.array(Image.open(os.path.join(QUADROS, f"{name}.png")).convert("RGBA"))


def feet_of(img: np.ndarray) -> tuple[int, int]:
    """Centro dos pés: média x das linhas opacas de baixo e a última linha opaca."""
    ys, xs = np.where(img[..., 3] > 0)
    bottom = ys.max()
    low = xs[ys >= bottom - 3]
    return int(round(low.mean())), int(bottom)


def poly_mask(shape: tuple[int, int], poly: list[tuple[float, float]]) -> np.ndarray:
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon(poly, fill=255)
    return np.array(m) > 0


def rotsprite(img: np.ndarray, angle: float, pivot: tuple[float, float], size: tuple[int, int], at: tuple[float, float]) -> np.ndarray:
    """Gira img (RGBA) em `angle` graus (sentido horário na tela) em torno de `pivot` e põe o pivô em `at` num quadro `size`.
    Amplia 8x sem filtro, gira sem filtro, reduz por cor mais frequente: só cores que já existem."""
    k = 8
    h, w = img.shape[:2]
    big = np.repeat(np.repeat(img, k, axis=0), k, axis=1)
    W, H = size
    out_big = np.zeros((H * k, W * k, 4), np.uint8)
    # para cada pixel de destino ampliado, de onde ele vem (rotação inversa, vizinho mais próximo)
    yy, xx = np.mgrid[0:H * k, 0:W * k].astype(np.float32)
    cx, cy = at[0] * k, at[1] * k
    a = math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)
    dx, dy = xx + 0.5 - cx, yy + 0.5 - cy
    sx = ca * dx + sa * dy + pivot[0] * k
    sy = -sa * dx + ca * dy + pivot[1] * k
    ix, iy = np.floor(sx).astype(int), np.floor(sy).astype(int)
    ok = (ix >= 0) & (iy >= 0) & (ix < w * k) & (iy < h * k)
    out_big[ok] = big[iy[ok], ix[ok]]
    # redução 8x: a cor mais frequente entre os opacos, se mais da metade do bloco for opaca
    blocks = out_big.reshape(H, k, W, k, 4).transpose(0, 2, 1, 3, 4).reshape(H, W, k * k, 4)
    opaque = blocks[..., 3] > 0
    out = np.zeros((H, W, 4), np.uint8)
    keys = (blocks[..., 0].astype(np.int64) << 24) | (blocks[..., 1].astype(np.int64) << 16) | (blocks[..., 2].astype(np.int64) << 8) | blocks[..., 3]
    cnt = opaque.sum(axis=2)
    for y, x in zip(*np.where(cnt > (k * k) // 2)):
        vals, counts = np.unique(keys[y, x][opaque[y, x]], return_counts=True)
        v = int(vals[np.argmax(counts)])
        out[y, x] = ((v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255)
    return out


def over(dst: np.ndarray, src: np.ndarray, ox: int = 0, oy: int = 0) -> None:
    """Cola src por cima de dst (sem mistura: pixel opaco substitui)."""
    h, w = src.shape[:2]
    H, W = dst.shape[:2]
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(W, ox + w), min(H, oy + h)
    if x1 <= x0 or y1 <= y0:
        return
    s = src[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    m = s[..., 3] > 0
    dst[y0:y1, x0:x1][m] = s[m]


def fill_hole(img: np.ndarray, hole: np.ndarray) -> np.ndarray:
    """Tapa o buraco deixado pelo braço com as cores do próprio tronco: cada pixel pega o pixel opaco mais
    próximo fora do buraco na mesma linha, preferindo o lado do tronco (direita)."""
    out = img.copy()
    for y in np.unique(np.where(hole)[0]):
        xs = np.where(hole[y])[0]
        right = xs.max() + 1
        left = xs.min() - 1
        for x in xs:
            src = None
            if right < img.shape[1] and img[y, right, 3] > 0:
                src = img[y, min(img.shape[1] - 1, right + (right - x) % 3)]
            elif left >= 0 and img[y, left, 3] > 0:
                src = img[y, left]
            if src is not None and src[3] > 0:
                out[y, x] = src
            else:
                out[y, x] = 0
    return out


def close_eye(img: np.ndarray, box: tuple[int, int, int, int], lash_row: int) -> np.ndarray:
    """Fecha um olho: dentro de `box` (x0, x1, y0, y1, inclusive) cada pixel do olho (o escuro e a borda dele) vira
    a pele mais próxima na mesma linha, à esquerda ou à direita (mantém a luz e a sombra do próprio rosto), e uma
    linha de cílio com a cor escura do olho atravessa na altura `lash_row`."""
    out = img.copy()
    x0, x1, y0, y1 = box
    lum = img[..., 0] * 0.3 + img[..., 1] * 0.59 + img[..., 2] * 0.11
    eye = np.zeros(img.shape[:2], bool)
    sat = img[..., :3].max(axis=2).astype(int) - img[..., :3].min(axis=2)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            # pupila e pálpebra (escuras) e o branco do olho (claro e sem cor); a pele tem cor forte
            eye[y, x] = img[y, x, 3] > 0 and (lum[y, x] < 150 or sat[y, x] < 45)
    dark = [(y, x) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if lum[y, x] < 60]
    lash = img[dark[len(dark) // 2]].copy()
    for y, x in zip(*np.where(eye)):
        best = None
        for d in range(1, 8):
            for sx in (x - d, x + d):
                if 0 <= sx < img.shape[1] and not eye[y, sx] and img[y, sx, 3] > 0 and lum[y, sx] > 150 and sat[y, sx] >= 45:
                    best = img[y, sx]
                    break
            if best is not None:
                break
        if best is not None:
            out[y, x] = best
    out[lash_row, x0 + 1:x1] = lash
    return out


def blink(img: np.ndarray, dx: int, dy: int) -> np.ndarray:
    """Quadro de piscar do perfil (o único retoque no rosto, aprovado pelo usuário)."""
    x0, x1, y0, y1 = EYE
    return close_eye(img, (x0 + dx, x1 + dx, y0 + dy, y1 + dy), LASH_ROW + dy)


def largest_component(img: np.ndarray) -> np.ndarray:
    lab, n = ndimage.label(img[..., 3] > 0, structure=np.ones((3, 3)))
    if n <= 1:
        return img
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    keep = lab == (1 + int(np.argmax(sizes)))
    return np.where(keep[..., None], img, 0).astype(np.uint8)


class Parts:
    def __init__(self) -> None:
        base = load(BASE)
        self.base = base
        self.arm_mask = poly_mask(base.shape[:2], ARM_POLY) & (base[..., 3] > 0)
        self.arm = np.where(self.arm_mask[..., None], base, 0).astype(np.uint8)
        self.body = fill_hole(np.where(self.arm_mask[..., None], 0, base).astype(np.uint8), self.arm_mask)
        self.feet = feet_of(base)
        # passada (pernas abertas) da caminhada oficial, para o avanço: só as pernas, sem a capa
        st = load(STRIDE)
        legs = st.copy()
        legs[:WAIST] = 0
        legs[:, :STRIDE_X0] = 0
        self.stride_legs = largest_component(legs)
        cape = self.body.copy()
        cape[:WAIST] = 0
        cape[:, CAPE_X1:] = 0
        self.cape_tail = largest_component(cape)
        sw = np.array(Image.open(ESPADA).convert("RGBA"))
        # espada: reduz 2x pela cor mais frequente (mesmo método, sem cor nova)
        self.sword = rotsprite(sw, 0, (0, 0), (sw.shape[1] // 2 + 1, sw.shape[0] // 2 + 1), (0, 0)) if False else self._half(sw)
        ys, xs = np.where(self.sword[..., 3] > 0)
        # eixo da lâmina: do cabo (canto de baixo à esquerda) para a ponta (canto de cima à direita)
        self.grip = (4.0, self.sword.shape[0] - 5.0)
        tip = (xs.max() - 1.0, ys.min() + 1.0)
        self.sword_angle0 = math.degrees(math.atan2(tip[0] - self.grip[0], self.grip[1] - tip[1]))  # 0 = para cima

    @staticmethod
    def _half(img: np.ndarray) -> np.ndarray:
        h, w = img.shape[:2]
        H, W = (h + 1) // 2, (w + 1) // 2
        pad = np.zeros((H * 2, W * 2, 4), np.uint8)
        pad[:h, :w] = img
        out = np.zeros((H, W, 4), np.uint8)
        for y in range(H):
            for x in range(W):
                blk = pad[y * 2:y * 2 + 2, x * 2:x * 2 + 2].reshape(4, 4)
                op = blk[blk[:, 3] > 0]
                if len(op) >= 2:
                    keys, inv, counts = np.unique(op, axis=0, return_inverse=True, return_counts=True)
                    out[y, x] = keys[np.argmax(counts)]
        return out


def pose(p: Parts, *, arm: float, sword: float | None, lean: int = 0, crouch: int = 0, stride: bool = False,
         closed_eye: bool = False, breathe: int = 0) -> tuple[np.ndarray, dict]:
    """Monta um quadro. arm: ângulo do braço (0 = caído ao lado do corpo, + = para a frente);
    sword: direção da lâmina (0 = para cima, + = para a frente/direita, 180 = para baixo) ou None (sem espada);
    lean: tronco para a frente (+) ou para trás (−) em pixels; crouch: abaixa o tronco; breathe: tronco desce 1 px."""
    W, H = CANVAS
    out = np.zeros((H, W, 4), np.uint8)
    fx, fy = p.feet
    ox, oy = FEET[0] - fx, FEET[1] - fy
    body = p.body.copy()
    upper_dy = crouch + breathe
    if stride:
        # pernas da passada oficial sob o quadril; a ponta da capa acompanha o tronco
        over(out, p.cape_tail, ox + lean, oy + upper_dy)
        over(out, p.stride_legs, ox + STRIDE_DX, oy + STRIDE_DY)
    else:
        lower = body.copy()
        lower[:WAIST] = 0
        over(out, lower, ox, oy)
    upper = body.copy()
    upper[WAIST:] = 0
    if closed_eye:
        upper = blink(upper, 0, 0)
    over(out, upper, ox + lean, oy + upper_dy)
    # braço e espada
    sh = (SHOULDER[0] + ox + lean, SHOULDER[1] + oy + upper_dy)
    a = math.radians(arm)
    r = math.hypot(FIST[0] - SHOULDER[0], FIST[1] - SHOULDER[1])
    fist = (sh[0] + r * math.sin(a), sh[1] + r * math.cos(a))
    info = {"fist": [round(fist[0], 1), round(fist[1], 1)], "lean": lean, "dy": upper_dy}
    cover = np.zeros((H, W), bool)
    if sword is not None:
        sw = rotsprite(p.sword, sword - p.sword_angle0, p.grip, (W, H), fist)
        over(out, sw)
        cover |= sw[..., 3] > 0
        info["sword"] = sword
    # o braço oficial está caído (ângulo 0); gira em torno do ombro
    arm_img = rotsprite(p.arm, -arm, SHOULDER, (W, H), sh)
    over(out, arm_img)
    cover |= arm_img[..., 3] > 0
    info["head"] = [ox + lean, oy + upper_dy]
    COVER[id(out)] = cover
    return out, info


SEQUENCES = {
    # respiração em guarda (4 quadros a ~5 fps), espada em guarda
    "guarda": [dict(arm=18, sword=40), dict(arm=18, sword=40, breathe=1), dict(arm=18, sword=40, breathe=1), dict(arm=18, sword=40)],
    "piscar": [dict(arm=18, sword=40, closed_eye=True)],
    # golpe de cima para baixo: ergue a espada por cima do ombro (antecipação), avança, corta descendo pela frente
    # (impacto), acompanha o movimento até embaixo e volta à guarda
    "golpe": [
        dict(arm=-60, sword=-10, lean=-1, crouch=1),
        dict(arm=-135, sword=-40, lean=-2, crouch=2),
        dict(arm=-130, sword=-55, lean=2, crouch=1, stride=True),
        dict(arm=-125, sword=-60, lean=3, crouch=1, stride=True),
        dict(arm=55, sword=55, lean=3, crouch=0, stride=True),
        dict(arm=80, sword=105, lean=3, crouch=0, stride=True),
        dict(arm=40, sword=160, lean=2, crouch=1, stride=True),
        dict(arm=25, sword=110, lean=1, crouch=1),
        dict(arm=18, sword=40),
    ],
}


FRONT = "frente-1"
FRONT_WAIST = 84
FRONT_EYES = [((42, 47, 31, 42), 39), ((56, 61, 31, 42), 39)]
FRONT_CANVAS = (80, 128)
FRONT_FEET = (40, 124)


def front_frames() -> list[tuple[str, np.ndarray]]:
    """Herói de frente, parado em casa: respirando (o tronco desce 1 pixel) e piscando os dois olhos."""
    base = load(FRONT)
    fx, fy = feet_of(base)
    ox, oy = FRONT_FEET[0] - fx, FRONT_FEET[1] - fy
    W, H = FRONT_CANVAS

    def make(breathe: int, closed: bool) -> np.ndarray:
        out = np.zeros((H, W, 4), np.uint8)
        lower = base.copy()
        lower[:FRONT_WAIST] = 0
        upper = base.copy()
        upper[FRONT_WAIST:] = 0
        if closed:
            for box, lash in FRONT_EYES:
                upper = close_eye(upper, box, lash)
        over(out, lower, ox, oy)
        over(out, upper, ox, oy + breathe)
        return out

    return [("casa-0", make(0, False)), ("casa-1", make(1, False)), ("casa-piscar", make(0, True))]


def main(out_dir: str) -> None:
    os.makedirs(out_dir, exist_ok=True)
    p = Parts()
    meta: dict[str, list] = {}
    sheet_rows = []
    for name, seq in SEQUENCES.items():
        frames = []
        meta[name] = []
        for i, kw in enumerate(seq):
            img, info = pose(p, **kw)
            Image.fromarray(img).save(os.path.join(out_dir, f"heroi-{name}-{i}.png"))
            frames.append(img)
            meta[name].append({"file": f"heroi-{name}-{i}.png", "feet": list(FEET), **info})
        sheet_rows.append(frames)
    meta["casa"] = []
    for name, img in front_frames():
        Image.fromarray(img).save(os.path.join(out_dir, f"heroi-{name}.png"))
        meta["casa"].append({"file": f"heroi-{name}.png", "feet": list(FRONT_FEET)})
    with open(os.path.join(out_dir, "heroi-quadros.json"), "w") as f:
        json.dump(meta, f, indent=1)
    W, H = CANVAS
    cols = max(len(r) for r in sheet_rows)
    sheet = Image.new("RGBA", (cols * W, len(sheet_rows) * H), (70, 70, 90, 255))
    for r, frames in enumerate(sheet_rows):
        for c, img in enumerate(frames):
            sheet.alpha_composite(Image.fromarray(img), (c * W, r * H))
    sheet.save(os.path.join(out_dir, "heroi-folha.png"))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/estilo-out")
