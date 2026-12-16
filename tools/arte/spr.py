"""Sprites como grades de texto, carimbo em tela e conferência de paleta."""
from __future__ import annotations

import numpy as np
from PIL import Image

from pal import ALLOWED, C


class Sprite:
    """Imagem RGBA pequena (alpha só 0 ou 255)."""

    def __init__(self, rgb: np.ndarray, mask: np.ndarray):
        self.rgb = rgb  # h x w x 3 uint8
        self.mask = mask  # h x w bool

    @property
    def w(self) -> int:
        return self.rgb.shape[1]

    @property
    def h(self) -> int:
        return self.rgb.shape[0]

    def flip(self) -> "Sprite":
        return Sprite(self.rgb[:, ::-1].copy(), self.mask[:, ::-1].copy())

    def recolor(self, mapping: dict[str, str]) -> "Sprite":
        out = self.rgb.copy()
        for a, b in mapping.items():
            ca, cb = np.array(C[a]), np.array(C[b])
            hit = np.all(self.rgb == ca, axis=2) & self.mask
            out[hit] = cb
        return Sprite(out, self.mask.copy())


def grid(text: str, legend: dict[str, str]) -> Sprite:
    """Lê uma grade: '.' (ou espaço) é transparente; demais letras pela legenda."""
    rows = [r.rstrip() for r in text.split("\n")]
    while rows and not rows[0].strip():
        rows.pop(0)
    while rows and not rows[-1].strip():
        rows.pop()
    # remove indentação comum
    indent = min(len(r) - len(r.lstrip(" ")) for r in rows if r.strip())
    rows = [r[indent:] for r in rows]
    h = len(rows)
    w = max(len(r) for r in rows)
    rgb = np.zeros((h, w, 3), np.uint8)
    mask = np.zeros((h, w), bool)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in ". ":
                continue
            if ch not in legend:
                raise KeyError(f"letra {ch!r} sem cor (linha {y}, coluna {x})")
            rgb[y, x] = C[legend[ch]]
            mask[y, x] = True
    return Sprite(rgb, mask)


class Canvas:
    def __init__(self, w: int, h: int, fill: str | None = None):
        self.rgb = np.zeros((h, w, 3), np.uint8)
        if fill:
            self.rgb[:] = C[fill]
        self.w, self.h = w, h

    def stamp(self, s: Sprite, x: int, y: int) -> None:
        """Cola o sprite com canto superior esquerdo em (x, y)."""
        x0, y0 = max(0, x), max(0, y)
        x1, y1 = min(self.w, x + s.w), min(self.h, y + s.h)
        if x1 <= x0 or y1 <= y0:
            return
        sub = s.rgb[y0 - y : y1 - y, x0 - x : x1 - x]
        m = s.mask[y0 - y : y1 - y, x0 - x : x1 - x]
        region = self.rgb[y0:y1, x0:x1]
        region[m] = sub[m]

    def stamp_feet(self, s: Sprite, cx: int, feet: int) -> None:
        """Cola pelo centro dos pés (base do sprite)."""
        self.stamp(s, cx - s.w // 2, feet - s.h + 1)

    def rect(self, x: int, y: int, w: int, h: int, color: str) -> None:
        x0, y0, x1, y1 = max(0, x), max(0, y), min(self.w, x + w), min(self.h, y + h)
        if x1 > x0 and y1 > y0:
            self.rgb[y0:y1, x0:x1] = C[color]

    def px(self, x: int, y: int, color: str) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rgb[y, x] = C[color]

    def remap_mask(self, mask: np.ndarray, ox: int, oy: int, mapping: dict[str, str]) -> None:
        """Troca cores dentro de uma máscara (sombras sem transparência)."""
        h, w = mask.shape
        for yy in range(h):
            for xx in range(w):
                if not mask[yy, xx]:
                    continue
                X, Y = ox + xx, oy + yy
                if not (0 <= X < self.w and 0 <= Y < self.h):
                    continue
                cur = tuple(int(v) for v in self.rgb[Y, X])
                for a, b in mapping.items():
                    if cur == C[a]:
                        self.rgb[Y, X] = C[b]
                        break

    def image(self) -> Image.Image:
        return Image.fromarray(self.rgb, "RGB")


def off_palette(img: np.ndarray) -> set[tuple[int, int, int]]:
    flat = {tuple(int(v) for v in c) for c in img.reshape(-1, img.shape[-1])[:, :3]}
    return flat - ALLOWED


def zoom(img: Image.Image, k: int) -> Image.Image:
    return img.resize((img.width * k, img.height * k), Image.NEAREST)


def sheet(sprites: list[Sprite], k: int = 8, bg: str = "leaf3", pad: int = 4) -> Image.Image:
    """Folha de conferência: sprites lado a lado, ampliados k vezes."""
    W = sum(s.w for s in sprites) + pad * (len(sprites) + 1)
    H = max(s.h for s in sprites) + pad * 2
    cv = Canvas(W, H, bg)
    x = pad
    for s in sprites:
        cv.stamp(s, x, H - pad - s.h)
        x += s.w + pad
    return zoom(cv.image(), k)


def compose(w: int, h: int, parts: list[tuple[str, int, int, dict[str, str]]]) -> Sprite:
    """Monta um sprite em camadas: cada parte é (grade, x, y, legenda), de trás para a frente."""
    rgb = np.zeros((h, w, 3), np.uint8)
    mask = np.zeros((h, w), bool)
    for text, ox, oy, legend in parts:
        s = grid(text, legend)
        for yy in range(s.h):
            for xx in range(s.w):
                if s.mask[yy, xx]:
                    X, Y = ox + xx, oy + yy
                    if 0 <= X < w and 0 <= Y < h:
                        rgb[Y, X] = s.rgb[yy, xx]
                        mask[Y, X] = True
    return Sprite(rgb, mask)
