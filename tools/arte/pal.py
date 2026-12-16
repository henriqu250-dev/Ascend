"""Paleta oficial aprovada (60 cores em 15 rampas)."""

RAMPS = {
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
    # pôr do sol (acrescentados em 15/12): ameixa, rosa, rosa-coral, pêssego
    "dusk": ["#5a2f6e", "#9a4682", "#d8667e", "#f6a77a"],
}


def rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


# Nome curto -> cor: "leaf3", "ink", "white"...
C: dict[str, tuple[int, int, int]] = {}
for name, ramp in RAMPS.items():
    if len(ramp) == 1:
        C[name] = rgb(ramp[0])
    for i, h in enumerate(ramp):
        C[f"{name}{i}"] = rgb(h)

ALLOWED = {rgb(h) for ramp in RAMPS.values() for h in ramp}
assert len(ALLOWED) == 64, len(ALLOWED)
