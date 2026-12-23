"""Software 3D view of the controller on a Tk canvas: drag to turn it, double-click to reset.

The model comes from :mod:`ultimate2.model3d`. Every frame the visible faces are projected, shaded (ambient + diffuse
+ a small specular highlight) and painted far-to-near onto a fixed pool of canvas polygons, so the stacking order
never has to change. When only the LED colours change, just those polygons are recoloured.
"""
import math

from .. import model3d
from . import theme
from .drawing import mix

LIGHT = (-0.35, 0.55, 0.76)          # towards the light, in view space
HALF = (-0.17, 0.27, 0.95)            # between the light and the viewer, for the highlight
FOCAL = 1600                         # perspective: distance of the eye from the model's centre
HOME = (-0.42, 0.38)                 # (yaw, pitch) of the starting view
PITCH_MAX = 1.45


def _rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def _unit(v):
    d = math.sqrt(sum(x * x for x in v)) or 1
    return tuple(x / d for x in v)


LIGHT, HALF = _unit(LIGHT), _unit(HALF)


def materials(skin):
    """Role -> (surface colour, label colour) for a skin; the outline skin is shown as the black controller."""
    sk = theme.SKINS["dark"] if skin.get("line_art") else skin
    roles = {r: (sk[r][0], sk[r][2]) for r in ("btn", "face", "dpad", "stick", "shoulder", "trigger", "home")}
    roles.update(body=(sk["body"][1], sk["btn"][2]), well=(sk["well"], sk["btn"][2]), dot=("#3a3a3a", "#3a3a3a"),
                 led=(sk["led_off"], sk["led_off"]))
    return roles


class View3D:
    """The model on ``canvas`` with its centre at (``cx``, ``cy``), ``scale`` pixels per model unit."""

    def __init__(self, canvas, scale, cx, cy, detail="low"):
        self.c, self.scale, self.cx, self.cy = canvas, scale, cx, cy
        self.parts = model3d.build(detail)
        self.yaw, self.pitch = HOME
        self.pressed, self.levels, self.axes = set(), {}, {}
        self.leds = [None] * 24
        self.mat = materials(theme.SKINS[theme.DEFAULT_SKIN])
        self.pool = [canvas.create_polygon(0, 0, 0, 0, 0, 0, outline="", state="hidden", tags="v3d")
                     for _ in range(sum(len(p.faces) for p in self.parts))]
        self.labels = {p: canvas.create_text(0, 0, text=p.label, state="hidden", font=theme.font(7, "bold"),
                                             tags="v3d") for p in self.parts if p.label}
        self.led_items = {}                  # LED index -> [(pool item, shade)] of the last full render
        self._drag = None
        canvas.bind("<ButtonPress-1>", self.press)
        canvas.bind("<B1-Motion>", self.drag)
        canvas.bind("<Double-Button-1>", lambda e: self.reset())

    # ------------------------------------------------------------ input
    def press(self, e):
        self._drag = (e.x, e.y)

    def drag(self, e):
        if self._drag is None:
            self._drag = (e.x, e.y)
        dx, dy = e.x - self._drag[0], e.y - self._drag[1]
        self._drag = (e.x, e.y)
        self.turn(dx * 0.01, dy * 0.01)

    def turn(self, dyaw, dpitch):
        self.yaw = (self.yaw + dyaw + math.pi) % (2 * math.pi) - math.pi
        self.pitch = max(-PITCH_MAX, min(PITCH_MAX, self.pitch + dpitch))
        self.render()

    def reset(self):
        self.yaw, self.pitch = HOME
        self.render()

    # ------------------------------------------------------------ state
    def set_skin(self, skin):
        self.mat = materials(skin)

    def update(self, pressed=(), levels=None, axes=None, leds=None):
        """New live state: buttons held, trigger levels 0..1, stick axes -1..1 and the 24 LED colours. Redraws only
        what changed: everything if a button, trigger or stick moved, else just the LEDs."""
        pressed, levels, axes = set(pressed), dict(levels or {}), dict(axes or {})
        leds = list(leds) if leds else [None] * 24
        if (pressed, levels, axes) != (self.pressed, self.levels, self.axes):
            self.pressed, self.levels, self.axes, self.leds = pressed, levels, axes, leds
            self.render()
        elif leds != self.leds:
            self.leds = leds
            for i, items in self.led_items.items():
                for item, shade in items:
                    self.c.itemconfigure(item, fill=self._led(i, shade))

    def _led(self, i, shade):
        color = self.leds[i] or self.mat["led"][0]
        return mix("#000000", color, 0.55 + 0.45 * shade)

    # ------------------------------------------------------------ drawing
    def _matrix(self):
        cy, sy, cp, sp = math.cos(self.yaw), math.sin(self.yaw), math.cos(self.pitch), math.sin(self.pitch)
        # yaw around y, then pitch around x
        return ((cy, 0, sy), (sp * sy, cp, -sp * cy), (-cp * sy, sp, cp * cy))

    def _local(self, part):
        """The part's vertices with its live pose: pressed buttons sink, sticks tilt."""
        verts = part.verts
        if part.pivot is not None:
            ax, ay = self.axes.get(part.name, (0, 0))
            if ax or ay:
                px, py, pz = part.pivot
                tx, ty = ay * 0.3, ax * 0.3       # tilt angles: up/down around x, left/right around y
                cx_, sx_, cy_, sy_ = math.cos(tx), math.sin(tx), math.cos(ty), math.sin(ty)
                out = []
                for x, y, z in verts:
                    x, y, z = x - px, y - py, z - pz
                    y, z = y * cx_ + z * sx_, -y * sx_ + z * cx_
                    x, z = x * cy_ + z * sy_, -x * sy_ + z * cy_
                    out.append((x + px, y + py, z + pz))
                verts = out
        if part.name in self.pressed and part.role not in ("stick", "trigger"):
            nz = -2.0 if part.normal[2] > 0 else 2.0
            verts = [(x, y, z + nz) for x, y, z in verts]
        return verts

    def _color(self, part):
        base = self.mat[part.role][0]
        if part.name in self.pressed:
            return theme.ACCENT
        level = self.levels.get(part.name)
        if level and level > .02:
            return mix(base, theme.ACCENT, level)
        return base

    def render(self):
        (a, b, c), (d, e, f), (g, h, i) = self._matrix()
        s, ox, oy = self.scale, self.cx, self.cy
        # painter's order between parts: the shell, with whatever sits on a side the eye can see drawn after it
        sides = {"front": i > 0, "back": i < 0, "top": h > -0.25}
        groups, labels = [], []
        for part in self.parts:
            faces = []
            tv = [(a * x + b * y + c * z, d * x + e * y + f * z, g * x + h * y + i * z) for x, y, z in self._local(part)]
            proj = [(ox + s * x * FOCAL / (FOCAL - z), oy - s * y * FOCAL / (FOCAL - z)) for x, y, z in tv]
            rgb = _rgb(self._color(part))
            for face in part.faces:
                p0, p1, p2 = tv[face[0]], tv[face[1]], tv[face[2]]
                ux, uy, uz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
                vx, vy, vz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
                nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
                ln = math.sqrt(nx * nx + ny * ny + nz * nz)
                if ln < 1e-9:
                    continue
                nx, ny, nz = nx / ln, ny / ln, nz / ln
                # facing away from the eye (perspective: test against the ray to the face)
                if nx * p0[0] + ny * p0[1] + nz * (p0[2] - FOCAL) >= 0:
                    continue
                diff = max(0.0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2])
                shade = 0.3 + 0.72 * diff
                depth = sum(tv[k][2] for k in face) / len(face)
                if part.role == "led":
                    faces.append((depth, face, proj, part, shade, None))
                    continue
                spec = max(0.0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]) ** 28 * 70
                color = "#%02x%02x%02x" % tuple(min(255, int(ch * shade + spec)) for ch in rgb)
                faces.append((depth, face, proj, part, shade, color))
            if faces:
                depth = sum(f[0] for f in faces) / len(faces)
                rank = 1 if part.side == "body" else (2 if sides[part.side] else 0)
                faces.sort(key=lambda t: t[0])
                groups.append(((rank, depth), faces))
            if part.label:
                (nx, ny, nz) = part.normal
                vz = g * nx + h * ny + i * nz
                x, y, z = self._local_point(part, part.anchor, (a, b, c, d, e, f, g, h, i))
                labels.append((part, vz > 0.25 and sides[part.side], ox + s * x * FOCAL / (FOCAL - z),
                               oy - s * y * FOCAL / (FOCAL - z)))
        groups.sort(key=lambda t: t[0])
        faces = [f for _key, fs in groups for f in fs]
        self.led_items = {}
        conf, coords = self.c.itemconfigure, self.c.coords
        for item, (_depth, face, proj, part, shade, color) in zip(self.pool, faces):
            if color is None:
                color = self._led(part.led, shade)
                self.led_items.setdefault(part.led, []).append((item, shade))
            coords(item, *[v for k in face for v in proj[k]])
            conf(item, fill=color, outline=color, state="normal")
        for item in self.pool[len(faces):]:
            conf(item, state="hidden")
        for part, shown, x, y in labels:
            text = self.labels[part]
            if shown:
                coords(text, x, y)
                fg = theme.BG if part.name in self.pressed else self.mat[part.role][1]
                conf(text, fill=fg, state="normal")
                self.c.tag_raise(text)
            else:
                conf(text, state="hidden")

    def _local_point(self, part, p, m):
        a, b, c, d, e, f, g, h, i = m
        x, y, z = p
        if part.name in self.pressed and part.role not in ("stick", "trigger"):
            z += -2.0 if part.normal[2] > 0 else 2.0
        return a * x + b * y + c * z, d * x + e * y + f * z, g * x + h * y + i * z
