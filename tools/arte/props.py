"""Peças do cenário desenhadas à mão (luz vindo de cima e da esquerda)."""
from spr import grid

LEAF = {"o": "leaf0", "h": "leaf1", "G": "leaf2", "L": "leaf3", "l": "leaf4", "y": "leaf5"}

# Tufos de grama (sobre o verde-base leaf3)
TUFT = {"d": "leaf2", "l": "leaf4", "h": "leaf1"}
TUFT_A = grid("""
..l..
l.d.l
d.d.d
.ddd.
""", TUFT)
TUFT_B = grid("""
l.l
d.d
.d.
""", TUFT)
TUFT_C = grid("""
.l..
dd.l
.dd.
""", TUFT)

# Flores: pétalas, miolo e caule
def flower(petal: str, light: str, core: str) -> object:
    return grid("""
.p.
pcP
.s.
.s.
""", {"p": petal, "P": light, "c": core, "s": "leaf2"})

FLOWER_WHITE = flower("bone3", "white", "gold3")
FLOWER_RED = flower("red2", "red3", "gold3")
FLOWER_YELLOW = flower("gold3", "gold4", "gold1")
FLOWER_PURPLE = flower("purp3", "purp3", "gold3")

FLOWER_PATCH = grid("""
.p.....w.
pcP...wcw
.s..p..s.
.s.pcP.s.
....s....
""", {"p": "red2", "P": "red3", "c": "gold3", "s": "leaf2", "w": "bone3"})

# Cacho de folhas grande (16x13) e pequeno (12x10)
CLUMP_L = grid("""
.....oooooo.....
...ooLLLLLLoo...
..oLLllLLLGGGo..
.oLllLLLGGGGGGo.
.oLlLLGGGGhhGGo.
oLLLGGGGGhLLGGGo
oLLGGGhhhLLGGGho
oLGGGhLLGGGGGhho
oGGGhLLGGGGGhhho
.oGGGGGGGGhhhho.
.ohhGGGGhhhhhho.
..oohhhhhhhhoo..
....oooooooo....
""", LEAF)

CLUMP_S = grid("""
...oooooo...
..oLLLLGGo..
.oLllLGGGGo.
oLlLGGGhGGho
oLLGGhLLGGho
oLGGhLGGGhho
oGGGGGGGhhho
.ohGGGhhhho.
..oohhhhoo..
....oooo....
""", LEAF)

# Tronco com raízes
TRUNK = grid("""
...oWWWo...
...oFDdwo..
...oFDdwo..
...oDDdwo..
...oFDdwo..
...oDDwwo..
...oFDdwo..
...oDDdwo..
..oFDDdwwo.
.oFDDDddwwo
oDDooDdoowo
oo...oo..oo
""", {"o": "wood0", "W": "leaf0", "w": "wood1", "d": "wood1", "D": "wood2", "F": "wood3"})

ROCK = grid("""
...aaaa...
.aallMMa..
aMIlMMAAa.
aMIMMAAAa.
aMMAAAaaa.
.aaaaaaa..
""", {"a": "stone1", "A": "stone2", "M": "stone3", "I": "stone4", "l": "leaf4"})

BUSH = grid("""
....oooooo....
..ooLLLLGGoo..
.oLllLLGGGGGo.
oLlLLGrGGGhGGo
oLLGGrRrGhLGho
oLGGGGrGhLGGho
oGGhGGGGGGGhho
.ohhGGhhGhhho.
..ooohhhhhoo..
.....oooo.....
""", {**LEAF, "r": "red1", "R": "red3"})

MUSHROOM = grid("""
.rrr.
rRQRr
.rrr.
..w..
.wWw.
""", {"r": "red1", "R": "red2", "Q": "bone3", "w": "bone1", "W": "bone2"})

# Lápides
STONE = {"z": "stone0", "a": "stone1", "A": "stone2", "M": "stone3", "I": "stone4", "x": "stone1", "l": "leaf4", "g": "leaf2"}
TOMB_RIP = grid("""
....zzzzzzz....
..zzMIIIIMMzz..
.zMIIMMMMMMAAz.
.zMIMMMMMMMMAz.
zMIMMMMMMMMMAaz
zMIxxMMxMxxMAaz
zMIxMxMxMxMxAaz
zMMxxMMxMxxMAaz
zMMxMxMxMxMMAaz
zMMxMxMxMxMMAaz
zMMMMMMMMMMAAaz
zMMMMMxMMMMAAaz
zMMMMMMxMMAAAaz
zAMMMMMMMAAAaaz
gzAAAAAAAAAaazg
zzzzzzzzzzzzzzz
""", STONE)

TOMB_CROSS = grid("""
...zzz...
...zIz...
.zzzMzzz.
.zIMMMAz.
.zzzMzzz.
...zMz...
...zMz...
...zMz...
...zAz...
..zzAzz..
.zAAAAaz.
zzzzzzzzz
""", STONE)

TOMB_SMALL = grid("""
..zzzzz..
.zMIIMAz.
zMIMMMAaz
zMMxxMAaz
zMMMMMAaz
zMMMMAAaz
zAAAAAaaz
zzzzzzzzz
""", STONE)

# Monte de terra da cova, com a mão do zumbi saindo
GRAVE = grid("""
.......g.g....
......gLgLg...
.......gGGg...
........gGg...
....wwwwgGgw..
..wwDDDdgGgDw.
.wDFDDdDdddDdw
wDDDdDDddDdddw
wddddddddddddw
.wwwwwwwwwwww.
""", {"w": "dirt0", "d": "dirt1", "D": "dirt2", "F": "dirt3",
      "g": "rot0", "G": "rot2", "L": "rot3"})

# Cerca de madeira
FENCE_POST = grid("""
.ww.
wFDw
wDdw
wDdw
wDdw
wDdw
wddw
wwww
""", {"w": "wood0", "F": "wood3", "D": "wood2", "d": "wood1"})
FENCE_RAIL = grid("""
wwwwwwwwwwww
FDDDFDDDDDDd
wwwwwwwwwwww
""", {"w": "wood0", "F": "wood3", "D": "wood2", "d": "wood1"})

# Vela acesa sobre a lápide (calor no cemitério)
CANDLE = grid("""
.y.
yYy
.Y.
.W.
.W.
bWb
""", {"y": "gold2", "Y": "gold4", "W": "bone3", "b": "bone1"})

TRUNK_TALL = grid("""
...oowwo...
...oFDdwo..
...oFDdwo..
...oDDdwo..
...oFDdwo..
...oFDwwo..
...oDDdwo..
...oFDdwo..
...oFDdwo..
...oDDwwo..
...oFDdwo..
...oDDdwo..
...oFDdwo..
..oFDDdwwo.
.oFDDDddwwo
oDDooDdoowo
oo...oo..oo
""", {"o": "wood0", "w": "wood1", "d": "wood1", "D": "wood2", "F": "wood3"})

TALL_GRASS = grid("""
.l....l...
.dl..ld.l.
..d.ld..d.
l.dld..dl.
dl.dd.dd..
.ddddddd..
..hhhhh...
""", {"d": "leaf2", "l": "leaf4", "h": "leaf1"})

LILY = grid("""
.LLL.L
LlLLLL
.LLLL.
""", {"L": "leaf3", "l": "leaf4"})

LILY_FLOWER = grid("""
..W..
.WPW.
LLWLL
.LLL.
""", {"L": "leaf3", "W": "white", "P": "red3"})

REEDS = grid("""
.D....
.D..D.
.D..D.
.dD.D.
.l.Dd.
.l.dl.
ll.ll.
.lll.l
..ll.l
.hhhh.
""", {"D": "wood2", "d": "wood1", "l": "leaf2", "h": "leaf1"})

SIGN = grid("""
.oooooooooooooooooooo.
oFFFFFFFFFFFFFFFFFFDDo
oFDDDDDDDDDDDDDDDDDDdo
oFDDDDDDDDDDDDDDDDDDdo
oFDDDDDDDDDDDDDDDDDDdo
oFDDDDDDDDDDDDDDDDDDdo
oFDDDDDDDDDDDDDDDDDDdo
oFDDDDDDDDDDDDDDDDDDdo
oFDDDDDDDDDDDDDDDDDDdo
.oddddddddddddddddddo.
.........oFdo.........
.........oDdo.........
.........oDdo.........
.........oDdo.........
.........oddo.........
........oooooo........
""", {"o": "wood0", "F": "wood3", "D": "wood2", "d": "wood1"})

STUMP = grid("""
..oooooo..
.oFFFFFDo.
oFDdDDdDdo
oDFFFFFDdo
oDDDDDDDdo
owDDDdDdwo
oowDwDwwoo
.oo.oo.oo.
""", {"o": "wood0", "F": "wood3", "D": "wood2", "d": "wood1", "w": "wood1"})

DEAD_TREE = grid("""
.o.......o..
.oo...o.oo..
..oo.oo.o...
...ooo.oo...
....oDoo....
....oDdo..o.
....oDdooo..
....oDdo....
....oDdo....
...oDDddo...
..oDDdDddo..
.oo.oo.oo...
""", {"o": "wood0", "D": "wood1", "d": "wood0"})


CLUMP_M = grid("""
....ooooo.....
..ooLLLLGoo...
.oLllLLGGGGo..
.oLLLGGhhGGGo.
oLLGGhLLGGGGo.
oLGGGLGGGGhho.
oGGhhGGGGhLGho
oGGLLGGGhLGGho
.oGGGGGhhGGhho
.ohhGGhhhhhhho
..oohhhhhhhoo.
....oooooo....
""", LEAF)
