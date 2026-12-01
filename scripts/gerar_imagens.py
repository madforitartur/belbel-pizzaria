#!/usr/bin/env python3
"""Gera as ilustrações de exemplo do menu (desenhos originais, não são fotografias).

Uso: python3 scripts/gerar_imagens.py     (precisa de playwright e Pillow)
"""
import io
import math
import random
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

W, H, CX, CY = 960, 720, 480, 360
OUT = Path(__file__).resolve().parent.parent / "public" / "img" / "exemplos"


def f(v):
    return f"{v:.1f}"


def blob(r, x, y, radius, jitter=0.22, points=11, fill="#000", extra=""):
    """Forma irregular suave à volta de um centro."""
    pts = []
    for i in range(points):
        a = 2 * math.pi * i / points
        d = radius * (1 + r.uniform(-jitter, jitter))
        pts.append((x + d * math.cos(a), y + d * math.sin(a)))
    mid = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(pts, pts[1:] + pts[:1])]
    path = f"M{f(mid[-1][0])},{f(mid[-1][1])}"
    for p, m in zip(pts, mid):
        path += f"Q{f(p[0])},{f(p[1])} {f(m[0])},{f(m[1])}"
    return f'<path d="{path}Z" fill="{fill}" {extra}/>'


def group(x, y, angle, body, scale=1.0, shadow=True):
    sh = 'filter="url(#sombra)"' if shadow else ""
    return f'<g transform="translate({f(x)},{f(y)}) rotate({f(angle)}) scale({scale:.2f})" {sh}>{body}</g>'


def spread(r, n, radius, min_gap, taken=None):
    """Distribui n pontos dentro de um círculo sem grandes sobreposições."""
    pts = taken if taken is not None else []
    new = []
    gap = min_gap
    while len(new) < n:
        for _ in range(60):
            a, d = r.uniform(0, 2 * math.pi), radius * math.sqrt(r.random())
            p = (CX + d * math.cos(a), CY + d * math.sin(a))
            if all(math.dist(p, q) >= gap for q in pts):
                pts.append(p)
                new.append(p)
                break
        else:
            gap *= 0.85
    return new


# ---------- ingredientes ----------
def pepperoni(r):
    s = blob(r, 0, 0, 33, 0.04, 14, "url(#pepperoni)", 'stroke="#7d1d12" stroke-width="3"')
    for _ in range(11):
        a, d = r.uniform(0, 6.3), r.uniform(0, 24)
        s += f'<circle cx="{f(d*math.cos(a))}" cy="{f(d*math.sin(a))}" r="{f(r.uniform(1.5,4.5))}" fill="{r.choice(["#7f2115","#e08a63","#8e2a19"])}" opacity=".75"/>'
    return s + '<path d="M-20,-14Q-6,-27 14,-21" stroke="#fff" stroke-width="4" fill="none" opacity=".25" stroke-linecap="round"/>'


def fiambre(r):
    s = blob(r, 0, 0, 36, 0.28, 8, r.choice(["#e8938a", "#e3857f", "#ee9f93"]), 'stroke="#c4605c" stroke-width="2.5"')
    s += '<path d="M-22,4Q-4,-16 20,-6" stroke="#f8c4ba" stroke-width="7" fill="none" opacity=".8" stroke-linecap="round"/>'
    return s + '<path d="M-14,16Q4,6 18,14" stroke="#c96762" stroke-width="3" fill="none" opacity=".7"/>'


def cogumelo(r):
    cap = "M-30,2C-30,-30 30,-30 30,2C30,10 18,9 10,6L9,22C9,31 -9,31 -9,22L-10,6C-18,9 -30,10 -30,2Z"
    s = f'<path d="{cap}" fill="#ecd9b4" stroke="#9c7547" stroke-width="3"/>'
    return s + '<path d="M-22,-3C-16,-20 16,-20 22,-3" stroke="#b98d5a" stroke-width="3" fill="none"/><path d="M-4,4L-4,20M5,4L5,18" stroke="#c9a674" stroke-width="2"/>'


def manjericao(r):
    s = '<path d="M-40,0C-20,-30 20,-27 42,-2C20,26 -18,28 -40,0Z" fill="url(#folha)" stroke="#27501f" stroke-width="2"/>'
    s += '<path d="M-38,0Q0,-5 38,-2" stroke="#9cc46a" stroke-width="2.5" fill="none"/>'
    for x in (-18, -2, 14):
        s += f'<path d="M{x},-2q8,-9 16,-13M{x},-2q8,8 15,12" stroke="#8db75f" stroke-width="1.4" fill="none"/>'
    return s


def cebola(r):
    rad = r.uniform(20, 30)
    s = f'<path d="M{f(-rad)},0A{f(rad)},{f(rad)} 0 1 1 {f(rad*.5)},{f(rad*.87)}" stroke="#8d3f78" stroke-width="7" fill="none" stroke-linecap="round"/>'
    return s + f'<path d="M{f(-rad+5)},0A{f(rad-5)},{f(rad-5)} 0 1 1 {f((rad-5)*.5)},{f((rad-5)*.87)}" stroke="#ead7e6" stroke-width="3" fill="none" stroke-linecap="round"/>'


def azeitona(r):
    return ('<circle r="12" fill="none" stroke="#231f1c" stroke-width="10"/>'
            '<path d="M-12,-8A15,15 0 0 1 3,-15" stroke="#fff" stroke-width="2.5" fill="none" opacity=".35" stroke-linecap="round"/>')


def atum(r):
    s = ""
    for _ in range(9):
        s += blob(r, r.uniform(-24, 24), r.uniform(-18, 18), r.uniform(8, 17), 0.35, 7,
                  r.choice(["#c99a74", "#dcb58e", "#b98660", "#e6c5a0"]), 'stroke="#9c6f4c" stroke-width="1"')
    return s


def ananas(r):
    s = '<path d="M-30,16Q0,28 30,16L8,-24Q0,-28 -8,-24Z" fill="url(#ananas)" stroke="#d99a12" stroke-width="2.5"/>'
    return s + '<path d="M-16,13L-4,-15M0,18L0,-17M16,13L5,-15" stroke="#fbe27a" stroke-width="2" fill="none"/>'


def frango(r):
    s = blob(r, 0, 0, 29, 0.25, 9, r.choice(["#e7b56a", "#dca552", "#efc47e"]), 'stroke="#a96a28" stroke-width="3"')
    s += blob(r, r.uniform(-9, 9), r.uniform(-9, 9), 10, 0.4, 7, "#9a581d", 'opacity=".55"')
    return s + '<path d="M-14,-8Q-2,-18 12,-12" stroke="#fbe3b4" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>'


def bacon(r):
    wave = "M-45,-12C-25,-26 -10,2 10,-10S36,-20 45,-8L45,12C30,0 20,22 0,12S-30,0 -45,10Z"
    return (f'<path d="{wave}" fill="#a8372a" stroke="#6f1f17" stroke-width="2"/>'
            '<path d="M-43,-3C-25,-17 -10,10 10,-2S34,-10 43,1" stroke="#f0c9ae" stroke-width="5" fill="none"/>'
            '<path d="M-42,6C-26,-5 -12,12 4,8" stroke="#e3a98c" stroke-width="2.5" fill="none"/>')


def pimento(r):
    color, light = r.choice([("#3f8a34", "#8cc66a"), ("#c9332a", "#ee7a66")])
    return (f'<path d="M-34,12Q0,-30 34,12" stroke="{color}" stroke-width="13" fill="none" stroke-linecap="round"/>'
            f'<path d="M-28,8Q0,-24 28,8" stroke="{light}" stroke-width="3" fill="none" stroke-linecap="round"/>')


def oregaos(r, n=220, radius=235):
    s = ""
    for x, y in spread(r, n, radius, 5):
        s += f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r.uniform(2,5))}" ry="1.6" transform="rotate({r.randint(0,180)} {f(x)} {f(y)})" fill="{r.choice(["#4d6325","#687d31","#3c4d1c"])}" opacity=".85"/>'
    return s


TOPPINGS = {
    "margherita": [("mozza", 11), (manjericao, 9)],
    "fiambre-cogumelos": [(fiambre, 15), (cogumelo, 13), ("oregaos", 0)],
    "pepperoni": [(pepperoni, 21), ("oregaos", 0)],
    "atum": [(atum, 11), (cebola, 11), (azeitona, 16)],
    "tropical": [(fiambre, 15), (ananas, 16)],
    "frango-bacon": [(frango, 14), (bacon, 9), (pimento, 11)],
}


def pizza(r, key):
    s = f'<ellipse cx="{CX}" cy="{CY+14}" rx="342" ry="338" fill="#000" opacity=".28" filter="url(#desfocar)"/>'
    s += f'<circle cx="{CX}" cy="{CY}" r="336" fill="url(#tabua)"/>'
    for rr in range(40, 336, 17):  # veios da tábua
        s += f'<circle cx="{CX-70}" cy="{CY+50}" r="{rr*1.5:.0f}" fill="none" stroke="#6e4620" stroke-width="{r.uniform(.8,2.6):.1f}" opacity=".16" clip-path="url(#recorte)"/>'
    s += blob(r, CX, CY + 9, 308, 0.012, 22, "#000", 'opacity=".3" filter="url(#desfocar)"')
    s += blob(r, CX, CY, 305, 0.016, 24, "url(#massa)")
    for _ in range(46):  # bolhas tostadas no rebordo
        a, d = r.uniform(0, 6.283), r.uniform(268, 292)
        s += blob(r, CX + d * math.cos(a), CY + d * math.sin(a), r.uniform(6, 23), 0.4, 8,
                  r.choice(["#8a4512", "#a65c1c", "#6f340d"]), f'opacity="{r.uniform(.25,.7):.2f}" filter="url(#esbater)"')
    s += blob(r, CX, CY, 258, 0.025, 30, "#b4301c")
    s += blob(r, CX, CY, 245, 0.045, 34, "url(#queijo)")
    for x, y in spread(r, 26, 225, 52):
        s += blob(r, x, y, r.uniform(14, 36), 0.4, 9, r.choice(["#fff0bd", "#f6d878", "#fbe59c"]), 'opacity=".75" filter="url(#esbater)"')
    for x, y in spread(r, 24, 228, 46):
        s += blob(r, x, y, r.uniform(7, 19), 0.45, 8, r.choice(["#c9701c", "#dc9230", "#b4451c"]), f'opacity="{r.uniform(.3,.6):.2f}" filter="url(#esbater)"')
    taken = []
    for kind, n in TOPPINGS[key]:
        if kind == "mozza":
            for x, y in spread(r, n, 200, 105):
                s += blob(r, x, y, r.uniform(38, 54), 0.2, 10, "url(#mozza)", 'filter="url(#sombra)"')
        elif kind == "oregaos":
            s += oregaos(r)
        else:
            small = kind in (azeitona,)
            for x, y in spread(r, n, 212, 40 if small else 66, taken):
                s += group(x, y, r.uniform(0, 360), kind(r), r.uniform(.9, 1.08))
    for angle in (22, 82, 142):  # cortes das fatias
        a = math.radians(angle)
        dx, dy = 296 * math.cos(a), 296 * math.sin(a)
        s += f'<path d="M{f(CX-dx)},{f(CY-dy)}Q{CX+r.uniform(-9,9):.0f},{CY+r.uniform(-9,9):.0f} {f(CX+dx)},{f(CY+dy)}" stroke="#6d2e0b" stroke-width="2.5" fill="none" opacity=".38"/>'
    return s


# ---------- outros pratos ----------
def board(r, w=700, h=500):
    x, y = CX - w / 2, CY - h / 2
    s = f'<rect x="{x}" y="{y+16}" width="{w}" height="{h}" rx="46" fill="#000" opacity=".28" filter="url(#desfocar)"/>'
    s += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="46" fill="url(#tabua)"/>'
    for i in range(14):
        yy = y + 24 + i * (h - 48) / 13
        s += f'<path d="M{x+16},{f(yy)}C{x+w*.3},{f(yy+r.uniform(-18,18))} {x+w*.65},{f(yy+r.uniform(-18,18))} {x+w-16},{f(yy+r.uniform(-8,8))}" stroke="#6e4620" stroke-width="{r.uniform(1,3):.1f}" fill="none" opacity=".22"/>'
    return s


def plate(radius=300):
    return (f'<ellipse cx="{CX}" cy="{CY+16}" rx="{radius+4}" ry="{radius}" fill="#000" opacity=".26" filter="url(#desfocar)"/>'
            f'<circle cx="{CX}" cy="{CY}" r="{radius}" fill="url(#loica)"/>'
            f'<circle cx="{CX}" cy="{CY}" r="{radius-46}" fill="none" stroke="#c9c2b2" stroke-width="3" opacity=".8"/>')


def pao_alho(r):
    s = board(r)
    for i, x in enumerate((285, 415, 545, 675)):
        slice_ = '<ellipse rx="66" ry="168" fill="url(#massa)" stroke="#8a4a15" stroke-width="5"/><ellipse rx="49" ry="146" fill="url(#miolo)"/>'
        for _ in range(28):
            slice_ += f'<circle cx="{r.uniform(-34,34):.0f}" cy="{r.uniform(-120,120):.0f}" r="{r.uniform(2,8):.1f}" fill="#d99f45" opacity=".55"/>'
        for _ in range(4):
            slice_ += blob(r, r.uniform(-20, 20), r.uniform(-100, 100), r.uniform(18, 32), .4, 9, "#f7d768", 'opacity=".7" filter="url(#esbater)"')
        for _ in range(34):
            slice_ += blob(r, r.uniform(-38, 38), r.uniform(-125, 125), r.uniform(2.5, 6), .5, 6, r.choice(["#3f7a2a", "#5c9a37"]))
        s += group(x, CY + (-14 if i % 2 else 12), 17 + r.uniform(-4, 4), slice_)
    return s


def batatas(r):
    s = plate()
    for i in range(78):
        spread_ = 1 - i / 150
        x, y = CX + r.gauss(0, 78) * spread_, CY + r.gauss(0, 62) * spread_
        length = r.uniform(110, 200)
        stick = (f'<rect x="{-length/2:.0f}" y="-13" width="{length:.0f}" height="26" rx="6" fill="{r.choice(["#f2b73b","#f7c94f","#e9a62c","#fad566"])}" stroke="#bd7a17" stroke-width="2"/>'
                 f'<rect x="{-length/2+8:.0f}" y="-8" width="{length-16:.0f}" height="6" rx="3" fill="#ffe7a0" opacity=".75"/>'
                 f'<rect x="{length/2-14:.0f}" y="-11" width="12" height="22" rx="4" fill="#b86f14" opacity=".4"/>')
        s += group(x, y, r.uniform(0, 180), stick)
    for _ in range(70):
        s += f'<circle cx="{CX+r.gauss(0,90):.0f}" cy="{CY+r.gauss(0,75):.0f}" r="{r.uniform(1,2.6):.1f}" fill="#fff" opacity=".85"/>'
    return s


def tosta(r):
    s = plate(316)
    for flip, dx, dy in ((0, -34, -26), (180, 34, 26)):
        half = ('<path d="M-182,-150L166,-150Q190,-148 174,-128L-136,176Q-160,196 -176,170L-182,-150Z" fill="#f3b92f" transform="translate(7,17)"/>'
                '<path d="M-180,-140L150,-140L-168,174Z" fill="#df7a72" transform="translate(3,9)"/>'
                '<path d="M-182,-150L166,-150Q190,-148 174,-128L-136,176Q-160,196 -176,170L-182,-150Z" fill="url(#torrada)" stroke="#96551a" stroke-width="9" stroke-linejoin="round"/>')
        for k in range(4):
            o = k * 66
            half += f'<path d="M{-154+o},-128L{-164},{-118+o}" stroke="#7d3f10" stroke-width="17" stroke-linecap="round" opacity=".72"/>'
        s += group(CX + dx, CY + dy, flip, half, .92)
    return s


def mousse(r):
    s = plate(310)
    s += f'<circle cx="{CX}" cy="{CY+10}" r="214" fill="#000" opacity=".22" filter="url(#desfocar)"/>'
    s += f'<circle cx="{CX}" cy="{CY}" r="212" fill="#eef6f5" opacity=".85" stroke="#9db4b4" stroke-width="5"/>'
    s += f'<circle cx="{CX}" cy="{CY}" r="188" fill="url(#chocolate)"/>'
    for i in range(5):
        rr = 150 - i * 28
        s += f'<path d="M{CX-rr},{CY+i*5}A{rr},{rr*.86:.0f} {i*24} 1 1 {CX+rr*.7:.0f},{CY+rr*.62:.0f}" stroke="#8a5638" stroke-width="{15-i*2}" fill="none" stroke-linecap="round" opacity=".6"/>'
    for x, y in spread(r, 34, 96, 15):
        curl = f'<path d="M-17,0Q0,{r.uniform(-17,-7):.0f} 17,{r.uniform(-4,5):.0f}" stroke="{r.choice(["#2c150a","#4a2513","#1f0e06"])}" stroke-width="{r.uniform(4,9):.0f}" fill="none" stroke-linecap="round"/>'
        s += group(x - 18, y - 10, r.uniform(0, 360), curl)
    for angle in (-32, 38):
        s += group(CX + 66, CY - 52, angle, manjericao(r), 1.15)
    s += f'<path d="M{CX-178},{CY-82}A196,196 0 0 1 {CX-48},{CY-190}" stroke="#fff" stroke-width="13" fill="none" opacity=".75" stroke-linecap="round"/>'
    return s


def ice(r, x, y, size, angle):
    cube = (f'<rect x="{-size/2}" y="{-size/2}" width="{size}" height="{size}" rx="14" fill="#fff" opacity=".34" stroke="#fff" stroke-width="3"/>'
            f'<path d="M{-size/2+12},{-size/2+14}L{size/2-20},{-size/2+14}" stroke="#fff" stroke-width="6" opacity=".7" stroke-linecap="round"/>')
    return group(x, y, angle, cube, 1, False)


def glass(r, x, top, bottom, half, liquid, level):
    taper = half * .76
    body = f"M{x-half},{top}L{x-taper},{bottom}Q{x},{bottom+24} {x+taper},{bottom}L{x+half},{top}"
    lh = half - (half - taper) * (level - top) / (bottom - top) - 8
    s = f'<ellipse cx="{x+12}" cy="{bottom+22}" rx="{half}" ry="26" fill="#000" opacity=".3" filter="url(#desfocar)"/>'
    s += f'<path d="{body}Z" fill="#fff" opacity=".28"/>'
    s += f'<path d="M{x-lh},{level}L{x-taper+8},{bottom-8}Q{x},{bottom+12} {x+taper-8},{bottom-8}L{x+lh},{level}Z" fill="{liquid}"/>'
    s += f'<ellipse cx="{x}" cy="{level}" rx="{lh}" ry="17" fill="#fff" opacity=".3"/>'
    for dx, dy, size, a in ((-.34, 42, 74, -16), (.3, 62, 66, 22), (-.02, 128, 62, 8)):
        s += ice(r, x + dx * half, level + dy, size, a)
    s += f'<path d="{body}" fill="none" stroke="#fff" stroke-width="5" opacity=".9"/>'
    s += f'<ellipse cx="{x}" cy="{top}" rx="{half}" ry="20" fill="none" stroke="#fff" stroke-width="5"/>'
    s += f'<path d="M{x-half+24},{top+42}L{x-taper+22},{bottom-34}" stroke="#fff" stroke-width="12" opacity=".55" stroke-linecap="round"/>'
    return s


def bubbles(r, x, y1, y2, spread_x, n):
    return "".join(f'<circle cx="{x+r.uniform(-spread_x,spread_x):.0f}" cy="{r.uniform(y1,y2):.0f}" r="{r.uniform(2,5.5):.1f}" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/>' for _ in range(n))


def agua(r):
    bottle = "M346,128h66v50c0,26 44,42 44,92V588q0,34 -34,34H336q-34,0 -34,-34V270c0,-50 44,-66 44,-92Z"
    s = '<ellipse cx="392" cy="624" rx="96" ry="25" fill="#000" opacity=".3" filter="url(#desfocar)"/>'
    s += f'<path d="{bottle}" fill="url(#garrafa)" stroke="#e8fbff" stroke-width="5"/>'
    s += '<rect x="343" y="98" width="72" height="40" rx="9" fill="#2d6f9e"/><path d="M356,104v28M372,104v28M388,104v28M402,104v28" stroke="#6fa8cd" stroke-width="3"/>'
    s += '<rect x="302" y="356" width="154" height="116" fill="#f7fbfc" opacity=".94"/><path d="M379,380C399,408 409,420 409,434a30,30 0 0 1 -60,0C349,420 359,408 379,380Z" fill="#3a87b8"/>'
    s += '<path d="M326,284V586" stroke="#fff" stroke-width="13" opacity=".65" stroke-linecap="round"/>'
    return s + glass(r, 595, 330, 604, 92, "#b9e4f0", 400) + bubbles(r, 595, 420, 585, 56, 20)


def refrigerante(r):
    s = '<path d="M505,360L596,76l52,-18" stroke="#b02f22" stroke-width="22" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    s += glass(r, CX, 190, 614, 148, "url(#cola)", 262)
    s += f'<ellipse cx="{CX}" cy="262" rx="132" ry="20" fill="#d9a56c" opacity=".85"/>' + bubbles(r, CX, 290, 590, 96, 70)
    lemon = ('<circle r="64" fill="#e9c01f"/><circle r="54" fill="#fff6b8"/><circle r="47" fill="#f5dc4a"/>'
             + "".join(f'<path d="M0,0L{47*math.cos(a):.0f},{47*math.sin(a):.0f}" stroke="#fff6b8" stroke-width="4"/>' for a in [i * math.pi / 4 for i in range(8)]))
    return s + group(CX - 138, 196, 12, lemon)


DEFS = """<defs>
<filter id="sombra" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="3" dy="6" stdDeviation="4" flood-color="#2a1204" flood-opacity=".38"/></filter>
<filter id="desfocar" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="15"/></filter>
<filter id="esbater" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="grao" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>
<clipPath id="recorte"><circle cx="480" cy="360" r="336"/></clipPath>
<radialGradient id="fundo" cx=".4" cy=".35" r=".85"><stop offset="0" stop-color="#4a4030"/><stop offset="1" stop-color="#1f1b13"/></radialGradient>
<radialGradient id="tabua" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#d6a967"/><stop offset="1" stop-color="#a97538"/></radialGradient>
<radialGradient id="massa" cx=".45" cy=".4" r=".62"><stop offset=".7" stop-color="#f0c473"/><stop offset=".9" stop-color="#d99a45"/><stop offset="1" stop-color="#a9621f"/></radialGradient>
<radialGradient id="queijo" cx=".45" cy=".42" r=".65"><stop offset="0" stop-color="#fbe08a"/><stop offset=".75" stop-color="#f3c556"/><stop offset="1" stop-color="#e29b34"/></radialGradient>
<radialGradient id="mozza" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fffdf2"/><stop offset="1" stop-color="#f1dfa8"/></radialGradient>
<radialGradient id="pepperoni" cx=".42" cy=".4" r=".65"><stop offset="0" stop-color="#c8442a"/><stop offset="1" stop-color="#9c2616"/></radialGradient>
<radialGradient id="miolo" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#fdeeb6"/><stop offset="1" stop-color="#edc66f"/></radialGradient>
<radialGradient id="torrada" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#f4cd7e"/><stop offset="1" stop-color="#d08c36"/></radialGradient>
<radialGradient id="loica" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".82" stop-color="#ece7da"/><stop offset="1" stop-color="#cfc8b6"/></radialGradient>
<radialGradient id="chocolate" cx=".42" cy=".38" r=".65"><stop offset="0" stop-color="#7a4a2e"/><stop offset="1" stop-color="#3a1d0e"/></radialGradient>
<linearGradient id="folha" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6ca83c"/><stop offset="1" stop-color="#2f6a24"/></linearGradient>
<linearGradient id="ananas" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe566"/><stop offset="1" stop-color="#f3b81f"/></linearGradient>
<linearGradient id="cola" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a1c0a"/><stop offset=".45" stop-color="#8a3c14"/><stop offset="1" stop-color="#35130a"/></linearGradient>
<linearGradient id="garrafa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8fcbe0" stop-opacity=".75"/><stop offset=".5" stop-color="#d9f3fa" stop-opacity=".6"/><stop offset="1" stop-color="#6fb2cc" stop-opacity=".8"/></linearGradient>
</defs>"""

DISHES = {
    **{k: (lambda key: lambda r: pizza(r, key))(k) for k in TOPPINGS},
    "pao-alho": pao_alho, "batatas": batatas, "tosta": tosta,
    "agua": agua, "refrigerante": refrigerante, "mousse": mousse,
}


def svg(name):
    r = random.Random(name)  # semente fixa: as imagens são reproduzíveis
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{DEFS}'
            f'<rect width="{W}" height="{H}" fill="url(#fundo)"/>{DISHES[name](r)}'
            f'<rect width="{W}" height="{H}" filter="url(#grao)" opacity=".16" style="mix-blend-mode:soft-light"/></svg>')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": W, "height": H})
        for name in DISHES:
            page.set_content(f'<body style="margin:0">{svg(name)}</body>')
            png = page.screenshot()
            Image.open(io.BytesIO(png)).convert("RGB").save(OUT / f"{name}.webp", quality=80, method=6)
            print(name, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
        browser.close()


if __name__ == "__main__":
    main()
