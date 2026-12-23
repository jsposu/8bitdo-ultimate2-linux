"""Mixin: the 2D / 3D switch of the home and LED pages and the live state fed to the 3D view (Ultimate 2 only)."""
import tkinter as tk

from .. import models
from .catalog import DISPLAY
from .theme import BG, SKINS
from .view3d import View3D

VIEW_MODES = (("2d", "2D"), ("3d", "3D"))


class Live3D:
    """Needs ``self.views`` = {page: {"holder", "2d", "3d", "switch"}}, filled by :meth:`view_switch` and
    :meth:`view_holder` while the pages are built."""

    def view_holder(self, parent, page, canvas2d_factory):
        """A frame holding the page's 2D drawing (made by ``canvas2d_factory(holder)``) and, once asked for, its 3D
        view; returns the 2D canvas."""
        holder = tk.Frame(parent, bg=BG)
        holder.pack()
        canvas = canvas2d_factory(holder)
        canvas.pack()
        self.views.setdefault(page, {}).update({"holder": holder, "2d": canvas, "3d": None})
        return canvas

    def view_switch(self, parent, page, **place):
        """The "2D | 3D" chips of ``page``, placed over its drawing (``place`` options, default: top right)."""
        s = self.s
        box = tk.Frame(parent, bg=parent["bg"], width=int(140 * s), height=int(34 * s))
        box.pack_propagate(False)
        box.grid_propagate(False)
        place = place or dict(relx=1, rely=0, anchor="ne")
        box.place(**place)
        self.chips(box, self.view_var, list(VIEW_MODES), 2)
        self.views.setdefault(page, {})["switch"] = (box, place)
        return box

    def set_view(self, mode):
        """Show the drawings in 2D or 3D on every page (the 3D view is built the first time it is shown)."""
        mode = mode if mode == "3d" and self.model is models.ULTIMATE2 else "2d"
        self.view_mode = mode
        for page, v in self.views.items():
            if mode == "3d" and v["3d"] is None:
                c2 = v["2d"]
                w, h = int(c2["width"]), int(c2["height"])
                cv = tk.Canvas(v["holder"], width=w, height=h, bg=BG, highlightthickness=0)
                v["3d"] = View3D(cv, h / 420, w / 2, h / 2 + 4 * self.s)
                v["3d"].set_skin(SKINS[self.skin])
            if mode == "3d":
                v["2d"].pack_forget()
                v["3d"].c.pack()
                v["3d"].render()
            else:
                if v["3d"] is not None:
                    v["3d"].c.pack_forget()
                v["2d"].pack()
            v["switch"][0].lift()

    def choose_view(self, mode):
        """The switch was clicked: remember the choice and apply it."""
        if mode != self.view_mode:
            self.view_pref = mode
            self.remember(view=mode)
            self.set_view(mode)

    def refresh_view_switches(self):
        """The switch only exists for the Ultimate 2 (the model of the 3D view); other controllers stay in 2D."""
        for v in self.views.values():
            box, place = v["switch"]
            if self.model is models.ULTIMATE2:
                box.place(**place)
                box.lift()
            else:
                box.place_forget()
        self.set_view(self.view_pref)

    def skin_3d(self):
        for v in self.views.values():
            if v["3d"] is not None:
                v["3d"].set_skin(SKINS[self.skin])
                v["3d"].render()

    def pose_3d(self, now):
        """``(pressed, trigger levels, stick axes)`` of the real controller, for the 3D view."""
        pressed = set()
        for name in self.buttons:
            fn = self.v["keys"][name].get() if name in DISPLAY and not self.preview_only else name
            if name in self.pad_down or set(fn.split("+")) <= self.pad_down or now < self.lit_until.get(name, 0):
                pressed.add(name)
        levels = {n: self.trigger_level(n) for n in ("LT", "RT")}
        axes = {"L3": (self.pad_axes.get(0, 0) / 32767, -self.pad_axes.get(1, 0) / 32767),
                "R3": (self.pad_axes.get(3, 0) / 32767, -self.pad_axes.get(4, 0) / 32767)}
        return pressed, levels, axes

    def frame_3d(self, page, now, leds):
        """Feed the visible 3D view (if any) one frame of live state."""
        v = self.views.get(page)
        if self.view_mode != "3d" or not v or v["3d"] is None:
            return False
        pressed, levels, axes = self.pose_3d(now)
        v["3d"].update(pressed, levels, axes, leds)
        return True
