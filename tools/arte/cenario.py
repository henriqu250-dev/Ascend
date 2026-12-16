"""Cenário de batalha do Jogo (ASCEND), montado das partes da arte aprovada em 16/12/2026.

Executar: python3 tools/arte/cenario.py  (Python 3 com Pillow e NumPy; não faz parte do app).

Entrada (intocada): art/referencias/cenario-batalha.png (1672 × 941).
Saídas:
  public/game/cenario/retrato/*.png   cenário em pé (celular): fundo e camadas que se mexem
  public/game/cenario/paisagem/*.png  cenário deitado (computador, tablet deitado): o original recortado
  public/game/cenario/nuvens.png, lampiao-chama.png, fogueira-chama.png
  src/features/game/scene/cenario.manifest.ts   medidas e posições (gerado)
  art/cenario/proveniencia-*.png      de onde veio cada pixel do fundo (para o teste de fidelidade)

Regras (pedido de 16/12): nada é redesenhado nem esticado. O retrato é montado com pedaços do próprio original:
  - o miolo (céu, sol, montanhas, mata, praça) é a faixa central do original;
  - a árvore com o estandarte entra pela esquerda e o arco com o lampião pela direita, recortados com máscara;
  - onde o fundo de uma ala encontra o miolo, a costura passa pelo caminho de menor diferença e termina num
    pontilhado curto;
  - acima do original só há céu (degradê do topo do original até um violeta mais fundo) e a copa continua para
    cima com blocos da própria copa costurados.
As camadas que se mexem (folhas da copa, estandarte, trepadeira) são os pixels originais separados por cor; no
fundo, embaixo delas, fica um enchimento por linha (só aparece nas frestas de 1 a 2 pixels do movimento).
"""
from __future__ import annotations

import json
import os
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REF = os.path.join(ROOT, "art", "referencias", "cenario-batalha.png")
OUT = os.path.join(ROOT, "public", "game", "cenario")
PROV = os.path.join(ROOT, "art", "cenario")
MANIFEST = os.path.join(ROOT, "src", "features", "game", "scene", "cenario.manifest.ts")

SRC = np.asarray(Image.open(REF).convert("RGB")).astype(np.int16)
H0, W0 = SRC.shape[:2]
assert (W0, H0) == (1672, 941), "a referência do cenário mudou"

# ---------- retrato ----------
CW, CH = 640, 1280            # composto em pé (pixels do original)
EXT = CH - H0                 # céu acrescentado em cima
FAR_X = 525                   # o miolo é o original de x = 525 a 1165 (sol no centro)
DXL, DXR = -150, -955         # deslocamento das alas (árvore; lampião e arco)
# paisagem: o original recortado pelo centro e presa pela base
LX0, LY0, LW, LH = 136, 81, 1400, 860
INF = np.inf


def poly_mask(polys) -> np.ndarray:
    im = Image.new("L", (W0, H0), 0)
    d = ImageDraw.Draw(im)
    for p in polys:
        d.polygon(p, fill=255)
    return np.asarray(im) > 0


def smooth_flood(seeds, tol, region) -> np.ndarray:
    """Enche a partir das sementes enquanto o vizinho difere pouco (degradês do céu e do fundo roxo)."""
    m = np.zeros((H0, W0), bool)
    q = deque()
    for (x, y) in seeds:
        if region[y, x] and not m[y, x]:
            m[y, x] = True
            q.append((x, y))
    while q:
        x, y = q.popleft()
        c = SRC[y, x]
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < W0 and 0 <= ny < H0 and not m[ny, nx] and region[ny, nx]:
                if np.abs(SRC[ny, nx] - c).max() <= tol:
                    m[ny, nx] = True
                    q.append((nx, ny))
    return m


def box(a, b, c, d) -> np.ndarray:
    m = np.zeros((H0, W0), bool)
    m[b:d, a:c] = True
    return m


# céu: enchimento a partir do alto e de bolsões conhecidos, só na faixa de cima
_sky_region = np.zeros((H0, W0), bool)
_sky_region[:330, :] = True
SKY = smooth_flood([(x, 2) for x in range(640, 1672, 30)] + [(690, 150), (560, 230), (180, 180), (30, 230), (1000, 200), (1100, 240), (1320, 250), (700, 250)], 14, _sky_region)
SUN = box(760, 215, 935, 352)
# fundo roxo atrás do lampião e à direita do pilar
_lreg = box(1150, 330, 1362, 578)
LANT_BG = smooth_flood([(1240, 400), (1250, 500), (1300, 520), (1230, 350), (1325, 420), (1320, 500), (1200, 450), (1180, 560)], 12, _lreg)
_preg = box(300, 286, 430, 612)
PIL_BG = smooth_flood([(360, 320), (372, 360), (365, 420), (360, 470), (400, 300), (345, 300), (380, 520)], 12, _preg)

# objetos (a cerca fica de fora no retrato)
TREE = poly_mask([[(0, 0), (612, 0), (612, 140), (505, 165), (505, 292), (300, 298), (236, 300), (236, 640), (0, 652)]])
PILLAR = poly_mask([[(160, 288), (356, 288), (356, 360), (336, 360), (336, 512), (292, 512), (292, 612), (160, 612)]])
L_OBJ_RAW = (TREE | PILLAR) & ~SKY & ~PIL_BG
ARCH = poly_mask([[(1372, 338), (1380, 240), (1490, 215), (1672, 232), (1672, 662), (1395, 662), (1395, 615), (1372, 600)]]) & ~SKY
LANTERN = np.zeros((H0, W0), bool)
for _b in [(1253, 350, 1397, 388), (1256, 383, 1320, 492), (1305, 378, 1352, 425), (1338, 338, 1378, 603), (1280, 563, 1414, 618)]:
    LANTERN |= box(*_b)
LANTERN &= ~LANT_BG
# o pano do estandarte (sem as pedras do pilar em volta): retângulo com a ponta em V
BANNER_AREA = poly_mask([[(262, 350), (336, 350), (336, 470), (300, 510), (273, 482), (273, 440), (262, 440)]])
# fundo das alas que deve vir do miolo (completado em prepare(), depois de tirar as manchinhas soltas)
L_OBJ = L_OBJ_RAW
R_OBJ = ARCH | LANTERN
BGW = SKY


def prepare():
    """Tira dos objetos as manchinhas soltas (pixels do fundo roxo que o enchimento não alcançou) e fecha as máscaras."""
    global LANTERN, L_OBJ, R_OBJ, BGW
    r, g, b = SRC[..., 0], SRC[..., 1], SRC[..., 2]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    purple_bg = (b > r - 5) & (b > g + 15) & (lum > 55)
    lx0, ly0, lx1, ly1 = 1240, 330, 1420, 625
    LANTERN = LANTERN & ~(purple_bg & box(1240, 330, 1372, 625))
    LANTERN[ly0:ly1, lx0:lx1] = remove_specks(thin_out(LANTERN[ly0:ly1, lx0:lx1]), 120)
    px0, py0, px1, py1 = 150, 280, 440, 620
    L_OBJ = L_OBJ_RAW.copy()
    L_OBJ[py0:py1, px0:px1] = remove_specks(thin_out(L_OBJ_RAW[py0:py1, px0:px1]), 120)
    R_OBJ = ARCH | LANTERN
    BGW = SKY | LANT_BG | (box(1100, 330, 1372, 640) & ~LANTERN) | (box(290, 286, 640, 660) & ~L_OBJ)

xs = np.arange(CW)
FAR_COLS = np.clip(xs + FAR_X, 0, W0 - 1)


def seam(dx, obj, side, forbid_comp, bias=0.6):
    """Corte por linha entre a ala e o miolo: passa onde os dois mais se parecem, respeitando os objetos."""
    ox = xs - dx
    valid = (ox >= 0) & (ox < W0)
    oxc = np.clip(ox, 0, W0 - 1)
    cost = np.full((H0, CW + 1), INF)
    need = np.zeros(H0, int)
    lim = np.zeros(H0, int)
    for y in range(H0):
        d = np.abs(SRC[y, oxc] - SRC[y, FAR_COLS]).sum(1).astype(float)
        d[~valid] = INF
        bb = bias * (4.0 if y >= 520 else 1.0)  # perto do chão, a ala só entra onde precisa
        d = d + (bb * xs if side == "L" else bb * (CW - xs))
        cost[y, :CW] = d
        keep = (obj[y, oxc] & valid) | obj[y, FAR_COLS]
        cols = np.where(keep)[0]
        fbm = SUN[y, FAR_COLS] | forbid_comp[y]
        fb = np.where(fbm)[0]
        if side == "L":
            need[y] = cols.max() + 3 if len(cols) else 0
            lim[y] = fb.min() if len(fb) else CW
        else:
            need[y] = cols.min() - 3 if len(cols) else CW
            lim[y] = fb.max() + 1 if len(fb) else 0
    idx = np.arange(CW + 1)

    def allowed(y):
        a = np.zeros(CW + 1, bool)
        if side == "L":
            a[need[y]:max(need[y], lim[y]) + 1] = True
        else:
            a[max(min(need[y], lim[y]), 0):need[y] + 1] = True
        return a

    acc = np.full((H0, CW + 1), INF)
    back = np.zeros((H0, CW + 1), int)
    acc[0] = np.where(allowed(0), cost[0], INF)
    for y in range(1, H0):
        best = acc[y - 1].copy()
        arg = idx.copy()
        hc = np.r_[np.minimum(cost[y, :CW], 600.0), 600.0] + 1.0  # andar na horizontal custa a diferença do caminho
        for i in range(1, CW + 1):
            v = best[i - 1] + hc[i - 1]
            if v < best[i]:
                best[i] = v
                arg[i] = arg[i - 1]
        for i in range(CW - 1, -1, -1):
            v = best[i + 1] + hc[i]
            if v < best[i]:
                best[i] = v
                arg[i] = arg[i + 1]
        acc[y] = best + np.where(allowed(y), cost[y], INF)
        back[y] = arg
    cut = np.zeros(H0, int)
    cut[-1] = int(np.argmin(acc[-1]))
    assert np.isfinite(acc[-1, cut[-1]]), "costura impossível"
    for y in range(H0 - 1, 0, -1):
        cut[y - 1] = back[y, cut[y]]
    return cut, ox, valid


def box_blur(a, r):
    for axis in (0, 1):
        for _ in range(3):
            c = np.cumsum(np.pad(a, [(r + 1, r) if ax == axis else (0, 0) for ax in (0, 1)], mode="edge"), axis=axis)
            a = (np.take(c, range(2 * r + 1, c.shape[axis]), axis=axis) - np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis=axis)) / (2 * r + 1)
    return a


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32


def compose_portrait():
    """Monta o retrato. Devolve a imagem e, para cada pixel, de onde ele veio no original (-1 = céu acrescentado)."""
    out = np.zeros((CH, CW, 3), np.int16)
    pxs = np.full((CH, CW), -1, np.int32)
    pys = np.full((CH, CW), -1, np.int32)
    for y in range(H0):
        out[y + EXT] = SRC[y, FAR_COLS]
        pxs[y + EXT] = FAR_COLS
        pys[y + EXT] = y
    far_full = out.copy()
    far_px, far_py = pxs.copy(), pys.copy()
    left_comp = np.zeros((H0, CW), bool)
    hard = {}
    for dx, obj, side in ((DXL, L_OBJ, "L"), (DXR, R_OBJ, "R")):
        cut, ox, valid = seam(dx, obj, side, left_comp if side == "R" else np.zeros((H0, CW), bool))
        oxc = np.clip(ox, 0, W0 - 1)
        take_m = np.zeros((H0, CW), bool)
        wobj_m = np.zeros((H0, CW), bool)
        usefar_m = np.zeros((H0, CW), bool)
        for y in range(H0):
            wing_side = (xs < cut[y]) if side == "L" else (xs >= cut[y])
            wobj = obj[y, oxc] & valid
            farobj = (L_OBJ | R_OBJ)[y, FAR_COLS]
            use_far = BGW[y, oxc] & ~farobj
            take = valid & (wobj | (wing_side & ~use_far))
            take &= ~(SUN[y, FAR_COLS] & ~wobj)
            take_m[y], wobj_m[y], usefar_m[y] = take, wobj, valid & use_far
            if side == "L":
                left_comp[y] = wobj
        hard[side] = (take_m, wobj_m, usefar_m, oxc, valid)
    # aplica as alas com transição pontilhada curta nas bordas do fundo (abaixo do céu)
    yy, xx = np.mgrid[0:H0, 0:CW]
    thr = BAYER[(yy // 2) % 4, (xx // 2) % 4]
    sunc = SUN[:, FAR_COLS]
    objs_any = hard["L"][1] | hard["R"][1]
    for side in ("L", "R"):
        take, wobj, usefar, oxc, valid = hard[side]
        soft = box_blur(take.astype(float), 5)
        soft[wobj] = 1.0
        soft[usefar | sunc | (objs_any & ~wobj) | ~np.repeat(valid[None, :], H0, 0)] = 0.0
        soft[:280] = take[:280]
        sel = soft > thr
        for y in range(H0):
            row = sel[y]
            out[y + EXT, row] = SRC[y, oxc[row]]
            pxs[y + EXT, row] = oxc[row]
            pys[y + EXT, row] = y
            back_far = take[y] & ~row
            out[y + EXT, back_far] = far_full[y + EXT, back_far]
            pxs[y + EXT, back_far] = far_px[y + EXT, back_far]
            pys[y + EXT, back_far] = far_py[y + EXT, back_far]
    # céu acrescentado: do topo do original a um violeta mais fundo
    top = SRC[0:4, 700:1600].reshape(-1, 3).mean(0)
    zen = np.array([60, 34, 98])

    def sky(yv):
        t = (np.asarray(yv, float) / EXT) ** 0.8
        return (zen * (1 - t)[..., None] + top * t[..., None]).round()

    out[:EXT] = sky(np.arange(EXT))[:, None, :]
    # a copa continua para cima: blocos da faixa de cima da própria copa, cada um um pouco mais para a esquerda
    band_h, step = 170, 120
    ov = band_h - step
    for k, shift in enumerate([45, 95, 150]):
        top_y = EXT - step * (k + 1)
        if top_y + band_h <= 0:
            break
        oxs = xs - DXL + shift
        validc = (oxs >= 0) & (oxs < 612)
        oxsc = np.clip(oxs, 0, W0 - 1)
        blk = SRC[0:band_h][:, oxsc]
        blk_obj = L_OBJ[0:band_h][:, oxsc] & validc[None, :]
        y0 = top_y + step
        rows = np.arange(ov)
        ty = np.clip(y0 + rows, 0, CH - 1)
        cst = np.abs(blk[step + rows] - out[ty]).sum(2).astype(float)
        cst[(y0 + rows) < 0] = INF
        acc = cst.copy()
        bk = np.zeros_like(cst, int)
        for x in range(1, CW):
            p = acc[:, x - 1]
            cand = np.stack([np.r_[INF, p[:-1]], p, np.r_[p[1:], INF]])
            j = cand.argmin(0)
            acc[:, x] += cand.min(0)
            bk[:, x] = rows + (j - 1)
        r = np.zeros(CW, int)
        r[-1] = int(np.argmin(acc[:, -1]))
        for x in range(CW - 1, 0, -1):
            r[x - 1] = bk[r[x], x]
        for x in range(CW):
            if not validc[x]:
                continue
            rr = np.arange(0, step + r[x])
            yv = top_y + rr
            m = (yv >= 0) & (yv < CH)
            put = m & blk_obj[rr, x]
            clear = m & ~blk_obj[rr, x] & (yv < EXT)
            out[yv[put], x] = blk[rr[put], x]
            pxs[yv[put], x] = oxsc[x]
            pys[yv[put], x] = rr[put]
            out[yv[clear], x] = sky(yv[clear])
            pxs[yv[clear], x] = -1
            pys[yv[clear], x] = -1
    return out, pxs, pys


def compose_landscape():
    out = SRC[LY0:LY0 + LH, LX0:LX0 + LW].copy()
    yy, xx = np.mgrid[0:LH, 0:LW]
    return out, (xx + LX0).astype(np.int32), (yy + LY0).astype(np.int32)


# ---------- camadas que se mexem ----------

def classify(img, pxs, pys):
    """Folhas, estandarte e trepadeira, pela cor, dentro das regiões de cada objeto (coordenadas do original)."""
    valid = pxs >= 0
    ox = np.clip(pxs, 0, W0 - 1)
    oy = np.clip(pys, 0, H0 - 1)
    r, g, b = img[..., 0].astype(float), img[..., 1].astype(float), img[..., 2].astype(float)
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    dark = lum < 70
    # folhas: verde a amarelo-esverdeado (o verde domina ou empata com o vermelho)
    greenish = (g >= 0.82 * r) & (g > b + 8)
    in_canopy = valid & TREE[oy, ox] & ~SKY[oy, ox] & (oy < 300)
    leaves = in_canopy & greenish
    leaves = grow_into(leaves, in_canopy & dark, 2)
    # estandarte: pano vermelho, bordas e cruz douradas, contorno escuro
    in_banner = valid & BANNER_AREA[oy, ox]
    red = (r > 110) & (r > 1.5 * g) & (r > 1.25 * b)
    gold = (r > 170) & (g > 110) & (b < 120) & (r > b + 60)
    banner = in_banner & (red | gold)
    banner = fill_holes_rows(banner) & in_banner
    banner = grow_into(banner, in_banner & dark, 2)
    # trepadeira do arco: verde sobre as pedras
    in_arch = valid & ARCH[oy, ox] & (oy < 620)
    vines = in_arch & greenish
    vines = grow_into(vines, in_arch & dark, 1)
    return leaves, banner, vines


def grow_into(m, allowed, n):
    for _ in range(n):
        g = m.copy()
        g[1:] |= m[:-1]
        g[:-1] |= m[1:]
        g[:, 1:] |= m[:, :-1]
        g[:, :-1] |= m[:, 1:]
        m = m | (g & allowed)
    return m


def remove_specks(m, n):
    """Tira manchinhas soltas (componentes com menos de n pixels)."""
    seen = np.zeros_like(m)
    out = m.copy()
    h, w = m.shape
    for y0 in range(h):
        for x0 in range(w):
            if m[y0, x0] and not seen[y0, x0]:
                comp = [(x0, y0)]
                seen[y0, x0] = True
                i = 0
                while i < len(comp):
                    x, y = comp[i]
                    i += 1
                    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if 0 <= nx < w and 0 <= ny < h and m[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            comp.append((nx, ny))
                if len(comp) < n:
                    for (x, y) in comp:
                        out[y, x] = False
    return out


def thin_out(m, rounds=2):
    """Tira pontinhos e fileiras pontilhadas (pixel com 3 ou menos vizinhos marcados em volta)."""
    for _ in range(rounds):
        p = np.pad(m, 1).astype(np.int16)
        n = sum(p[1 + dy:p.shape[0] - 1 + dy, 1 + dx:p.shape[1] - 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1)) - m
        m = m & (n > 3)
    return m


def fill_holes_rows(m):
    """Fecha buracos dentro de cada linha (a cruz e os detalhes do pano)."""
    out = m.copy()
    for y in range(m.shape[0]):
        cols = np.where(m[y])[0]
        if len(cols) >= 2:
            out[y, cols.min():cols.max() + 1] = True
    return out


def plate(img, mask):
    """Enchimento por linha embaixo de uma camada: interpola entre o vizinho da esquerda e o da direita."""
    out = img.copy()
    for y in range(img.shape[0]):
        row = mask[y]
        if not row.any():
            continue
        cols = np.where(~row)[0]
        if len(cols) == 0:
            continue
        for x in np.where(row)[0]:
            j = np.searchsorted(cols, x)
            lft = cols[j - 1] if j > 0 else None
            rgt = cols[j] if j < len(cols) else None
            if lft is None:
                out[y, x] = img[y, rgt]
            elif rgt is None:
                out[y, x] = img[y, lft]
            else:
                t = (x - lft) / (rgt - lft)
                out[y, x] = (img[y, lft] * (1 - t) + img[y, rgt] * t).round()
    return out


def bbox(m, pad=3):
    ys, xs_ = np.where(m)
    y0, y1 = max(0, ys.min() - pad), min(m.shape[0], ys.max() + 1 + pad)
    x0, x1 = max(0, xs_.min() - pad), min(m.shape[1], xs_.max() + 1 + pad)
    return int(x0), int(y0), int(x1 - x0), int(y1 - y0)


def rgba(img, mask, rect):
    x, y, w, h = rect
    a = np.zeros((h, w, 4), np.uint8)
    a[..., :3] = img[y:y + h, x:x + w].clip(0, 255)
    a[..., 3] = np.where(mask[y:y + h, x:x + w], 255, 0)
    a[a[..., 3] == 0, :3] = 0
    return a


def save_png(arr, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(arr.astype(np.uint8)).save(path, optimize=True)


def save_prov(pxs, pys, path):
    """Proveniência em RGBA de 8 bits: x em R + 4 bits de G, y em B + 4 bits de G; A = 255 se veio do original."""
    h, w = pxs.shape
    a = np.zeros((h, w, 4), np.uint8)
    ok = pxs >= 0
    x = np.where(ok, pxs, 0)
    y = np.where(ok, pys, 0)
    a[..., 0] = x & 255
    a[..., 1] = ((x >> 8) & 15) | (((y >> 8) & 15) << 4)
    a[..., 2] = y & 255
    a[..., 3] = np.where(ok, 255, 0)
    save_png(a, path)


def flame_frames(img_rgba, region_mask):
    """Chama que tremula: o brilho dos próprios pixels da chama sobe e desce (só esses pixels mudam)."""
    a = img_rgba.astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    flame = region_mask & (a[..., 3] > 0) & (r > 190) & (g > 110) & (b < 170)
    levels = [1.0, 0.9, 1.08, 0.95, 1.14, 0.86]
    frames = []
    for k in levels:
        f = np.zeros_like(img_rgba)
        rgb = a[..., :3].copy()
        if k >= 1:
            rgb = rgb + (255 - rgb) * (k - 1) * np.array([0.6, 0.9, 1.4])  # mais claro puxa para o amarelo
        else:
            rgb = rgb * np.array([1.0, k, k * 0.92])                  # mais escuro puxa para o laranja
        f[..., :3] = np.where(flame[..., None], rgb.clip(0, 255), 0)
        f[..., 3] = np.where(flame, 255, 0)
        frames.append(f)
    return np.concatenate(frames, axis=1), int(flame.sum())


def main():
    prepare()
    os.makedirs(PROV, exist_ok=True)
    layers = {}
    for name, (img, pxs, pys) in (("retrato", compose_portrait()), ("paisagem", compose_landscape())):
        leaves, banner, vines = classify(img, pxs, pys)
        banner &= ~leaves
        vines &= ~leaves & ~banner
        info = {"w": int(img.shape[1]), "h": int(img.shape[0]), "layers": {}}
        base = img.copy()
        for lname, m in (("copa", leaves), ("estandarte", banner), ("trepadeira", vines)):
            rect = bbox(m)
            save_png(rgba(img, m, rect), os.path.join(OUT, name, f"{lname}.png"))
            base = plate(base, m)
            info["layers"][lname] = {"x": rect[0], "y": rect[1], "w": rect[2], "h": rect[3], "pixels": int(m.sum())}
        save_png(base.clip(0, 255), os.path.join(OUT, name, "fundo.png"))
        save_prov(pxs, pys, os.path.join(PROV, f"proveniencia-{name}.png"))
        # posições do lampião (chama) e do brilho, e onde o sol está, no composto
        def comp_of(x, y):
            hit = np.argwhere((pxs == x) & (pys == y))
            return (int(hit[0][1]), int(hit[0][0])) if len(hit) else None
        info["lampiao"] = comp_of(1286, 430)
        info["lampiaoTopo"] = (1258 + DXR, 396 + EXT) if name == "retrato" else (1258 - LX0, 396 - LY0)
        info["sol"] = comp_of(845, 290)
        info["copaBase"] = comp_of(150, 300)
        layers[name] = info
    # chama do lampião: o recorte do vidro em quadros
    lx, ly, lw, lh = 1258, 396, 58, 82
    lamp = np.zeros((lh, lw, 4), np.uint8)
    lamp[..., :3] = SRC[ly:ly + lh, lx:lx + lw].clip(0, 255)
    lamp[..., 3] = 255
    glass = np.zeros((lh, lw), bool)
    glass[8:70, 6:52] = True
    sheet, n = flame_frames(lamp, glass)
    save_png(sheet, os.path.join(OUT, "lampiao-chama.png"))
    layers["lampiaoChama"] = {"origX": lx, "origY": ly, "w": lw, "h": lh, "frames": 6, "pixels": n}
    # fogueira: a chama da imagem aprovada (extras/fogueira) em quadros
    fog = np.asarray(Image.open(os.path.join(ROOT, "public", "game", "extras", "fogueira.png")).convert("RGBA"))
    fh, fw = fog.shape[:2]
    upper = np.zeros((fh, fw), bool)
    upper[: int(fh * 0.8)] = True
    sheet, n = flame_frames(fog, upper)
    save_png(sheet, os.path.join(OUT, "fogueira-chama.png"))
    layers["fogueiraChama"] = {"w": int(fw), "h": int(fh), "frames": 6, "pixels": n}
    # nuvens soltas: recortes das nuvens pequenas do céu do original; o céu de cada linha é estimado pelas bordas
    # da caixa (degradê) e a nuvem é o que foge dele
    clouds = [(628, 64, 186, 44), (1012, 64, 172, 50), (896, 116, 158, 36), (1236, 86, 70, 22)]
    pieces = []
    for (x, y, w, h) in clouds:
        reg = SRC[y:y + h, x:x + w].astype(float)
        left = reg[:, :3].mean(1)
        right = reg[:, -3:].mean(1)
        t = np.linspace(0, 1, w)[None, :, None]
        est = left[:, None, :] * (1 - t) + right[:, None, :] * t
        warm = (reg[..., 0] - reg[..., 2]) - (est[..., 0] - est[..., 2])
        m = (np.abs(reg - est).max(2) > 18) & (warm > 10)
        m = remove_specks(m, 8)
        a_ = np.zeros((h, w, 4), np.uint8)
        a_[..., :3] = SRC[y:y + h, x:x + w].clip(0, 255)
        a_[..., 3] = np.where(m, 255, 0)
        a_[~m, :3] = 0
        pieces.append(a_)
    total_w = sum(p.shape[1] for p in pieces)
    hmax = max(p.shape[0] for p in pieces)
    sheet = np.zeros((hmax, total_w, 4), np.uint8)
    cx = 0
    rects = []
    for (x, y, w, h), p in zip(clouds, pieces):
        sheet[: p.shape[0], cx:cx + p.shape[1]] = p
        rects.append({"sx": cx, "w": int(p.shape[1]), "h": int(p.shape[0]), "origX": x, "origY": y})
        cx += p.shape[1]
    save_png(sheet, os.path.join(OUT, "nuvens.png"))
    layers["nuvens"] = rects
    write_manifest(layers)
    print(json.dumps({k: (v if k != "nuvens" else len(v)) for k, v in layers.items()}, ensure_ascii=False)[:2000])


def write_manifest(layers):
    r, p = layers["retrato"], layers["paisagem"]
    lines = [
        "// GERADO por tools/arte/cenario.py — não editar à mão.",
        "// Cenário montado das partes da arte aprovada (art/referencias/cenario-batalha.png); medidas em pixels do original.",
        "",
        "export interface SceneLayerRect { x: number; y: number; w: number; h: number; pixels: number }",
        "export interface SceneComposite {",
        "  file: string;",
        "  w: number;",
        "  h: number;",
        "  layers: { copa: SceneLayerRect; estandarte: SceneLayerRect; trepadeira: SceneLayerRect };",
        "  /** Centro da chama do lampião, do sol e a base da copa (onde as folhas se prendem), no composto. */",
        "  lampiao: [number, number];",
        "  /** Canto do recorte da chama do lampião (LAMPIAO_CHAMA) no composto. */",
        "  lampiaoTopo: [number, number];",
        "  sol: [number, number];",
        "  copaBase: [number, number];",
        "}",
        "",
        f"export const SCENE_RETRATO: SceneComposite = {json.dumps(dict(file='game/cenario/retrato/', w=r['w'], h=r['h'], layers=r['layers'], lampiao=r['lampiao'], lampiaoTopo=r['lampiaoTopo'], sol=r['sol'], copaBase=r['copaBase']), ensure_ascii=False)};",
        f"export const SCENE_PAISAGEM: SceneComposite = {json.dumps(dict(file='game/cenario/paisagem/', w=p['w'], h=p['h'], layers=p['layers'], lampiao=p['lampiao'], lampiaoTopo=p['lampiaoTopo'], sol=p['sol'], copaBase=p['copaBase']), ensure_ascii=False)};",
        "",
        "/** Retrato: pixels lógicos do palco por pixel do composto (2 pixels do aparelho no celular de fator 5). */",
        "export const SCENE_RETRATO_SCALE = 0.4;",
        f"/** Recorte da paisagem no original e do retrato: miolo, alas e céu acrescentado. */",
        f"export const SCENE_GEOMETRY = {json.dumps(dict(landscape=dict(x=LX0, y=LY0), portrait=dict(ext=EXT, farX=FAR_X, dxl=DXL, dxr=DXR)))};",
        "",
        f"export const LAMPIAO_CHAMA = {json.dumps(layers['lampiaoChama'])};",
        f"export const FOGUEIRA_CHAMA = {json.dumps(layers['fogueiraChama'])};",
        f"export const NUVENS = {json.dumps(layers['nuvens'])};",
        "",
    ]
    with open(MANIFEST, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    main()
