#!/usr/bin/env python3
"""Builds the Readmint designs, the render manifest and profile/README.md of the organization page.

Edit the facts below, then run:  python3 readmint/build.py
and commit what changed; the workflow renders the pictures. Standard library only.

Every section is drawn twice: 840 px wide, and 320 px wide for phones (<name>-m). The page is one picture of the
sea cut into stacked files, so neighbours share their background colour and nothing stands between them.
"""
import json
import math
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)

# ---------------------------------------------------------------- facts

DOCS, DISCORD, GH = "https://docs.aquatic.gg", "https://discord.aquatic.gg", "https://github.com/Aquatic-gg/"
TITLE = ["Minecraft", "plugins from", "scratch."]
TITLE_M = ["Minecraft", "plugins", "from", "scratch."]
LEAD = ["Plugins for Spigot and Paper, all built on", "Waves, our own framework."]
LEAD_M = ["Plugins for Spigot and Paper, all built", "on Waves, our own framework."]
PLUGINS = [  # name, line on the desktop, lines on the phone
    ("Crates", "Virtual and physical keys, cinematic openings", ["Virtual and physical keys,", "cinematic openings"]),
    ("Currencies", "Virtual and physical money", ["Virtual and physical money"]),
    ("Holograms", "Packet holograms with animations", ["Packet holograms with", "animations"]),
    ("Menus", "Packet menus players build themselves", ["Packet menus players build", "themselves"]),
    ("NPCs", "Packet NPCs with click actions", ["Packet NPCs with click actions"]),
]
WAVES = ["Shared logic for menus, holograms,", "currencies, commands, packets, storage and",
         "more. A server installs one Waves jar and", "every plugin builds on it. Written in Kotlin."]
WAVES_M = ["Shared logic for menus, holograms,", "currencies, commands, packets, storage",
           "and more. A server installs one Waves jar", "and every plugin builds on it. Written in", "Kotlin."]
SERVERS = [("Cobblemon Islands", "cobblemonislands"), ("Hoplite", "hoplite"), ("Minebox", "minebox"), ("Mineclub", "mineclub")]
CREATORS = [("SpeedSilver", "speedsilver"), ("MrBeast Gaming", "mrbeast"), ("Diamondxr", "diamondxr")]
REPOS = [
    ("TestImpact", "Gradle plugin that runs only the tests a change can reach",
     ["Gradle plugin that runs only the tests a", "change can reach"]),
    ("Bot", "The community Discord bot, written in Kotlin", ["The community Discord bot, written in", "Kotlin"]),
    ("docs", "The documentation site, built with Astro Starlight", ["The documentation site, built with", "Astro Starlight"]),
]
TAGLINE = "Minecraft plugins from scratch, for Spigot and Paper."
TAGLINE_M = ["Minecraft plugins from scratch, for Spigot and", "Paper."]

# ---------------------------------------------------------------- colours: the tokens of aquatic.gg

WHITE, FOAM, AQUA, SWELL, SHADE = "#ffffff", "#b2fcfe", "#7fdffe", "#7fb8e8", "#3f9cc7"
WATER, RAY, REEF, DEEP, DUSK = "#12467a", "#1d5383", "#0f3866", "#0a2440", "#0d2238"
MIDNIGHT, TRENCH, HADAL, SHELF, SHELF_FAR = "#08192b", "#06121f", "#040d17", "#102943", "#0c2036"
TREASURE, HAZE, HAZE_SOFT, HAZE_DIM = "#ffe27a", "#e8f1f8", "#d6e4f0", "#a9bdd0"
RULE_DARK, RULE_SEA, RING = "#27435f", "#2a4a6b", "#84d1e6"

W, WM = 840, 320
FRAMES, LOOP = 81, 8100          # the turtle: 81 frames of 100 ms, 9 x 9 in one sheet
TAU = 2 * math.pi

# ---------------------------------------------------------------- layers


def rect(x, y, w, h, fill, **kw):
    return {"type": "rect", "x": x, "y": y, "width": w, "height": h, "fill": fill, **kw}


def path(d, fill, x=0, y=0, **kw):
    return {"type": "path", "x": x, "y": y, "d": d, "fill": fill, **kw}


def image(asset, x, y, w, h=None):
    return {"type": "image", "asset": asset, "x": x, "y": y, "width": w, "height": h or w, "alt": ""}


def group(children, x=0, y=0, w=None, h=None, **kw):
    g = {"type": "group", "x": x, "y": y, "children": children, **kw}
    if w:
        g.update(width=w, height=h, clip=True)
    return g


def text(x, y, s, size, line, fill, font="inter", right=None):
    """A line of text whose line box starts at y; with right it ends there instead of starting at x."""
    t = {"type": "text", "x": x, "y": y, "content": s, "font": font, "fontSize": size, "lineHeight": round(line / size, 5), "fill": fill}
    if right is not None:
        t.update(x=0, width=right, align="end")
    return t


def lines(x, y, rows, size, line, fill, font="inter"):
    return [text(x, y + i * line, s, size, line, fill, font) for i, s in enumerate(rows)]


def pixel(x, y, s, size, line, fill, **kw):
    """Monocraft. Its baseline (0.3889 em below the middle of the line) goes on a whole pixel, or its squares blur."""
    base = y + line / 2 + size * 0.38889
    y = round(y + math.floor(base + 0.01) - base, 3)
    return text(x, y, s, size, line, fill, "monocraft", **kw)


def notched(x, y, w, h, fill, n=2):
    """A box without its corner pixels."""
    return path(f"M{x + n} {y}h{w - 2 * n}v{n}h{n}v{h - 2 * n}h-{n}v{n}h-{w - 2 * n}v-{n}h-{n}v-{h - 2 * n}h{n}Z", fill)


# ---------------------------------------------------------------- the sea

ROCKS = [[0, 21, 6], [4, 15, 7], [9, 9, 7], [13, 7, 9], [18, 4, 10], [25, 2, 12], [35, 1, 16], [78, 1, 21],
         [92, 2, 13], [99, 4, 14], [107, 6, 9], [114, 9, 9], [119, 12, 10], [126, 17, 6], [131, 22, 6], [136, 26, 9]]
CORALS = [[3, 19, 14, 1], [9, 12, 10, -1], [12, 7, 17, 1], [17, 5, 8, 1], [23, 3, 7, -1], [101, 3, 7, 1],
          [114, 8, 12, -1], [122, 10, 7, 1], [128, 12, 16, -1], [135, 19, 14, -1], [142, 23, 14, -1]]


def reef(x, y, w, h, fill, mirror=False, back=False):
    """Rocks and corals of the website, drawn on a 144 x 42 grid and set on whole pixels."""
    px = lambda v: round(x + (144 - v if mirror else v) * w / 144)
    py = lambda v: round(y + v * h / 42)
    d = []

    def poly(points):
        q = [(px(a), py(b)) for a, b in points]
        d.append(f"M{q[0][0]} {q[0][1]}" + "".join(f"L{a} {b}" for a, b in q[1:]) + "Z")

    poly([(0, 41), (51, 41), (51, 41.5), (61, 41.5), (61, 42), (69, 42), (69, 41.5), (78, 41.5), (78, 41), (144, 41), (144, 42), (0, 42)]
         if back else [(0, 41.9), (144, 41.9), (144, 42), (0, 42)])
    for a, tall, wide in ROCKS:
        poly([(a, 42 - tall), (a + wide, 42 - tall), (a + wide, 42), (a, 42)])
    for a, up, tall, r in CORALS:
        steps, cx, cy, out = [(0, -tall), (1, 0), (0, -3), (1, 0), (0, -1), (1, 0), (0, 4), (-1, 0), (0, 4), (2, 0), (0, -2), (1, 0),
                              (0, -2), (1, 0), (0, 5), (-1, 0), (0, 1), (-3, 0), (0, tall - 5)], 0, 0, [(0, 0)]
        for dx, dy in steps:
            cx, cy = cx + dx, cy + dy
            out.append((cx, cy))
        poly([(a + r * u, 42 - up + v) for u, v in out])
    return path("".join(d), fill)


FISH = "M0 3h2V2h2V1h3V0h3v2H9v1h3V2h1V1h2v6h-2V6h-1V5H9v1H8v1H3V6H1V5H0Z"
GLINT = [(40, 0), (60, 0), (60, 30), (70, 30), (70, 40), (100, 40), (100, 60), (70, 60), (70, 70), (60, 70), (60, 100), (40, 100),
         (40, 70), (30, 70), (30, 60), (0, 60), (0, 40), (30, 40), (30, 30), (40, 30)]


def scaled(d, k):
    return re.sub(r"-?\d+(\.\d+)?", lambda m: ("%.3f" % (float(m.group()) * k)).rstrip("0").rstrip("."), d)


def glint(x, y, s, fill):
    return path("M" + "L".join(f"{round(a * s / 100, 2)} {round(b * s / 100, 2)}" for a, b in GLINT) + "Z", fill, x, y)


def ring(s):
    """A bubble: a square ring of 2 px, lit from the top left."""
    i = s - 2
    r = [path(f"M0 0H{s}V{s}H0ZM2 2V{i}H{i}V2Z", RING)]
    if s >= 8:
        r.append(path(f"M2 2H{i}V4H4V{i}H2Z", FOAM))
    elif s > 4:
        r.append(rect(2, 2, i - 2, i - 2, FOAM))
    return r


def keys(points):
    return [{"offset": round(o, 5), "value": round(v, 3)} for o, v in points]


def steps(n, pitch):
    """n frames standing still one after another, pitch px apart."""
    out = []
    for i in range(n):
        out += [(i / n, -pitch * i), ((i + 1) / n, -pitch * i)]
    return keys(out)


def sheet(children, x, y, w, h, gap_x, gap_y):
    """Shows one frame of a 9 x 9 sheet at a time: the rows step once a loop, the columns nine times."""
    columns = group(children, animate={"x": {"keyframes": steps(9, w + gap_x), "duration": LOOP // 9, "cycles": 9}})
    return group([group([columns], animate={"y": {"keyframes": steps(9, h + gap_y)}})], x, y, w, h)


def waterline(w, cell, h):
    """The pixel crest: three sines running 1, 2 and -3 cycles a loop, 81 frames in a 9 x 9 sheet."""
    cols, gap = w // cell, 24
    water, crest, foam = [], [], []
    for f in range(FRAMES):
        ox, oy, p = (f % 9) * (w + gap), (f // 9) * (h + gap), TAU * f / FRAMES
        rows = []
        for c in range(cols):
            x = c * cell / 3
            rows.append(8 + math.floor(2.2 * math.sin(0.0673 * x - p) + 1.3 * math.sin(0.17 * x - 2 * p) + 0.5 * math.sin(0.41 * x + 3 * p) + 0.5))
        runs = [c for c in range(cols) if c == 0 or rows[c] != rows[c - 1]]
        # The crest stops short of the frame's foot, or it would show through there when the page is zoomed.
        for out, dy, foot in ((crest, 0, 14 * cell), (water, 2, h)):
            d = f"M{ox} {oy + foot}"
            for k, c in enumerate(runs):
                end = runs[k + 1] if k + 1 < len(runs) else cols
                d += f"V{oy + (rows[c] + dy) * cell}H{ox + end * cell}"
            out.append(d + f"V{oy + foot}Z")
        foam += [f"M{ox + c * cell} {oy + rows[c] * cell}h{cell}v{cell}h-{cell}Z" for c in range(cols) if (c * 7 + f // 9 * 5) % 29 == 0]
    return sheet([path("".join(crest), AQUA), path("".join(water), WATER), path("".join(foam), FOAM)], 0, 0, w, h, gap, gap)


def swim(x, y, w, phase, fill):
    """A fish: 24 px back and forth and 5 px up and down, once a loop."""
    n, k = 24, w / 15
    a = lambda u: TAU * (u + phase)
    return group([path(scaled(FISH, k), fill), path(scaled("M2 3h1v1H2Z", k), WATER)], x, y, animate={
        "x": {"keyframes": keys([(i / n, -12 + 12 * math.cos(a(i / n))) for i in range(n + 1)])},
        "y": {"keyframes": keys([(i / n, 5 * math.sin(a(i / n))) for i in range(n + 1)])}})


def rise(x, y, s, phase, cycles):
    """A bubble: 110 px up with a sway of 9 px, fading in over the first fifth and out over the last quarter."""
    wrap = 1 - phase if phase else None
    show = lambda t: 0.78 * (t / 0.2 if t < 0.2 else (1 - t) / 0.25 if t > 0.75 else 1)

    def track(f, at):
        pts = {round((t - phase) % 1, 6) for t in at} | {0.0, 1.0}
        out = [(u, f((u + phase) % 1)) for u in sorted(pts) if wrap is None or abs(u - wrap) > 1e-4]
        if wrap is None:
            out[-1] = (1, f(1))
        else:
            out += [(wrap, f(1)), (wrap, f(0))]
            out.sort(key=lambda q: q[0])          # stable: the end of one rise, then the start of the next
        return {"keyframes": keys(out), "duration": LOOP // cycles, "cycles": cycles}

    return group(ring(s), x, y, opacity=round(show(phase), 3), animate={
        "x": track(lambda t: -9 * math.sin(t * math.pi), [i / 12 for i in range(13)]),
        "y": track(lambda t: 10 - 110 * t, [0]),
        "opacity": track(show, [0, 0.2, 0.75])})


# ---------------------------------------------------------------- sections: each returns its layers, height, background


def emblem(x, y, size):
    svg = open(os.path.join(HERE, "images", "aquatic.svg"), encoding="utf-8").read()
    return [path(scaled(d, size / 26), f, x, y) for f, d in re.findall(r'<path fill="([^"]+)" d="([^"]+)"', svg)]


def brand(m):
    x, y = (65, 0) if m else (0, 3)
    return emblem(x, y, 52) + [pixel(x + 64, y + (15.5 if m else 15), "Aquatic", 27, 27, "{{ palette.word }}")], 60 if m else 58, None


def button(name, w):
    # The gap to the picture before it is part of the file: 8 px on the left, on the phone below.
    def draw(m):
        return [image("button-" + name, (WM - w) // 2 if m else 8 if name == "discord" else 0, 0, w, 58)], 66 if m and name == "docs" else 58, None
    return draw


def hero(m):
    h, top = (700, 32) if m else (540, 48)
    w = WM if m else W
    rays = ["M214 0H274L57 668H-3Z", "M338 0H388L171 668H121Z"] if m else ["M598 0H706L546 492H438Z", "M808 0H900L740 492H648Z"]
    out = [rect(0, top - 3, w, h - top + 3, WATER)] + [path(d, RAY, 0, top) for d in rays] + [waterline(w, 2 if m else 3, top)]
    out.append(reef(-50, 544, 420, 156, REEF, True, True) if m else reef(-67, 340, 974, 200, REEF, True, True))
    if m:
        out += [pixel(20, 72 + 42 * i, s, 36, 42, FOAM if i == 3 else WHITE) for i, s in enumerate(TITLE_M)] + lines(20, 254, LEAD_M, 15, 23, HAZE)
        fish = [(40, 352, 28, 0), (78, 334, 18, .35), (34, 384, 14, .7)]
        rings = [(30, 520, 10, 0, 1), (48, 492, 6, .4, 2), (22, 462, 4, .7, 1), (288, 430, 8, .2, 1), (274, 388, 5, .55, 2),
                 (284, 610, 5, .85, 1), (150, 360, 4, .3, 2), (118, 640, 5, .65, 1)]
        glints, turtle = [(272, 548, 9), (250, 348, 9), (282, 436, 6)], (10, 318, 300)
    else:
        out += [pixel(40, 112 + 54 * i, s, 45, 54, FOAM if i == 2 else WHITE) for i, s in enumerate(TITLE)] + lines(40, 298, LEAD, 18, 28, HAZE)
        fish = [(474, 168, 39, 0), (520, 136, 24, .35), (462, 214, 21, .7)]
        rings = [(462, 330, 14, 0, 1), (484, 300, 8, .4, 2), (452, 262, 5, .7, 1), (820, 214, 11, .2, 1), (790, 146, 6, .55, 2),
                 (800, 420, 6, .85, 1), (596, 440, 6, .3, 2), (574, 404, 5, .65, 1)]
        glints, turtle = [(806, 318, 9), (752, 140, 12), (784, 252, 9)], (432, 66, 420)
    out += [swim(*f, SWELL if i == 0 else SHADE) for i, f in enumerate(fish)]
    x, y, s = turtle
    out.append(sheet([image("turtle", 0, 0, s * 9)], x, y, s, s, 0, 0))
    out += [glint(*g, GLINTS[i]) for i, g in enumerate(glints)] + [rise(*r) for r in rings]
    # The seabed runs past the edge: the picture's last row has to be the colour the next one starts with.
    out += [reef(-16, 608, 352, 92, DEEP) if m else reef(-12, 414, 864, 126, DEEP), rect(0, h - 1, w, 9, DEEP)]
    return out, h, None


GLINTS = [FOAM, TREASURE, FOAM]


def heading(title, lead, h, hm, bg):
    def draw(m):
        if m:
            return [pixel(20, 56, title, 36, 42, WHITE), text(20, 108, lead, 15, 23, HAZE)], hm, bg
        return [pixel(40, 88, title, 54, 63, WHITE), text(0, 119.5, lead, 18, 28, HAZE, right=W - 40)], h, bg
    return draw


def plugin(name, line, short):
    def draw(m):
        if m:
            y = 16 if len(short) > 1 else 25.5
            return [image(name.lower(), 20, 16, 64), pixel(100, y, name, 18, 24, WHITE)] + lines(100, y + 26.5, short, 13, 19, HAZE_SOFT), 96, DEEP
        return [image(name.lower(), 40, 18, 96), pixel(164, 35, name, 27, 32, WHITE), text(164, 73, line, 16, 24, HAZE_SOFT),
                text(0, 56, "docs.aquatic.gg/plugins/" + name.lower(), 13, 20, HAZE_DIM, right=W - 40)], 132, DEEP
    return draw


def waves(m):
    edge = "M0 3V1h4V0h9v1h6v1h14V1h5v1h31V1h8V0h12v1h7v1h21V1h6V0h11v1h6v2Z"
    if m:       # the ledge's steps on the phone: 16/7 px wide, 4 px high, on whole pixels
        x, pts = 0, []
        for a, b in LEDGE:
            pts.append(f"V{24 + b * 4}H{round((x := x + a) * WM / 140)}")
        return [path("M0 283" + "".join(pts) + "V283Z", REEF), image("waves", 20, 60.5, 64), pixel(100, 60.5, "Waves", 18, 24, WHITE),
                *lines(100, 87, ["The framework under every", "plugin"], 13, 19, HAZE_SOFT), *lines(20, 140.5, WAVES_M, 14, 22, HAZE)], 283, DEEP
    return [path(scaled(edge, 6), REEF, 0, 36), rect(0, 53, W, 185, REEF), image("waves", 40, 92, 96), pixel(164, 109, "Waves", 27, 32, WHITE),
            text(164, 147, "The framework under every plugin", 16, 24, HAZE_SOFT), *lines(456, 88, WAVES, 16, 26, HAZE)], 238, DEEP


LEDGE = [(4, 1), (9, 0), (6, 1), (14, 2), (5, 1), (31, 2), (8, 1), (12, 0), (7, 1), (21, 2), (6, 1), (11, 0), (6, 1)]


def person(name, logo, x, y, split=None):
    n = [pixel(x + 78, y + 21, name, 16, 22, WHITE)] if not split else [pixel(x + 78, y + 10 + 22 * i, s, 16, 22, WHITE) for i, s in enumerate(split)]
    return [notched(x, y, 64, 64, RULE_SEA), image(logo, x + 2, y + 2, 60)] + n


def worked(m):
    head = heading("Worked with", "Servers and creators we built for.", 0, 0, DUSK)(m)[0]
    if m:
        out = head + [pixel(20, 163, "Servers", 16, 24, AQUA), pixel(20, 551, "Creators", 16, 24, AQUA)]
        for i, p in enumerate(SERVERS):
            out += person(*p, 20, 203 + 84 * i)
        for i, p in enumerate(CREATORS):
            out += person(*p, 20, 591 + 84 * i)
        return out, 887, DUSK
    out = head + [pixel(40, 195, "Servers", 16, 24, AQUA), pixel(560, 195, "Creators", 16, 24, AQUA)]
    for i, p in enumerate(SERVERS):
        out += person(*p, 40 + 260 * (i % 2), 235 + 84 * (i // 2), split=p[0].split() if len(p[0]) > 14 else None)
    for i, p in enumerate(CREATORS):
        out += person(*p, 560, 235 + 84 * i)
    return out, 567, DUSK


def repo(name, line, short, last):
    def draw(m):
        if m:
            return [notched(20, 0, 280, 100, RULE_DARK), rect(22, 2, 276, 96, TRENCH), pixel(38, 16, name, 18, 24, WHITE), pixel(270, 16, "→", 18, 24, FOAM),
                    *lines(38, 44, short, 13, 19, HAZE_SOFT)], 164 if last else 110, MIDNIGHT
        return [notched(40, 0, 760, 76, RULE_DARK), rect(42, 2, 756, 72, TRENCH), pixel(66, 26, name, 18, 24, WHITE), pixel(762, 26, "→", 18, 24, FOAM),
                text(286, 27, line, 15, 22, HAZE_SOFT)], 176 if last else 88, MIDNIGHT
    return draw


def community(m):
    still = [(28, 120, 8), (46, 150, 5), (286, 96, 6), (270, 190, 5), (150, 170, 4)] if m else \
        [(70, 150, 10), (94, 196, 6), (770, 120, 8), (744, 250, 6), (420, 214, 5)]
    out = [reef(-16, 204, 352, 124, SHELF_FAR, back=True) if m else reef(-12, 216, 864, 190, SHELF_FAR, back=True)]
    out += [group(ring(s), x, y, opacity=0.55) for x, y, s in still]
    if m:
        return out + [image("button-discord", 44, 64, 232, 58), image("crab", 76, 172, 168), reef(-16, 258, 352, 70, SHELF), *emblem(20, 341, 26),
                      pixel(54, 344, "Aquatic", 18, 24, WHITE), *lines(20, 373, TAGLINE_M, 12, 17, HAZE_DIM)], 420, HADAL
    return out + [image("button-discord", 246, 92, 348, 87), image("crab", 96, 188, 240), reef(-12, 306, 864, 100, SHELF), *emblem(40, 425, 26),
                  pixel(76, 427, "Aquatic", 18, 24, WHITE), text(0, 428, TAGLINE, 14, 20, HAZE_DIM, right=W - 40)], 470, HADAL


# ---------------------------------------------------------------- designs and renders

SCHEMA = "https://raw.githubusercontent.com/MrLarkyy/Readmint/main/packages/format/schema/"
OFL = {"embedding": "allowed", "name": "OFL-1.1"}
FONTS = {"monocraft": {"family": "Monocraft", "src": "fonts/monocraft-400.woff2", "weight": 400, "licence": OFL, "drawAs": "paths"},
         "inter": {"family": "Inter", "src": "fonts/Inter-Regular.ttf", "weight": 400, "licence": OFL}}
IMAGES = {f.rsplit(".", 1)[0]: f for f in os.listdir(os.path.join(HERE, "images")) if not f.endswith(".svg")}
designs, renders = {}, []


def add(name, title, draw, themed=False, w=W):
    for m in (False, True):
        layers, h, bg = draw(m)
        s = json.dumps(layers)
        d = {"$schema": SCHEMA + "design-v0.schema.json", "version": 0, "title": title, "canvas": {"width": WM if m else w, "height": h}}
        if bg:
            d["canvas"]["background"] = bg
        assets = {"fonts": {k: f for k, f in FONTS.items() if f'"font": "{k}"' in s},
                  "images": {k: {"src": "images/" + f} for k, f in sorted(IMAGES.items()) if f'"asset": "{k}"' in s}}
        d["assets"] = {k: v for k, v in assets.items() if v}
        if '"animate"' in s:
            d["animation"] = {"duration": LOOP}
        r = {"name": name + "-m" * m, "design": f"{name}{'-m' * m}.json"}
        if themed:
            d["palette"] = {"light": {"word": TRENCH}, "dark": {"word": HAZE}}
            d["components"] = {"section": {"props": {"theme": {"type": "enum", "values": ["light", "dark"], "default": "light"}}, "layers": layers}}
            layers = [{"type": "component", "ref": "section"}]
            r["variants"] = ["dark"]
        d["layers"] = layers
        designs[name + "-m" * m] = d
        renders.append(r)


add("brand", "Aquatic", brand, themed=True, w=396)
add("button-docs", "Read the docs", button("docs", 204), w=204)
add("button-discord", "Join the Discord", button("discord", 232), w=240)
add("hero", " ".join(TITLE), hero)
add("plugins", "Plugins", heading("Plugins", "Each one has its pages in the docs.", 179, 145, DEEP))
for p in PLUGINS:
    add("plugin-" + p[0].lower(), p[0], plugin(*p))
add("plugin-waves", "Waves", waves)
add("worked-with", "Worked with", worked)
add("open-source", "Open source", heading("Open source", "Public repositories on GitHub.", 187, 159, MIDNIGHT))
for r in REPOS:
    add("repo-" + r[0].lower(), r[0], repo(*r, last=r is REPOS[-1]))
add("community", "Join the Discord", community)

for f in os.listdir(HERE):
    if f.endswith(".json"):
        os.remove(os.path.join(HERE, f))
for n, d in designs.items():
    json.dump(d, open(os.path.join(HERE, n + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"$schema": SCHEMA + "renders-v0.schema.json", "renders": renders},
          open(os.path.join(HERE, "renders.json"), "w", encoding="utf-8"), indent=1)
json.dump({}, open(os.path.join(HERE, "data.json"), "w"))      # nothing here comes from the GitHub API

# ---------------------------------------------------------------- profile/README.md

PHONE = "(max-width: 500px)"


def pic(name, alt, width=W, href=None, themed=False):
    """One picture for both sizes, and for both themes where the page itself shows through.

    The order matters. For a reader who picked the dark theme by hand GitHub rewrites the media of every dark source
    so that it always applies, width included, and the first one wins: that has to be the desktop picture."""
    p = "assets/" + name
    dark = (f'<source media="(min-width: 501px) and (prefers-color-scheme: dark)" srcset="{p}.dark.svg">'
            f'<source media="{PHONE} and (prefers-color-scheme: dark)" srcset="{p}-m.dark.svg" width="100%">') if themed else ""
    s = (f'<picture>{dark}<source media="{PHONE}" srcset="{p}-m.svg" width="100%">'
         f'<img alt="{alt}" src="{p}.svg" width="{width}" align="top"></picture>')
    return f'<a href="{href}">{s}</a>' if href else s


names = lambda rows: ", ".join(r[0] for r in rows)
# 396, 204 and 240 px of the 846 px column, in shares so that the three stay on one line when it narrows.
head = [pic("brand", "Aquatic", "46.8%", themed=True), pic("button-docs", "Read the docs", "24.1%", DOCS),
        pic("button-discord", "Join the Discord", "28.4%", DISCORD)]
sea = [pic("hero", " ".join(TITLE) + " " + " ".join(LEAD)), pic("plugins", "Plugins")]
sea += [pic("plugin-" + n.lower(), f"{n}: {t}", href=f"{DOCS}/plugins/{n.lower()}/") for n, t, _ in PLUGINS]
sea += [pic("plugin-waves", "Waves: the framework under every plugin. " + " ".join(WAVES), href=DOCS + "/waves/"),
        pic("worked-with", f"Worked with. Servers: {names(SERVERS)}. Creators: {names(CREATORS)}."),
        pic("open-source", "Open source: public repositories on GitHub")]
sea += [pic("repo-" + n.lower(), f"{n}: {t}", href=GH + n) for n, t, _ in REPOS]
sea += [pic("community", "Join the Discord", href=DISCORD)]
note = "<!-- Built by readmint/build.py; edit that file, not this one. -->"
open(os.path.join(REPO, "profile", "README.md"), "w", encoding="utf-8").write(
    f"{note}\n\n<p>{''.join(head)}</p>\n\n<p>{''.join(sea)}</p>\n")
print(len(designs), "designs,", sum(1 + len(r.get("variants", [])) for r in renders), "pictures")
