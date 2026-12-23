"""Procedural 3D model of the Ultimate 2, built from the 2D drawing's outline and button positions.

Nothing here comes from 8BitDo: the body is the traced front outline (``gui.geometry``) given depth and rounded edges,
and every button is a simple solid placed where the drawing has it. ``u2gui`` renders the model on a Tk canvas
(:mod:`ultimate2.gui.view3d`) and ``tools/export_model3d.py`` writes it as JSON for the web version.

Units are the drawing's (440 wide); axes: x right, y up, z towards the viewer, origin at the centre of the front face.
Pure Python, no Tk, so the exporter and the tests can use it anywhere.
"""
import math

from .gui import geometry as g

CX, CY = g.WIDTH / 2, g.HEIGHT / 2

# level of detail: outline points, bevel steps (front, back), segments of a round part
DETAIL = {"low": (72, 3, 3, 14), "high": (240, 8, 8, 40)}

FRONT_R, BACK_R = 14, 24             # rounded edges of the body
DEPTH = 92                           # body depth (front face to back face)


class Part:
    """One solid: ``verts`` [(x, y, z)], ``faces`` [index tuples, 3 or 4, counter-clockwise seen from outside].

    ``role`` picks its colour (a skin role, "body", "led", "accent"…); ``name`` is the button it belongs to (or "");
    ``smooth`` says whether shared vertices should be shaded smoothly (curved surfaces); ``label`` is the text printed
    on it, drawn at ``anchor`` facing ``normal``; ``led`` is the LED index of an LED segment. ``side`` says where it
    sits on the shell ("front", "top", "back"; the shell itself is "body"), which a painter's renderer uses to draw it
    before or after the shell."""

    def __init__(self, name, role, smooth=False, label="", anchor=None, normal=(0, 0, 1), led=None, pivot=None,
                 side="front"):
        self.name, self.role, self.smooth, self.label, self.side = name, role, smooth, label, side
        self.anchor, self.normal, self.led, self.pivot = anchor, normal, led, pivot
        self.verts, self.faces = [], []

    def add(self, *pts):
        self.verts.extend(pts)
        return len(self.verts) - len(pts)

    def to_dict(self):
        out = {"name": self.name, "role": self.role, "smooth": self.smooth, "side": self.side,
               "verts": [round(v, 2) for p in self.verts for v in p],
               "tris": [i for f in self.faces for i in ((f[0], f[1], f[2]) if len(f) == 3 else
                                                         (f[0], f[1], f[2], f[0], f[2], f[3]))]}
        if self.label:
            out.update(label=self.label, anchor=[round(v, 2) for v in self.anchor], normal=list(self.normal))
        if self.led is not None:
            out["led"] = self.led
        if self.pivot is not None:
            out["pivot"] = [round(v, 2) for v in self.pivot]
        return out


# ---------------------------------------------------------------- 2D helpers
def to3(x, y, z=0.0):
    """Drawing point (y down) -> model point (y up, centred)."""
    return (x - CX, CY - y, z)


def area(pts):
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1])) / 2


def ccw(pts):
    """The polygon counter-clockwise (y up)."""
    return list(pts) if area(pts) > 0 else list(reversed(pts))


def spline(pts, steps=10):
    """The closed curve Tk draws for a ``smooth=True`` polygon (quadratic splines through the edge midpoints)."""
    out = []
    for i in range(len(pts)):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
        a, b = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2), ((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2)
        for k in range(steps):
            t = k / steps
            out.append(tuple((1 - t) ** 2 * a[j] + 2 * (1 - t) * t * p1[j] + t * t * b[j] for j in (0, 1)))
    return out


def resample(pts, n):
    """``n`` points evenly spaced along the closed polyline ``pts``."""
    seg = [math.dist(p, q) for p, q in zip(pts, pts[1:] + pts[:1])]
    total, out, i, acc = sum(seg), [], 0, 0.0
    for k in range(n):
        d = total * k / n
        while acc + seg[i] < d:
            acc += seg[i]
            i += 1
        t = (d - acc) / seg[i]
        p, q = pts[i], pts[(i + 1) % len(pts)]
        out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def normals(pts):
    """Inward unit normal at each vertex of a counter-clockwise polygon (average of its two edges)."""
    out = []
    for i in range(len(pts)):
        (x0, y0), (x1, y1), (x2, y2) = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
        nx, ny = -(y1 - y0) - (y2 - y1), (x1 - x0) + (x2 - x1)
        d = math.hypot(nx, ny) or 1
        out.append((nx / d, ny / d))
    return out


def triangulate(pts):
    """Ear clipping of a simple counter-clockwise polygon: triangles as index triples."""
    idx, tris = list(range(len(pts))), []

    def inside(p, a, b, c):
        return all((q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0]) >= 0
                   for o, q in ((a, b), (b, c), (c, a)))

    guard = 0
    while len(idx) > 3 and guard < 10 * len(pts):
        guard += 1
        for k in range(len(idx)):
            i0, i1, i2 = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = pts[i0], pts[i1], pts[i2]
            if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 1e-9:
                continue                        # reflex or flat corner
            if any(inside(pts[j], a, b, c) for j in idx if j not in (i0, i1, i2)):
                continue
            tris.append((i0, i1, i2))
            idx.pop(k)
            break
        else:
            break                               # no ear left (degenerate input): fan the rest
    tris += [(idx[0], idx[k], idx[k + 1]) for k in range(1, len(idx) - 1)]
    return tris


def circle(cx, cy, r, n, start=0.0):
    return [(cx + r * math.cos(start + 2 * math.pi * k / n), cy + r * math.sin(start + 2 * math.pi * k / n))
            for k in range(n)]


def dedupe(pts):
    return [p for i, p in enumerate(pts) if p != pts[i - 1]]


# ---------------------------------------------------------------- solids
def extrude(part, pts, z0, z1, dome=0.0, smooth_sides=False, cap_back=False):
    """Prism over the counter-clockwise model-space polygon ``pts`` (x, y) from ``z0`` up to ``z1``; ``dome`` raises
    the centre of the top cap (negative: a dish)."""
    n = len(pts)
    if smooth_sides:
        lo = part.add(*((x, y, z0) for x, y in pts))
        hi = part.add(*((x, y, z1) for x, y in pts))
        part.faces += [(lo + k, lo + (k + 1) % n, hi + (k + 1) % n, hi + k) for k in range(n)]
    else:
        for k in range(n):
            (xa, ya), (xb, yb) = pts[k], pts[(k + 1) % n]
            i = part.add((xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1))
            part.faces.append((i, i + 1, i + 2, i + 3))
    top = part.add(*((x, y, z1) for x, y in pts))
    if dome:
        mx, my = sum(x for x, _ in pts) / n, sum(y for _, y in pts) / n
        c = part.add((mx, my, z1 + dome))
        part.faces += [(top + k, top + (k + 1) % n, c) for k in range(n)]
    else:
        part.faces += [(top + a, top + b, top + c) for a, b, c in triangulate(pts)]
    if cap_back:
        back = part.add(*((x, y, z0) for x, y in pts))
        part.faces += [(back + a, back + c, back + b) for a, b, c in triangulate(pts)]
    return part


def body(detail):
    """The shell: the smoothed outline with a rounded front edge, straight sides and a rounder back edge."""
    n, fs, bs, _seg = DETAIL[detail]
    outline = ccw([(x - CX, CY - y) for x, y in resample(spline(g.BODY), n)])
    nrm = normals(outline)
    part = Part("", "body", smooth=True, side="body")
    rings = []

    profile = [(FRONT_R * (1 - math.sin(math.pi / 2 * k / fs)), -FRONT_R * (1 - math.cos(math.pi / 2 * k / fs)), 0)
               for k in range(fs + 1)]
    profile += [(BACK_R * (1 - math.sin(math.pi / 2 * k / bs)), None, k) for k in range(bs, -1, -1)]
    for inset, z, k in profile:
        ring = []
        for (x, y), (nx, ny) in zip(outline, nrm):
            zz = z if z is not None else -DEPTH + BACK_R * (1 - math.cos(math.pi / 2 * k / bs))
            ring.append((x + nx * inset, y + ny * inset, zz))
        rings.append(part.add(*ring))
    for r0, r1 in zip(rings, rings[1:]):
        part.faces += [(r1 + k, r1 + (k + 1) % n, r0 + (k + 1) % n, r0 + k) for k in range(n)]
    face = [(x + nx * FRONT_R, y + ny * FRONT_R) for (x, y), (nx, ny) in zip(outline, nrm)]
    part.faces += [(rings[0] + a, rings[0] + b, rings[0] + c) for a, b, c in triangulate(face)]
    part.faces += [(rings[-1] + a, rings[-1] + c, rings[-1] + b) for a, b, c in triangulate(face)]
    return part


def button(name, role, x, y, r, h, seg, label="", dome=1.2):
    cx, cy, _ = to3(x, y)
    part = Part(name, role, smooth=True, label=label, anchor=(cx, cy, h + dome))
    return extrude(part, circle(cx, cy, r, seg), 0, h, dome=dome, smooth_sides=True)


def stick(name, x, y, seg):
    """Shaft and concave cap; ``pivot`` is the point it tilts around."""
    cx, cy, _ = to3(x, y)
    part = Part(name, "stick", smooth=True, pivot=(cx, cy, -14))
    extrude(part, circle(cx, cy, 9, seg), 0, 15, smooth_sides=True)
    extrude(part, circle(cx, cy, 23, seg), 15, 22, dome=-2.5, smooth_sides=True)
    return part


def collar(x, y, seg):
    """The raised ring the stick comes out of (the drawing's stick well)."""
    cx, cy, _ = to3(x, y)
    part = Part("", "well", smooth=True)
    outer, inner = circle(cx, cy, 31, seg), circle(cx, cy, 25, seg)
    o, i = part.add(*((px, py, 2.5) for px, py in outer)), part.add(*((px, py, 2.5) for px, py in inner))
    lo = part.add(*((px, py, 0) for px, py in outer))
    part.faces += [(o + k, o + (k + 1) % seg, i + (k + 1) % seg, i + k) for k in range(seg)]
    part.faces += [(lo + k, lo + (k + 1) % seg, o + (k + 1) % seg, o + k) for k in range(seg)]
    return part


def leds(seg):
    """24 LED segments: 12 around each stick, index 0 at the top, clockwise as seen from the front."""
    parts, steps = [], max(2, seg // 12)
    for ring, (x, y, _r) in enumerate(g.RINGS):
        for i in range(12):
            part = Part("", "led", led=12 * ring + i)
            a0, a1 = math.radians(-90 + 30 * i + 2.5), math.radians(-90 + 30 * (i + 1) - 2.5)
            arc = [a0 + (a1 - a0) * k / steps for k in range(steps + 1)]
            outer = [to3(x + 39 * math.cos(a), y + 39 * math.sin(a), 0.6) for a in arc]
            inner = [to3(x + 33 * math.cos(a), y + 33 * math.sin(a), 0.6) for a in arc]
            o, n = part.add(*outer), part.add(*inner)
            part.faces += [(n + k, n + k + 1, o + k + 1, o + k) for k in range(steps)]
            parts.append(part)
    return parts


def poly_part(name, role, pts2d, z0, z1, label="", lift=(0, 0), side="front"):
    pts = ccw([(x - CX + lift[0], CY - y + lift[1]) for x, y in dedupe(list(pts2d))])
    mx, my = sum(x for x, _ in pts) / len(pts), sum(y for _, y in pts) / len(pts)
    part = Part(name, role, label=label, anchor=(mx, my, z1), normal=(0, 0, 1), side=side)
    return extrude(part, pts, z0, z1, cap_back=True)


def stadium_pts(x1, y1, x2, y2, seg):
    r = min(x2 - x1, y2 - y1) / 2
    out = []
    for k in range(seg):
        a = 2 * math.pi * k / seg
        cx = (x2 - r) if math.cos(a) >= 0 else (x1 + r)
        out.append((cx + r * math.cos(a), (y1 + y2) / 2 + r * math.sin(a)))
    return out


def build(detail="low"):
    """Every part of the Ultimate 2 model, back to front-ish (the renderer sorts them anyway)."""
    _n, _f, _b, seg = DETAIL[detail]
    parts = []
    # triggers behind the top edge, bumpers and L4/R4 on it, back paddles on the back of the grips
    for name, pts in (("LT", g.LT_PTS), ("RT", g.mirror(g.LT_PTS))):
        parts.append(poly_part(name, "trigger", spline(pts, 4), -112, -60, label=name, lift=(0, 4), side="top"))
    for name, pts in (("LB", g.LB_PTS), ("RB", g.mirror(g.LB_PTS))):
        parts.append(poly_part(name, "shoulder", spline(pts, 4), -58, -8, label=name, lift=(0, 5), side="top"))
    for name, pts, label in (("P3", g.L4_PTS, "L4"), ("P4", g.mirror(g.L4_PTS), "R4")):
        parts.append(poly_part(name, "shoulder", spline(dedupe(list(pts)), 3), -52, -16, label=label, lift=(0, 4),
                               side="top"))
    parts.append(body(detail))
    for name, x, label in (("P2", 70, "PL"), ("P1", 370, "PR")):
        cx, cy, _ = to3(x, 262)
        d = DEPTH
        pts = ccw([(cx + px - x, cy - (py - 262)) for px, py in stadium_pts(x - 14, 232, x + 14, 292, seg)])
        part = Part(name, "btn", label=label, anchor=(cx, cy, -d - 8), normal=(0, 0, -1), side="back")
        extrude(part, pts, -d - 8, -d + 6, cap_back=True)
        parts.append(part)
    # face
    for (x, y, _r) in g.STICK_WELLS:
        parts.append(collar(x, y, seg))
    parts += leds(seg)
    parts.append(stick("L3", *g.PARTS["L3"][1][:2], seg))
    parts.append(stick("R3", *g.PARTS["R3"][1][:2], seg))
    for name in ("A", "B", "X", "Y"):
        x, y, r = g.PARTS[name][1]
        parts.append(button(name, "face", x, y, r, 7, seg, label=name))
    for name, h in (("Select", 3), ("Start", 3), ("Home", 4), ("Star", 3)):
        x, y, r = g.PARTS[name][1]
        parts.append(button(name, "home" if name == "Home" else "btn", x, y, r, h, seg, label=g.PARTS[name][2]))
    x1, y1, x2, y2 = g.DECOR[0]                                   # the round button left of Home
    parts.append(button("", "btn", (x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / 2, 3, seg))
    profile = Part("", "btn", smooth=True)                         # profile button
    extrude(profile, ccw([(px - CX, CY - py) for px, py in stadium_pts(*g.DECOR[1], seg)]), 0, 2.5, smooth_sides=True)
    parts.append(profile)
    for x1, y1, x2, y2 in g.DECOR[3:]:                             # player LEDs
        parts.append(button("", "dot", (x1 + x2) / 2, (y1 + y2) / 2, 2, 0.6, 8, dome=0))
    cx, cy = g.DPAD_CENTER
    centre = Part("", "dpad")
    h = g.DPAD_HALF
    extrude(centre, ccw([(x - CX, CY - y) for x, y in ((cx - h, cy - h), (cx + h, cy - h), (cx + h, cy + h),
                                                        (cx - h, cy + h))]), 0, 5)
    parts.append(centre)
    for name, pts in g.DPAD_ARMS.items():
        parts.append(poly_part(name, "dpad", pts, 0, 5))
    return parts


def bounds(parts):
    pts = [p for part in parts for p in part.verts]
    return tuple((min(p[i] for p in pts), max(p[i] for p in pts)) for i in range(3))


def to_json(parts):
    """The model as plain data (for the web version)."""
    return {"units": "drawing", "width": g.WIDTH, "parts": [p.to_dict() for p in parts]}
