"""Motor de pixel art do teste de estilo da Etapa 2 (16/12/2026). Fora do app: gera imagens.

Tudo é desenhado numa tela indexada na paleta oficial do ASCEND (src/features/game/pixel/official.ts), pixel a
pixel, sem suavização. Cada objeto é um "material" (uma rampa de cores do escuro ao claro) e um campo de luz
(número contínuo por pixel). O campo vira cor da rampa com pontilhado ordenado (Bayer 4×4, preso à grade do mundo,
então os padrões de objetos vizinhos combinam). Contornos seletivos escurecem a borda do lado da sombra.
"""
from __future__ import annotations

import math

import numpy as np
from PIL import Image, ImageDraw

RAMPS_HEX = {
    "ink": ["#2a1d2e"],
    "skin": ["#6e3a3a", "#b8664e", "#e89c74", "#f8cca4", "#fff0dc"],
    "hair": ["#3c2228", "#66382c", "#94573a", "#c07c4c"],
    "leaf": ["#1d3a3a", "#26573f", "#357a44", "#5a9e46", "#94c454", "#d0e47a"],
    "dirt": ["#4e2c2c", "#82503a", "#b07c50", "#d8aa6c", "#f2d698"],
    "wood": ["#3a2228", "#643a2c", "#925a36", "#bc8248"],
    "stone": ["#2c2a40", "#474861", "#6b7088", "#969cb0", "#c6cbd8"],
    "sky": ["#2c3e7a", "#3a64b0", "#5592d4", "#8cc2ea", "#cdeef8"],
    "red": ["#4c1a30", "#8e2638", "#cc4440", "#ee7c5c"],
    "gold": ["#6e3e1c", "#b0702a", "#e0aa3c", "#f8dc6e", "#fff7c4"],
    "purp": ["#241a3c", "#3e2c66", "#6a4a9c", "#a684d0"],
    "rot": ["#2a3a2e", "#46583e", "#6e7c52", "#9aa470"],
    "bone": ["#6a5e58", "#a69a86", "#d6ccb4", "#f4eee0"],
    "paper": ["#c8a878", "#e8d4a8", "#f8eccc"],
    "white": ["#ffffff"],
    "dusk": ["#5a2f6e", "#9a4682", "#d8667e", "#f6a77a"],
}

NAMES: list[str] = []
RGB: list[tuple[int, int, int]] = []
for ramp, hexes in RAMPS_HEX.items():
    for i, h in enumerate(hexes):
        NAMES.append(ramp if len(hexes) == 1 else f"{ramp}{i}")
        RGB.append(tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)))
IDX = {n: i for i, n in enumerate(NAMES)}
PAL = np.array(RGB, dtype=np.uint8)

# Materiais: rampas do escuro ao claro, cruzando famílias da paleta onde a luz do entardecer pede
MAT = {
    "ceu": ["purp0", "purp1", "purp2", "dusk0", "dusk1", "dusk2", "dusk3", "gold3", "gold4", "white"],
    "nuvem": ["purp1", "purp2", "dusk0", "dusk1", "dusk2", "dusk3", "gold3", "gold4"],
    "serra_longe": ["purp1", "purp2", "dusk0", "dusk1", "dusk2", "dusk3"],
    "serra_perto": ["ink", "purp0", "purp1", "dusk0", "purp2", "dusk1", "dusk2"],
    "mata": ["ink", "purp0", "leaf0", "purp1", "rot0", "leaf1", "dusk0", "dusk1"],
    "folha": ["ink", "purp0", "leaf0", "rot0", "leaf1", "rot1", "leaf2", "leaf3", "leaf4", "gold3"],
    "folha_sombra": ["ink", "purp0", "leaf0", "leaf1", "leaf2", "leaf3"],
    "tronco": ["ink", "wood0", "hair0", "wood1", "hair1", "wood2", "hair2", "wood3", "dirt3"],
    "madeira": ["ink", "wood0", "wood1", "hair1", "wood2", "hair2", "wood3", "dirt3", "dirt4"],
    "pedra": ["ink", "purp0", "stone0", "stone1", "purp1", "stone2", "stone3", "bone1", "stone4", "bone2"],
    "reboco": ["purp0", "purp1", "dusk0", "stone2", "bone0", "bone1", "paper0", "bone2", "paper1", "paper2"],
    "telhado": ["ink", "purp0", "red0", "purp1", "dusk0", "red1", "dusk1", "red2", "dusk2", "dusk3"],
    "chao": ["ink", "purp0", "purp1", "dusk0", "dirt0", "dirt1", "dirt2", "dirt3", "dirt4", "gold4"],
    "calcada": ["ink", "purp0", "purp1", "stone1", "stone2", "bone0", "bone1", "dirt3", "dirt4", "gold4"],
    "grama": ["ink", "leaf0", "purp1", "leaf1", "rot1", "leaf2", "leaf3", "leaf4", "gold3", "leaf5"],
    "fogo": ["red0", "red1", "red2", "red3", "gold2", "gold3", "gold4", "white"],
    "luz": ["gold1", "gold2", "gold3", "gold4", "white"],
    "vidro": ["wood0", "gold0", "gold1", "gold2", "gold3", "gold4", "white"],
    "metal": ["ink", "purp0", "stone0", "stone1", "stone2", "stone3", "stone4"],
    "tecido_vermelho": ["ink", "red0", "red1", "red2", "red3", "dusk3", "gold3"],
    "parede": ["purp0", "wood0", "dirt0", "wood1", "dirt1", "wood2", "dirt2", "paper0", "dirt3", "paper1", "paper2"],
    "piso": ["ink", "wood0", "wood1", "hair1", "wood2", "hair2", "wood3", "dirt3", "gold3", "gold4"],
}

BAYER4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=float) / 16.0 + 1 / 32


def bayer(h: int, w: int, ox: int = 0, oy: int = 0) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w]
    return BAYER4[(yy + oy) % 4, (xx + ox) % 4]


class Canvas:
    """Tela indexada: -1 = transparente, senão o índice na paleta."""

    def __init__(self, w: int, h: int, ox: int = 0, oy: int = 0):
        self.w, self.h = w, h
        self.ox, self.oy = ox, oy  # posição desta tela no mundo (para o pontilhado casar)
        self.idx = np.full((h, w), -1, dtype=np.int16)
        self.yy, self.xx = np.mgrid[0:h, 0:w]

    # ---------- máscaras ----------
    def poly(self, pts) -> np.ndarray:
        im = Image.new("L", (self.w, self.h), 0)
        ImageDraw.Draw(im).polygon([(float(x), float(y)) for x, y in pts], fill=255)
        return np.asarray(im) > 0

    def ellipse(self, cx: float, cy: float, rx: float, ry: float) -> np.ndarray:
        return ((self.xx + 0.5 - cx) / rx) ** 2 + ((self.yy + 0.5 - cy) / ry) ** 2 <= 1.0

    def rect(self, x0: float, y0: float, x1: float, y1: float) -> np.ndarray:
        return (self.xx >= x0) & (self.xx < x1) & (self.yy >= y0) & (self.yy < y1)

    # ---------- pintura ----------
    def fill(self, mask: np.ndarray, color: str) -> None:
        self.idx[mask] = IDX[color]

    def shade(self, mask: np.ndarray, material: str, level, dither: float = 0.35) -> None:
        """Pinta `mask` com a rampa `material`; `level` (0 = mais escuro) vira cor com pontilhado ordenado.

        `dither` é a largura da faixa pontilhada entre duas cores (0,35 = faixas limpas com uma transição curta,
        como pixel art feita à mão; 1 = pontilhado o tempo todo)."""
        ramp = MAT[material]
        lv = np.broadcast_to(np.asarray(level, dtype=float), (self.h, self.w))
        t = bayer(self.h, self.w, self.ox, self.oy)
        pos = np.floor(lv + (t - 0.5) * dither + 0.5).astype(int)
        pos = np.clip(pos, 0, len(ramp) - 1)
        lut = np.array([IDX[c] for c in ramp], dtype=np.int16)
        self.idx[mask] = lut[pos[mask]]

    def outline(self, mask: np.ndarray, color: str, where: np.ndarray | None = None, inner: bool = True) -> None:
        """Contorno de 1 pixel na borda da máscara (por dentro); `where` limita onde ele aparece."""
        m = mask
        edge = np.zeros_like(m)
        edge[1:, :] |= m[1:, :] & ~m[:-1, :]
        edge[:-1, :] |= m[:-1, :] & ~m[1:, :]
        edge[:, 1:] |= m[:, 1:] & ~m[:, :-1]
        edge[:, :-1] |= m[:, :-1] & ~m[:, 1:]
        if where is not None:
            edge &= where
        self.idx[edge] = IDX[color]

    def over(self, other: "Canvas", dx: int = 0, dy: int = 0) -> None:
        h, w = other.h, other.w
        x0, y0 = max(0, dx), max(0, dy)
        x1, y1 = min(self.w, dx + w), min(self.h, dy + h)
        if x1 <= x0 or y1 <= y0:
            return
        src = other.idx[y0 - dy:y1 - dy, x0 - dx:x1 - dx]
        dst = self.idx[y0:y1, x0:x1]
        np.copyto(dst, src, where=src >= 0)

    def rgba(self) -> np.ndarray:
        out = np.zeros((self.h, self.w, 4), dtype=np.uint8)
        m = self.idx >= 0
        out[m, :3] = PAL[self.idx[m]]
        out[m, 3] = 255
        return out

    def save(self, path: str) -> None:
        Image.fromarray(self.rgba(), "RGBA").save(path)


# ---------- ruído (texturas) ----------

def value_noise(h: int, w: int, cell: float, seed: int, ox: int = 0, oy: int = 0) -> np.ndarray:
    """Ruído de valor suave (0..1), com células de `cell` pixels."""
    rng = np.random.default_rng(seed)
    gw, gh = int(w / cell) + 3, int(h / cell) + 3
    g = rng.random((gh, gw))
    yy, xx = np.mgrid[0:h, 0:w]
    fx = (xx + ox % cell) / cell
    fy = (yy + oy % cell) / cell
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    tx, ty = fx - x0, fy - y0
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a = g[y0, x0] * (1 - tx) + g[y0, x0 + 1] * tx
    b = g[y0 + 1, x0] * (1 - tx) + g[y0 + 1, x0 + 1] * tx
    return a * (1 - ty) + b * ty


def fbm(h: int, w: int, cell: float, seed: int, octaves: int = 3) -> np.ndarray:
    out = np.zeros((h, w))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        out += amp * value_noise(h, w, cell / (2 ** o), seed + o * 101)
        tot += amp
        amp *= 0.5
    return out / tot


def save_upscaled(rgba: np.ndarray, path: str, k: int) -> None:
    im = Image.fromarray(rgba, "RGBA")
    im.resize((im.width * k, im.height * k), Image.NEAREST).save(path)


def fire_frames(n: int, w: int, h: int, seed: int, cell: float = 5.0) -> list["Canvas"]:
    """Fogo em quadros: um ruído que sobe (rolando para cima a cada quadro) recortado por um envelope em gota.
    Embaixo o fogo é cheio e quente; em cima só sobram as manchas mais fortes do ruído, que viram línguas soltas."""
    step = max(2, h // n)
    tall = value_noise(h + n * step + 2, w, cell, seed)
    fine = value_noise(h + n * step + 2, w, cell / 2.2, seed + 1)
    frames = []
    for k in range(n):
        f = Canvas(w, h)
        y0 = (n - k) * step
        nz = 0.7 * tall[y0:y0 + h] + 0.3 * fine[y0:y0 + h]
        yy, xx = f.yy.astype(float), f.xx.astype(float)
        rise = (h - 1 - yy) / (h - 1)          # 0 na base, 1 no topo
        cx = w / 2 + 1.2 * math.sin(k / n * math.tau)
        env = (w / 2 - 1.5) * (1 - rise) ** 0.7  # meia largura da gota
        across = np.abs(xx - cx) / np.maximum(env, 0.5)
        keep = nz > 0.12 + 0.58 * rise + 0.32 * across ** 2
        keep |= (rise < 0.3) & (across < 0.85)  # base cheia, sem furos
        # miolo branco-dourado embaixo, laranja no corpo, vermelho nas bordas e nas pontas soltas
        heat = 7.2 - 6.4 * rise - 3.0 * across + 1.6 * (nz - 0.5)
        f.shade(keep & (across < 1.25), "fogo", heat, dither=0.3)
        frames.append(f)
    return frames
