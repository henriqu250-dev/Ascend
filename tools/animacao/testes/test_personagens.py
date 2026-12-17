"""Testes dos personagens gerados (plano da fase 2, seção 6): para cada pasta art/animacao/<id>/ —
- todos os clipes existem, com durações positivas;
- continuidade: de um quadro para o seguinte o rosto não salta mais que LIMITE pixels, a não ser nos saltos
  declarados (o quique, o golpe);
- a espera emenda: o último quadro volta ao primeiro sem salto;
- o primeiro quadro da espera é a pose oficial, pixel a pixel;
- cada clipe tem os eventos previstos pelo personagem (EVENTOS em tools/animacao/monstros/<id>.py), na ordem;
- os dados do app (src/features/game/anim/monstros/dados/<id>.ts) existem e falam das mesmas folhas.
"""
from __future__ import annotations

import glob
import json
import os
import shutil
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import gerar  # noqa: E402
import rig  # noqa: E402
import verificar  # noqa: E402

LIMITE = 6
PASTAS = sorted(os.path.dirname(p) for p in glob.glob(os.path.join(rig.RAIZ, "art", "animacao", "*", "verificacao.json")))


def meta_of(d: str) -> dict:
    with open(os.path.join(d, "verificacao.json")) as fh:
        return json.load(fh)


class Personagens(unittest.TestCase):
    def test_ha_personagens_gerados_com_dados_do_app(self):
        for d in PASTAS:
            cid = os.path.basename(d)
            ts = os.path.join(rig.RAIZ, "src", "features", "game", "anim", "monstros", "dados", f"{cid}.ts")
            self.assertTrue(os.path.exists(ts), f"{cid}: faltam os dados do app")
            with open(ts) as fh:
                src = fh.read()
            for s in meta_of(d)["sheets"]:
                self.assertIn(s["file"], src)

    def test_clipes_completos(self):
        for d in PASTAS:
            m = meta_of(d)
            for n in gerar.CLIPS:
                self.assertTrue(m["clips"].get(n), f"{d}: sem {n}")
                self.assertTrue(all(q["ms"] > 0 for q in m["clips"][n]), f"{d}: {n} com duração zero")

    def test_continuidade_do_rosto(self):
        for d in PASTAS:
            m = meta_of(d)
            offs = [tuple(f["face_offset"]) for f in m["frames"]]
            for n, qs in m["clips"].items():
                for a, b in zip(qs, qs[1:]):
                    if b["jump"]:
                        continue
                    (ax, ay), (bx, by) = offs[a["frame"]], offs[b["frame"]]
                    salto = max(abs(ax - bx), abs(ay - by))
                    self.assertLessEqual(salto, LIMITE, f"{os.path.basename(d)} {n}: rosto saltou {salto} px do quadro {a['frame']} para o {b['frame']}")

    def test_espera_emenda(self):
        for d in PASTAS:
            m = meta_of(d)
            offs = [tuple(f["face_offset"]) for f in m["frames"]]
            q = m["clips"]["idle"]
            (ax, ay), (bx, by) = offs[q[-1]["frame"]], offs[q[0]["frame"]]
            self.assertLessEqual(max(abs(ax - bx), abs(ay - by)), 1, f"{os.path.basename(d)}: a espera não emenda")

    def test_primeiro_quadro_da_espera_e_o_oficial(self):
        for d in PASTAS:
            m = meta_of(d)
            off = np.array(Image.open(os.path.join(rig.RAIZ, m["official"])).convert("RGBA"))
            f = m["frames"][m["clips"]["idle"][0]["frame"]]
            img = np.array(Image.open(os.path.join(d, f["file"])).convert("RGBA"))
            l, t = m["pad"][0], m["pad"][1]
            h, w = off.shape[:2]
            np.testing.assert_array_equal(img[t:t + h, l:l + w], off, err_msg=os.path.basename(d))
            img[t:t + h, l:l + w] = 0
            self.assertEqual(int(img[..., 3].sum()), 0, f"{os.path.basename(d)}: pixels fora do oficial no quadro 0 da espera")

    def test_eventos_previstos(self):
        for d in PASTAS:
            cid = os.path.basename(d)
            mod = gerar.load_monster(cid)
            m = meta_of(d)
            for n, want in mod.EVENTOS.items():
                got = [q["event"] for q in m["clips"][n] if q["event"]]
                self.assertEqual(got, list(want), f"{cid} {n}")

    def test_defeitos_de_proposito_nos_quadros_reais(self):
        """Uma cor nova, um pixel do rosto mudado e um pixel semitransparente num quadro gerado de verdade: a
        verificação tem de falhar em cada um (e passar na cópia sem defeito)."""
        for d in PASTAS:
            m = meta_of(d)
            i = m["clips"]["idle"][0]["frame"]
            fx, fy = m["frames"][i]["face_offset"]
            off = np.array(Image.open(os.path.join(rig.RAIZ, m["official"])).convert("RGBA"))
            face = rig.poly_mask(off.shape, [tuple(p) for p in m["face"]]) & (off[..., 3] > 0)
            ys, xs = np.where(face)
            y, x = int(ys[len(ys) // 2]) + fy, int(xs[len(xs) // 2]) + fx
            palette = set(map(tuple, off[off[..., 3] > 0][:, :3].tolist()))
            other = next(tuple(c) for c in sorted(palette) if c != tuple(off[y - fy, x - fx, :3]))

            def mutate(px, label):
                with tempfile.TemporaryDirectory() as tmp:
                    cp = os.path.join(tmp, os.path.basename(d))
                    shutil.copytree(d, cp)
                    f = os.path.join(cp, m["frames"][i]["file"])
                    a = np.array(Image.open(f).convert("RGBA"))
                    if px is not None:
                        a[y, x] = px
                        Image.fromarray(a).save(f)
                    return verificar.check_character(cp)

            self.assertEqual(mutate(None, "sem defeito"), [], os.path.basename(d))
            nova_cor = next((r, g, 7) for r in range(256) for g in range(256) if (r, g, 7) not in palette)
            nova = mutate((*nova_cor, 255), "cor nova")
            self.assertTrue(any("cor nova" in f for f in nova), nova)
            rosto = mutate((*other, 255), "rosto")
            self.assertTrue(any("rosto" in f for f in rosto), rosto)
            semi = mutate((*off[y - fy, x - fx, :3], 128), "semitransparente")
            self.assertTrue(any("semitransparentes" in f for f in semi), semi)


if __name__ == "__main__":
    unittest.main()
