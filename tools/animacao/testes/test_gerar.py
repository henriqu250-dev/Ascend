"""Testes do gerador de quadros (tools/animacao/gerar.py): poses montadas só com peças do oficial, curvas de
suavização, folha justa que volta exatamente aos quadros e os dados que o app lê."""
from __future__ import annotations

import os
import sys
import tempfile
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import gerar  # noqa: E402
import rig  # noqa: E402


def toy() -> np.ndarray:
    """Personagem de brinquedo 12x10: corpo 2 cores, braço de outra cor, rosto de 2 pixels."""
    a = np.zeros((10, 12, 4), np.uint8)
    a[2:10, 3:9] = (200, 50, 50, 255)
    a[5:10, 3:9] = (150, 40, 40, 255)
    a[3, 4] = a[3, 7] = (10, 10, 10, 255)  # olhos
    a[4:7, 9:12] = (40, 200, 40, 255)  # braço saindo do corpo
    a[4:7, 8] = (40, 200, 40, 255)  # ombro na frente do corpo
    return a


RAIZ_TESTE = tempfile.mkdtemp(prefix="gerar-")


def setUpModule():
    os.makedirs(os.path.join(RAIZ_TESTE, "public", "game", "teste"), exist_ok=True)
    from PIL import Image
    Image.fromarray(toy()).save(os.path.join(RAIZ_TESTE, "public", "game", "teste", "toy.png"))


def toy_char(**kw) -> gerar.Character:
    return gerar.Character(
        "teste/toy",
        raiz=RAIZ_TESTE,
        pad=(4, 3, 5, 2),
        pieces=[gerar.Piece("braco", [(8, 4), (12, 4), (12, 7), (8, 7)], pivot=(8.5, 5.5), z=2, fill=[(8, 4), (9, 4), (9, 7), (8, 7)])],
        body=gerar.Piece("corpo", [], pivot=(6, 9), z=1),
        face=[(4, 3), (8, 3), (8, 4), (4, 4)],
        **kw,
    )


class Pose(unittest.TestCase):
    def test_pose_neutra_e_o_oficial_no_lugar(self):
        c = toy_char()
        q = c.render({})
        self.assertEqual(q.img.shape, (10 + 3 + 2, 12 + 4 + 5, 4))
        np.testing.assert_array_equal(q.img[3:13, 4:16], toy())
        self.assertEqual(int(q.img[..., 3].sum()), int(toy()[..., 3].sum()))
        self.assertEqual(q.face_offset, (4, 3))

    def test_mover_peca_tapa_o_buraco_com_cores_do_corpo(self):
        c = toy_char()
        q = c.render({"braco": (0, 2, 0)})
        # onde o ombro estava (coluna 8, linhas 4-5; a 6 é coberta pelo braço que desceu) há cor do corpo
        ombro = q.img[3 + 4:3 + 6, 4 + 8]
        self.assertTrue((ombro[:, 3] == 255).all())
        self.assertFalse(((ombro[:, :3] == (40, 200, 40)).all(axis=1)).any())
        # o braço desceu 2
        np.testing.assert_array_equal(q.img[3 + 6, 4 + 10], (40, 200, 40, 255))

    def test_girar_nao_cria_cor_nem_semitransparencia(self):
        c = toy_char()
        for ang in (5, 17.5, -30, 90):
            q = c.render({"braco": (0, 0, ang)})
            cores = set(map(tuple, q.img[q.img[..., 3] > 0][:, :3].tolist()))
            self.assertTrue(cores <= set(map(tuple, toy()[toy()[..., 3] > 0][:, :3].tolist())), ang)
            self.assertFalse(((q.img[..., 3] > 0) & (q.img[..., 3] < 255)).any())

    def test_corpo_inteiro_desloca_o_rosto(self):
        c = toy_char()
        q = c.render({"corpo": (2, -1, 0), "braco": (2, -1, 0)})
        self.assertEqual(q.face_offset, (6, 2))
        np.testing.assert_array_equal(q.img[2:12, 6:18], toy())

    def test_rosto_nunca_gira(self):
        c = gerar.Character("teste/toy", raiz=RAIZ_TESTE, pad=(4, 3, 5, 2), pieces=[], body=gerar.Piece("corpo", [], pivot=(6, 9), z=1, face=True), face=[(4, 3), (8, 3), (8, 4), (4, 4)])
        with self.assertRaises(ValueError):
            c.render({"corpo": (0, 0, 10)})


class Curvas(unittest.TestCase):
    def test_pontas_e_passar_do_ponto(self):
        for f in (gerar.ease_in, gerar.ease_out, gerar.ease_in_out, gerar.back_out):
            self.assertAlmostEqual(f(0), 0, places=6)
            self.assertAlmostEqual(f(1), 1, places=6)
        self.assertGreater(max(gerar.back_out(u / 100) for u in range(101)), 1.0, "volta passa do ponto")
        self.assertLess(gerar.ease_out(0.5), 1)
        self.assertGreater(gerar.ease_out(0.5), gerar.ease_in(0.5), "sai rápido e desacelera")

    def test_trilha_com_chaves(self):
        tr = gerar.Track([(0, 0.0), (100, 10.0, gerar.linear), (200, 10.0)])
        self.assertEqual(tr(0), 0)
        self.assertEqual(tr(50), 5)
        self.assertEqual(tr(150), 10)
        self.assertEqual(tr(999), 10)


class Folha(unittest.TestCase):
    def test_folha_volta_aos_quadros(self):
        c = toy_char()
        quadros = [c.render({}), c.render({"braco": (0, 1, 30)}), c.render({"corpo": (1, 0, 0), "braco": (1, 0, 0)})]
        atlas, rects = rig.pack([q.img for q in quadros])
        for q, r in zip(quadros, rects):
            back = gerar.unpack(atlas, r, q.img.shape)
            np.testing.assert_array_equal(back, q.img)

    def test_saida_completa_tem_dados_e_verificacao(self):
        c = toy_char()
        neutro = c.render({})
        clips = {
            "entrance": [gerar.Q(c.render({"corpo": (0, 3, 0), "braco": (0, 3, 0)}), 120), gerar.Q(neutro, 200, "encaixe")],
            "idle": [gerar.Q(neutro, 300), gerar.Q(c.render({"braco": (0, 0, 10)}), 300)],
            "attack": [gerar.Q(neutro, 100), gerar.Q(c.render({"braco": (0, 0, -40)}), 100, "golpe")],
            "hit": [gerar.Q(c.render({"corpo": (1, 0, 0), "braco": (1, 0, 0)}), 120)],
            "defeat": [gerar.Q(c.render({"corpo": (0, 2, 0), "braco": (0, 2, 0)}), 300)],
            "exit": [gerar.Q(neutro, 100)],
        }
        tmp = RAIZ_TESTE
        if True:
            out = gerar.write_outputs(c, "toy", clips, raiz=tmp, ts_name="TOY")
            ts = open(os.path.join(tmp, "src", "features", "game", "anim", "monstros", "dados", "toy.ts")).read()
            self.assertIn('sprite: "teste/toy"', ts)
            self.assertIn('"game/animacao/toy/folha.png"', ts)
            self.assertIn('{ frame: 1, name: "encaixe" }', ts)
            # quadros iguais viram um só na folha (o neutro aparece em 4 clipes)
            self.assertLess(out["unicos"], sum(len(v) for v in clips.values()))
            # a verificação reconstrói cada quadro a partir das folhas publicadas
            import verificar
            art = os.path.join(tmp, "art", "animacao", "toy")
            self.assertEqual(verificar.check_character(art, raiz=tmp), [])
            # e a verificação falha se a folha publicada mudar depois
            from PIL import Image
            folha = os.path.join(tmp, "public", "game", "animacao", "toy", "folha.png")
            a = np.array(Image.open(folha).convert("RGBA"))
            ys, xs = np.where(a[..., 3] > 0)
            a[ys[0], xs[0]] = (200, 50, 50, 255) if tuple(a[ys[0], xs[0], :3]) != (200, 50, 50) else (150, 40, 40, 255)
            Image.fromarray(a).save(folha)
            self.assertTrue(any("folha" in f for f in verificar.check_character(art, raiz=tmp)))


if __name__ == "__main__":
    unittest.main()
