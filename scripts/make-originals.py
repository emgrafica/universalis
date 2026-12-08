# Original works in the Swiss, Psychedelic and Memphis styles, made for Universalis (CC BY 4.0).
import math, random
OUT = '/home/claude/universalis/site/public/originals/'
SANS = "Helvetica Neue, Helvetica, Arial, sans-serif"

def save(name, w, h, body, extra=''):
    open(OUT + name, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{extra}{body}</svg>')

# ---------- Swiss: 6-column grid, flush left, one accent ----------
swiss = [
 ('Konzert', 'Tonhalle Zürich', 'Donnerstag 20.30', '#e30613', 'circles'),
 ('Raster 1', 'Gewerbemuseum', 'Ausstellung · März', '#111111', 'bars'),
 ('Form und Farbe', 'Kunsthalle', 'Eröffnung 18 Uhr', '#e30613', 'squares'),
 ('Linie', 'Musik der Gegenwart', 'Sonntag 17.00', '#111111', 'lines'),
 ('Ausstellung', 'Neue Grafik', 'bis 30. April', '#e30613', 'diagonal'),
 ('Zeit', 'Uhrenmuseum', 'täglich 10–17', '#111111', 'arcs'),
]
W, H, M = 600, 850, 40
col = (W - 2 * M) / 6
for i, (title, place, when, accent, motif) in enumerate(swiss, 1):
    r = random.Random(i)
    g = []
    bg = '#f4f4f0' if i % 2 else '#ffffff'
    g.append(f'<rect width="{W}" height="{H}" fill="{bg}"/>')
    if motif == 'circles':
        for k in range(5):
            cx, cy, rad = M + col * (1 + k * 0.9), 200 + k * 58, 170 - k * 30
            g.append(f'<circle cx="{cx:.0f}" cy="{cy}" r="{rad}" fill="{"#111" if k % 2 else accent}" opacity="{0.95 if k == 0 else 0.85}"/>')
    elif motif == 'bars':
        for k in range(12):
            h = r.choice([20, 40, 80, 120, 200, 260])
            g.append(f'<rect x="{M + k * col / 2:.0f}" y="{460 - h}" width="{col / 2 - 4:.0f}" height="{h}" fill="{"#e30613" if k == 7 else "#111"}"/>')
    elif motif == 'squares':
        for k in range(9):
            x, y = M + (k % 3) * col * 2, 60 + (k // 3) * col * 2
            fill = accent if k in (0, 4, 8) else ('#111' if k % 2 else '#d9d9d4')
            g.append(f'<rect x="{x:.0f}" y="{y:.0f}" width="{col * 2 - 6:.0f}" height="{col * 2 - 6:.0f}" fill="{fill}"/>')
    elif motif == 'lines':
        for k in range(28):
            y = 60 + k * 14
            g.append(f'<rect x="{M}" y="{y}" width="{(W - 2 * M) * (0.25 + 0.75 * abs(math.sin(k / 4.5))):.0f}" height="{2 + (k % 5 == 0) * 6}" fill="{accent if k == 14 else "#111"}"/>')
    elif motif == 'diagonal':
        g.append(f'<polygon points="{M},{460} {W - M},{60} {W - M},{200} {M + 140},{460}" fill="{accent}"/>')
        g.append(f'<polygon points="{M},{60} {M + 220},{60} {M},{300}" fill="#111"/>')
    elif motif == 'arcs':
        for k in range(7):
            rad = 60 + k * 32
            g.append(f'<path d="M {M} {470} A {rad} {rad} 0 0 1 {M + 2 * rad} {470}" fill="none" stroke="{"#e30613" if k == 3 else "#111"}" stroke-width="{10 if k == 3 else 3}"/>')
    # Typography: flush left, ranged on the grid
    g.append(f'<text x="{M}" y="590" font-family="{SANS}" font-weight="700" font-size="{78 if len(title) < 8 else 58}" letter-spacing="-2" fill="#111">{title}</text>')
    g.append(f'<rect x="{M}" y="618" width="{W - 2 * M}" height="2" fill="#111"/>')
    g.append(f'<text x="{M}" y="660" font-family="{SANS}" font-size="22" font-weight="700" fill="#111">{place}</text>')
    g.append(f'<text x="{M}" y="690" font-family="{SANS}" font-size="22" fill="#111">{when}</text>')
    g.append(f'<text x="{M + col * 4:.0f}" y="660" font-family="{SANS}" font-size="14" fill="#111">Nr. {i:02d}</text>')
    g.append(f'<text x="{M + col * 4:.0f}" y="684" font-family="{SANS}" font-size="14" fill="{accent}">Universalis</text>')
    g.append(f'<rect x="{M}" y="{H - 60}" width="{col:.0f}" height="12" fill="{accent}"/>')
    save(f'swiss-{i}.svg', W, H, ''.join(g))

# ---------- Psychedelic: vibrating rings, melting letters ----------
palettes = [
 ['#ff3d7f', '#ff9e1b', '#ffe14d', '#7a2cff', '#00c2a8'],
 ['#ff2f92', '#2dd4ff', '#ffef3a', '#ff6b1a', '#5b1aff'],
 ['#ff5e00', '#c400ff', '#00e0a1', '#ffd400', '#ff006e'],
 ['#ffd23f', '#ee4266', '#540d6e', '#3bceac', '#ff9f1c'],
 ['#00f5d4', '#f15bb5', '#fee440', '#9b5de5', '#00bbf9'],
 ['#ff7b00', '#ff006e', '#8338ec', '#ffbe0b', '#3a86ff'],
]
words = ['TUNE IN', 'ELECTRIC GARDEN', 'WAVELENGTH', 'SUN DANCE', 'KALEIDOSCOPE', 'FAR OUT']
W, H = 600, 850
for i, (word, pal) in enumerate(zip(words, palettes), 1):
    cx, cy = W / 2, 330
    g = [f'<rect width="{W}" height="{H}" fill="{pal[3]}"/>']
    for k in range(26, 0, -1):
        rad = k * 24
        pts = []
        for a in range(0, 361, 6):
            t = math.radians(a)
            rr = rad + 9 * math.sin(t * (6 + i % 3) + k * 0.7)
            pts.append(f'{cx + rr * math.cos(t):.1f},{cy + rr * math.sin(t):.1f}')
        g.append(f'<polygon points="{" ".join(pts)}" fill="{pal[k % len(pal)]}"/>')
    # Melting lettering on a wave
    g.append('<defs><filter id="melt" x="-10%" y="-10%" width="120%" height="130%">'
             f'<feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="2" seed="{i}"/>'
             '<feDisplacementMap in="SourceGraphic" scale="18"/></filter>'
             f'<path id="wave{i}" d="M 10 700 C 150 610 260 780 340 690 S 520 630 590 700"/></defs>')
    size = 120 if len(word) < 9 else (76 if len(word) < 11 else 60)
    g.append(f'<text font-family="Cooper Black, Arial Black, Impact, sans-serif" font-weight="900" font-size="{size}" fill="{pal[2]}" stroke="#140726" stroke-width="12" stroke-linejoin="round" paint-order="stroke" filter="url(#melt)"> <textPath xlink:href="#wave{i}" href="#wave{i}" startOffset="50%" text-anchor="middle">{word}</textPath></text>')
    g.append(f'<rect x="0" y="760" width="{W}" height="90" fill="#140726"/>')
    g.append(f'<text x="{W / 2}" y="815" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="24" fill="{pal[2]}">The Kaleidoscope Ballroom · Universalis</text>')
    save(f'psych-{i}.svg', W, H, ''.join(g))

# ---------- Memphis: confetti, squiggles, terrazzo, stacks ----------
P = ['#ff4f9a', '#3ad6c5', '#ffd23f', '#5b5bf5', '#ff7a3d', '#a3e635', '#111111', '#ffffff']
def squiggle(r, x, y, n=6, amp=14, step=26, color='#111', width=7):
    d = f'M {x} {y}'
    for k in range(n):
        d += f' q {step / 2} {amp if k % 2 else -amp} {step} 0'
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round"/>'
def confetti(r, w, h, count=40):
    out = []
    for _ in range(count):
        x, y, a = r.uniform(0, w), r.uniform(0, h), r.uniform(0, 180)
        kind = r.random()
        c = r.choice(P[:6] + ['#111'])
        if kind < 0.4:
            out.append(f'<rect x="{x:.0f}" y="{y:.0f}" width="22" height="6" rx="3" fill="{c}" transform="rotate({a:.0f} {x:.0f} {y:.0f})"/>')
        elif kind < 0.7:
            out.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(3, 7):.0f}" fill="{c}"/>')
        else:
            out.append(f'<polygon points="{x:.0f},{y - 8:.0f} {x + 8:.0f},{y + 6:.0f} {x - 8:.0f},{y + 6:.0f}" fill="{c}" transform="rotate({a:.0f} {x:.0f} {y:.0f})"/>')
    return ''.join(out)
def shadowed(shape, dx=10, dy=10):
    return shape.replace('fill="', f'transform="translate({dx} {dy})" fill="#111" data-x="').replace('data-x="', 'data-fill="', 1) + shape

S = 600
names = ['Totem', 'Squiggle Chair', 'Terrazzo', 'Pyramid Party', 'Lamp for Nobody', 'Bookcase Dream',
         'Bacterio Pink', 'Zigzag Mint', 'Dots on Dots', 'Lightning', 'Grid Candy', 'Wave Laminate']
for i, name in enumerate(names, 1):
    r = random.Random(100 + i)
    bg = P[(i * 3) % 6]
    g = [f'<rect width="{S}" height="{S}" fill="{bg}"/>']
    if i == 1:   # Totem: stacked shapes
        g += [f'<rect x="250" y="420" width="100" height="120" fill="#111"/>', f'<circle cx="300" cy="370" r="70" fill="{P[2]}" stroke="#111" stroke-width="6"/>',
              f'<rect x="210" y="230" width="180" height="70" fill="{P[1]}" stroke="#111" stroke-width="6"/>', f'<polygon points="300,90 380,230 220,230" fill="{P[3]}" stroke="#111" stroke-width="6"/>',
              squiggle(r, 160, 470, 4, 16, 30, '#fff', 8)]
    elif i == 2:  # Squiggle chair
        g += [f'<rect x="170" y="300" width="260" height="40" fill="{P[3]}" stroke="#111" stroke-width="6"/>', f'<rect x="190" y="340" width="26" height="180" fill="#111"/>',
              f'<rect x="384" y="340" width="26" height="180" fill="#111"/>', f'<circle cx="300" cy="190" r="110" fill="{P[2]}" stroke="#111" stroke-width="6"/>',
              squiggle(r, 210, 190, 7, 20, 26, '#111', 8)]
    elif i == 3:  # Terrazzo
        for _ in range(90):
            x, y, size = r.uniform(0, S), r.uniform(0, S), r.uniform(14, 38)
            pts = ' '.join(f'{x + size * math.cos(a) * r.uniform(0.6, 1):.0f},{y + size * math.sin(a) * r.uniform(0.6, 1):.0f}' for a in [k * 1.257 + r.uniform(-0.3, 0.3) for k in range(5)])
            g.append(f'<polygon points="{pts}" fill="{r.choice(P[:6] + ["#111", "#fff"])}"/>')
    elif i == 4:  # Pyramid party
        for k, (x, c) in enumerate([(160, P[0]), (300, P[3]), (440, P[5])]):
            g.append(f'<polygon points="{x},{170 + k * 20} {x + 110},{470} {x - 110},{470}" fill="{c}" stroke="#111" stroke-width="6"/>')
        g.append(squiggle(r, 90, 530, 9, 14, 48, '#111', 8))
    elif i == 5:  # Lamp
        g += [f'<rect x="285" y="250" width="30" height="230" fill="#111"/>', f'<ellipse cx="300" cy="490" rx="130" ry="30" fill="{P[3]}" stroke="#111" stroke-width="6"/>',
              f'<polygon points="180,250 420,250 360,110 240,110" fill="{P[0]}" stroke="#111" stroke-width="6"/>', f'<circle cx="430" cy="150" r="26" fill="{P[2]}" stroke="#111" stroke-width="5"/>']
    elif i == 6:  # Bookcase dream
        g += [f'<rect x="150" y="120" width="300" height="380" fill="{P[1]}" stroke="#111" stroke-width="6"/>']
        for k in range(4):
            g.append(f'<rect x="150" y="{200 + k * 75}" width="{300 if k % 2 else 220}" height="14" fill="#111"/>')
        g += [f'<polygon points="450,120 540,60 540,250 450,300" fill="{P[0]}" stroke="#111" stroke-width="6"/>', f'<circle cx="150" cy="500" r="50" fill="{P[2]}" stroke="#111" stroke-width="6"/>']
    elif i == 7:  # Bacterio
        for _ in range(70):
            x, y = r.uniform(0, S), r.uniform(0, S)
            g.append(squiggle(r, x, y, 2, 6, 14, '#111', 5))
    elif i == 8:  # Zigzag
        for k in range(10):
            y = 40 + k * 60
            pts = ' '.join(f'{x},{y + (20 if (x // 40) % 2 else -20)}' for x in range(0, S + 40, 40))
            g.append(f'<polyline points="{pts}" fill="none" stroke="{"#111" if k % 2 else "#fff"}" stroke-width="10" stroke-linejoin="miter"/>')
    elif i == 9:  # Dots on dots
        for y in range(30, S, 60):
            for x in range(30, S, 60):
                g.append(f'<circle cx="{x}" cy="{y}" r="{18 if (x + y) % 120 else 10}" fill="{P[(x // 60 + y // 60) % 6]}" stroke="#111" stroke-width="3"/>')
    elif i == 10:  # Lightning
        g.append(f'<polygon points="330,40 170,330 290,330 230,560 440,240 320,240 400,40" fill="{P[2]}" stroke="#111" stroke-width="8"/>')
    elif i == 11:  # Grid candy
        for y in range(0, S, 75):
            for x in range(0, S, 75):
                g.append(f'<rect x="{x + 6}" y="{y + 6}" width="63" height="63" rx="{r.choice([0, 32])}" fill="{r.choice(P[:6])}" stroke="#111" stroke-width="4"/>')
    elif i == 12:  # Wave laminate
        for k in range(12):
            y = 25 + k * 50
            d = f'M -10 {y}' + ''.join(f' q 25 {(-24 if j % 2 else 24)} 50 0' for j in range(14))
            g.append(f'<path d="{d}" fill="none" stroke="{P[k % 6]}" stroke-width="14"/>')
    if i not in (3, 7, 9, 11):
        g.append(confetti(r, S, S, 36))
    save(f'memphis-{i}.svg', S, S, ''.join(g))
print('done')
