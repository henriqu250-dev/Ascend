"""Slime (Dieta): poça, sobe, ganha volume e quica (plano da fase 2, seção 3.3).

Só peças do oficial public/game/monstros/slime.png (96 × 65):
- "corpo": linhas 2–52, com o rosto (olhos e boca, linhas 21–48). Achatar e esticar = tirar ou repetir linhas
  inteiras do meio do corpo (faixa A, linhas 6–20, acima dos olhos; faixa B, 49–52, abaixo da boca), nunca do rosto.
- "saia": a borda larga de baixo (linhas 53–64). É a poça: nada é desenhado novo.
- gotas: um pedacinho redondo do alto da cúpula (contorno escuro e verde), do próprio slime.
- piscar: o olho fechado é a pele do próprio rosto por cima do olho e a curva de baixo do próprio olho subida —
  só cores do rosto, numa caixa declarada.
"""
from __future__ import annotations

import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from gerar import Character, Piece, Q, Track, ease_in, ease_in_out, ease_out  # noqa: E402
from scipy import ndimage  # noqa: E402

TS_NAME = "SLIME"
KEY = "monstros/slime"
PAD = (14, 46, 14, 64)  # embaixo: o rosto afundado na poça fica dentro do quadro (escondido, não cortado)
FACE = [(43, 21), (82, 21), (82, 49), (43, 49)]
TOP, SKIRT = 2, 53  # primeira linha do corpo; primeira linha da saia
BAND_A = list(range(6, 21))
BAND_B = list(range(49, 53))
CX = 49  # centro da poça
#: eventos de cada clipe, na ordem (conferidos por test_personagens.py)
EVENTOS = {
    "entrance": ["gota", "gota", "gota", "pouso", "pouso"],
    "idle": [],
    "attack": ["salto", "golpe", "pouso"],
    "hit": [],
    "defeat": ["espirro"],
}
#: caixas do rosto que mudam de propósito no piscar (pixels do oficial)
EYE_L = (44, 22, 57, 41)
EYE_R = (70, 22, 81, 41)
STEP = 33  # ms por quadro nos movimentos (cerca de 30 quadros/s)


def make() -> Character:
    saia = Piece("saia", [(-1, SKIRT), (97, SKIRT), (97, 66), (-1, 66)], pivot=(CX, 59), z=2)
    corpo = Piece("corpo", [], pivot=(CX, 40), z=1, face=True)
    return Character(KEY, PAD, [saia], corpo, FACE)


def rows_for(delta: int) -> list[int]:
    """As linhas do corpo com `delta` linhas a mais (esticar) ou a menos (achatar), espalhadas nas faixas A e B
    (três quartos na A). As linhas do rosto ficam inteiras e em ordem."""
    base = list(range(TOP, SKIRT))
    if delta == 0:
        return base
    n = abs(delta)
    nb = n // 4
    na = n - nb

    def spread(band: list[int], k: int) -> list[int]:
        if k <= 0:
            return []
        k = min(k, len(band))
        return [band[int((i + 0.5) * len(band) / k)] for i in range(k)]

    picks = set(spread(BAND_A, na)) | set(spread(BAND_B, nb))
    out: list[int] = []
    for r in base:
        if delta < 0 and r in picks:
            continue
        out.append(r)
        if delta > 0 and r in picks:
            out.append(r)
    return out


def drop_img(c: Character) -> np.ndarray:
    """Gota: um pedacinho redondo do alto da cúpula (contorno escuro em cima, verde embaixo)."""
    body = c.layer("corpo")
    g = body[2:9, 46:53].copy()
    yy, xx = np.mgrid[0:7, 0:7]
    g[((xx - 3) ** 2 + (yy - 3.6) ** 2) > 3.4 ** 2] = 0
    return g


def _skin(off: np.ndarray) -> np.ndarray:
    """A pele do rosto: os verdes (nem o escuro dos olhos e da boca, nem o brilho rosado dos olhos)."""
    r, g, b = (off[..., i].astype(int) for i in range(3))
    return (off[..., 3] > 0) & (g >= r) & (g >= b) & (r + g + b > 220)


def _row_fill(img: np.ndarray, src: np.ndarray, hole: np.ndarray, off: np.ndarray) -> np.ndarray:
    """Tapa `hole` com a pele mais próxima NA MESMA LINHA (segue o degradê do corpo, que muda de linha em linha)."""
    out = img.copy()
    for y, x in zip(*np.where(hole)):
        for d in range(1, 30):
            hit = [sx for sx in (x - d, x + d) if 0 <= sx < src.shape[1] and src[y, sx]]
            if hit:
                out[y, x] = off[y, hit[0]]
                break
    return out


def blink_layers(c: Character) -> dict[str, np.ndarray]:
    """O corpo com os olhos meio fechados e fechados: a pálpebra é a pele do próprio rosto (da mesma linha); o olho
    fechado é uma fresta de 2 linhas do próprio olho, no lugar."""
    body = c.layer("corpo")
    off = c.official
    skin = _skin(off)
    lum = off[..., :3].astype(int).sum(axis=2)
    out = {}
    for name in ("meio", "fechado"):
        img = body.copy()
        for x0, y0, x1, y1 in (EYE_L, EYE_R):
            box = np.zeros(skin.shape, bool)
            box[y0:y1 + 1, x0:x1 + 1] = True
            eye = ndimage.binary_fill_holes(box & ~skin & (off[..., 3] > 0))
            eye = ndimage.binary_dilation(eye) & box
            ys = np.where(eye.any(axis=1))[0]
            e0, e1 = int(ys.min()), int(ys.max())
            keep = np.zeros_like(eye)
            if name == "meio":
                keep[e0 + (e1 - e0 + 1) // 2:] = True  # pálpebra até a metade
            else:
                m = e0 + int(round((e1 - e0) * 0.6))
                keep[m:m + 2] = True  # uma fresta de 2 linhas do próprio olho, no lugar
                keep &= lum < 150
            img = _row_fill(img, skin & ~eye, eye & ~keep, off)
        out[name] = img
    return out


class Builder:
    def __init__(self):
        self.c = make()
        self.blink = blink_layers(self.c)
        self.drop = drop_img(self.c)
        self.top_body = TOP

    def pose(self, delta=0, jump=0, sink=0, skirt_dx=0, body_dx=0, puddle=None, eyes=None, drops=()):
        """Um quadro: `delta` linhas a mais/menos no corpo, `jump` pixels no ar (negativo = para cima), `sink` o
        corpo afundado na poça (atrás da saia), `puddle` (meia-largura, meia-altura) da poça se formando (None =
        a saia inteira), `eyes` "meio"/"fechado", `drops` gotas (x, y) em pixels do oficial."""
        c = self.c
        body = {"dx": body_dx, "dy": jump - delta + sink, "rows": rows_for(delta), "clip": (-99, -999, 999, SKIRT + jump)}
        if eyes:
            body["img"] = self.blink[eyes]
        skirt = {"dx": skirt_dx, "dy": jump}
        if puddle is not None:
            hw, hh = puddle
            skirt["clip"] = lambda xx, yy, hw=hw, hh=hh: ((xx - CX + 0.5) / max(hw, 0.1)) ** 2 + ((yy - 64.5) / max(hh, 0.1)) ** 2 <= 1
        extra = [(self.drop, int(round(x)) - 3, int(round(y)) - 3, 3) for x, y in drops]
        return c.render({"corpo": body, "saia": skirt}, extra)


def sample(b: Builder, t0: int, t1: int, fn, step: int = STEP, events: dict | None = None, jump=False) -> list[Q]:
    """Quadros de t0 a t1 (exclusivo) a cada `step` ms; quadros iguais seguidos viram um só (somando o tempo).
    `events`: instante (ms) → nome do evento, no quadro que cobre aquele instante."""
    out: list[Q] = []
    ts = list(range(t0, t1, step))
    for i, t in enumerate(ts):
        ms = min(step, t1 - t)
        ev = None
        for at, name in (events or {}).items():
            if t <= at < t + ms:
                ev = name
        r = b.pose(**fn(t))
        if out and ev is None and np.array_equal(out[-1].r.img, r.img):
            out[-1].ms += ms
            continue
        out.append(Q(r, ms, ev, facial=_facial(fn(t)), jump=jump))
    return out


def _facial(kw: dict) -> list:
    return [list(EYE_L), list(EYE_R)] if kw.get("eyes") else []


def entrance(b: Builder) -> list[Q]:
    # 1. três gotas caem (aceleram) e cada uma, ao bater, alarga a poça
    falls = [(0, 200, 40), (80, 280, 60), (160, 360, 50)]  # começo, pouso, x
    land_y = 61

    def drops_at(t):
        out = []
        for t0, t1, x in falls:
            if t0 <= t < t1:
                u = ease_in((t - t0) / (t1 - t0))
                out.append((x, -42 + (land_y + 42) * u))
        return out

    hw = Track([(200, 0.0), (240, 9.0, ease_out), (280, 12.0), (320, 23.0, ease_out), (360, 27.0), (400, 38.0, ease_out), (520, 49.0, ease_out)])
    hh = Track([(200, 0.0), (240, 3.0, ease_out), (320, 6.0, ease_out), (400, 9.0, ease_out), (520, 13.0, ease_out)])

    def puddle(t):
        return None if t >= 520 else (hw(t), hh(t))

    out: list[Q] = []
    out += sample(b, 0, 200, lambda t: {"drops": drops_at(t), "puddle": (0, 0), "sink": 60})
    out += sample(b, 200, 520, lambda t: {"drops": drops_at(t), "puddle": puddle(t), "sink": 60}, events={200: "gota", 280: "gota", 360: "gota"})
    # 2. sobe de dentro da poça, alto demais; 3. achata e volta (ganha volume)
    sink = Track([(520, 52.0), (800, 0.0, ease_out)])
    delta = Track([(520, 0.0), (800, 6.0, ease_out), (880, -5.0, ease_in_out), (960, 1.0, ease_out), (1020, 0.0)])
    out += tag(sample(b, 520, 800, lambda t: {"sink": sink(t), "delta": round(delta(t))}, jump=True), "sobe")
    out += sample(b, 800, 1060, lambda t: {"delta": round(delta(t))})
    # 4. dois quiques (o segundo menor): antecipação, sobe esticado, topo, desce, pousa achatado, acomoda
    out += bounce(b, 1060, height=15, squash=5, land_event="pouso")
    out += bounce(b, 1060 + 620, height=7, squash=3, land_event="pouso", short=True)
    return out


def bounce(b: Builder, t0: int, height: int, squash: int, land_event: str, short: bool = False) -> list[Q]:
    a = 60 if short else 100  # antecipação
    up = 130 if short else 170
    hang = 30 if short else 50
    down = 120 if short else 150
    land = t0 + a + up + hang + down
    d = Track([(t0, 0.0), (t0 + a, -squash + 1.0, ease_out), (t0 + a + up * 0.5, 4.0, ease_out), (t0 + a + up, 1.0), (t0 + a + up + hang, 0.0),
               (land - 30, 3.0, ease_in), (land, -float(squash), ease_in), (land + 70, 1.0, ease_out), (land + 140, 0.0, ease_in_out)])
    j = Track([(t0 + a, 0.0), (t0 + a + up, -float(height), ease_out), (t0 + a + up + hang, -float(height)), (land, 0.0, ease_in)])
    return sample(b, t0, land + 140, lambda t: {"delta": round(d(t)), "jump": j(t)}, events={land: land_event})


def idle(b: Builder) -> list[Q]:
    """Pulsa (1 a 2 linhas entram e saem), a saia balança 1 pixel e ele pisca uma vez por volta. Começa no oficial."""
    seq = [  # (delta, saia, olhos, ms)
        (0, 0, None, 240), (1, 0, None, 200), (2, 1, None, 220), (2, 1, None, 0), (1, 1, None, 200),
        (0, 0, None, 200), (0, 0, "meio", 50), (0, 0, "fechado", 90), (0, 0, "meio", 50),
        (-1, -1, None, 220), (-1, -1, None, 0), (0, 0, None, 160),
    ]
    out = []
    for delta, sx, eyes, ms in seq:
        if ms == 0:
            continue
        kw = {"delta": delta, "skirt_dx": sx, "eyes": eyes}
        out.append(Q(b.pose(**kw), ms, facial=_facial(kw)))
    return out


def attack(b: Builder) -> list[Q]:
    """Antecipação (achata bem), salto esticado em arco até o herói (o caminho é do app), esborracha no impacto,
    volta quicando e acomoda."""
    d = Track([(0, 0.0), (170, -7.0, ease_in), (230, 5.0, ease_out), (330, 3.0), (370, -9.0, ease_in), (450, -8.0), (520, 4.0, ease_out), (640, -3.0, ease_in), (700, 1.0, ease_out), (760, 0.0)])
    return sample(b, 0, 760, lambda t: {"delta": round(d(t))}, events={170: "salto", 370: "golpe", 640: "pouso"})


def hit(b: Builder) -> list[Q]:
    """Amassa e treme (o clarão branco é do app)."""
    seq = [(-4, 1, 60), (-3, -1, 60), (-2, 1, 50), (-1, 0, 50), (0, 0, 80)]
    return [Q(b.pose(delta=dl, body_dx=dx, skirt_dx=dx), ms) for dl, dx, ms in seq]


def defeat(b: Builder) -> list[Q]:
    """Derrete de volta para a poça: achata, afunda atrás da saia, espirram gotas, a poça encolhe; o último quadro
    (uma poça pequena) se desfaz em blocos no app."""
    d = Track([(0, 0.0), (120, -6.0, ease_out)])
    sink = Track([(120, 0.0), (520, 52.0, ease_in)])
    sprays = [(-1, 1.0, 90), (1, 1.2, 140), (-1, 0.8, 190), (1, 0.9, 240)]  # lado, força, começo

    def drops_at(t):
        out = []
        for side, f, t0 in sprays:
            u = (t - t0) / 360
            if 0 <= u < 1:
                out.append((CX + side * (14 + 46 * u), 36 - 64 * f * u + 86 * u * u))
        return out

    hw = Track([(560, 49.0), (900, 15.0, ease_in_out)])
    hh = Track([(560, 13.0), (900, 6.0, ease_in_out)])

    def kw(t):
        out = {"delta": round(d(t)), "sink": sink(t), "drops": drops_at(t)}
        if t >= 560:
            out["puddle"] = (hw(t), hh(t))
        return out

    out = sample(b, 0, 560, kw, events={90: "espirro"}, jump=True)
    return out + tag(sample(b, 560, 920, kw, jump=True), "poca")


def exit_(ent: list[Q], dft: list[Q]) -> list[Q]:
    """Saída da cobrança, só com quadros que já existem: a subida da entrada de trás para a frente (ele afunda na
    poça) e a poça encolhendo da derrota."""
    rise = [q for q in ent if getattr(q, "seg", "") == "sobe"]
    shrink = [q for q in dft if getattr(q, "seg", "") == "poca"]
    return [Q(q.r, max(33, min(q.ms, 45)), jump=True) for q in [*reversed(rise), *shrink]]


def tag(qs: list[Q], seg: str) -> list[Q]:
    for q in qs:
        q.seg = seg
    return qs


def build():
    b = Builder()
    ent = entrance(b)
    dft = defeat(b)
    clips = {"entrance": ent, "idle": idle(b), "attack": attack(b), "hit": hit(b), "defeat": dft, "exit": exit_(ent, dft)}
    return b.c, clips
