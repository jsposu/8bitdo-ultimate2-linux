"""The 3D view (software renderer on a canvas) and the 2D / 3D switch of the home and LED pages."""
import math
import re
import tkinter as tk
from types import SimpleNamespace

import pytest

from ultimate2 import model3d, models
from ultimate2.gui import app as app_mod, theme, view3d, widgets

from .conftest import click, walk


@pytest.fixture
def view(scratch):
    c = tk.Canvas(scratch, width=300, height=220)
    c.pack()
    return view3d.View3D(c, 0.5, 150, 110)


def shown(v):
    return [i for i in v.pool if v.c.itemcget(i, "state") == "normal"]


def fills(v):
    return [v.c.itemcget(i, "fill") for i in shown(v)]


# ---------------------------------------------------------------- renderer
def test_materials_show_the_outline_skin_as_the_black_controller():
    line, dark, lilac = (view3d.materials(theme.SKINS[k]) for k in ("line", "dark", "lilac"))
    assert line == dark and dark["body"][0] == theme.SKINS["dark"]["body"][1]
    assert lilac["face"] == (theme.SKINS["lilac"]["face"][0], theme.SKINS["lilac"]["face"][2])


def test_render_paints_only_faces_towards_the_eye_and_labels_in_front(view):
    view.render()
    front = len(shown(view))
    assert 0 < front < len(view.pool)
    label = next(t for p, t in view.labels.items() if p.name == "A")
    paddle = next(t for p, t in view.labels.items() if p.name == "P1")
    assert view.c.itemcget(label, "state") == "normal" and view.c.itemcget(paddle, "state") == "hidden"
    view.yaw, view.pitch = math.pi, 0.2                     # from behind: the paddles show, the face buttons do not
    view.render()
    assert view.c.itemcget(label, "state") == "hidden" and view.c.itemcget(paddle, "state") == "normal"


def test_drag_turns_and_clamps_double_click_resets(view):
    view.press(SimpleNamespace(x=10, y=10))
    view.drag(SimpleNamespace(x=110, y=10))
    assert view.yaw == pytest.approx(view3d.HOME[0] + 1)
    view._drag = None                                       # a drag without its press starts from where it is
    view.drag(SimpleNamespace(x=0, y=0))
    view.drag(SimpleNamespace(x=0, y=1000))
    assert view.pitch == view3d.PITCH_MAX
    view.turn(10, -10)
    assert -math.pi <= view.yaw <= math.pi and view.pitch == -view3d.PITCH_MAX
    view.reset()
    assert (view.yaw, view.pitch) == view3d.HOME
    view.turn(1, 0)
    view.c.tk.eval(re.sub(r"%.", "0", view.c.bind("<Double-Button-1>")))    # double-click on the canvas resets too
    assert (view.yaw, view.pitch) == view3d.HOME


def test_update_redraws_everything_or_just_the_leds(view, monkeypatch):
    view.update(pressed={"A"}, levels={"RT": .5}, axes={"L3": (0.5, -0.5)}, leds=["#ff0000"] * 24)
    green = [f for f in fills(view) if int(f[3:5], 16) > int(f[1:3], 16) + 40]   # the pressed A, lit in the accent
    assert green
    a_label = next(t for p, t in view.labels.items() if p.name == "A")
    assert view.c.itemcget(a_label, "fill") == theme.BG
    renders = []
    monkeypatch.setattr(view, "render", lambda: renders.append(1))
    leds_before = {i: view.c.itemcget(i, "fill") for items in view.led_items.values() for i, _s in items}
    view.update(pressed={"A"}, levels={"RT": .5}, axes={"L3": (0.5, -0.5)}, leds=["#00ff00"] * 24)
    assert not renders
    leds_after = {i: view.c.itemcget(i, "fill") for items in view.led_items.values() for i, _s in items}
    assert leds_before and all(leds_before[i] != leds_after[i] for i in leds_before)
    view.update(pressed={"A"}, levels={"RT": .5}, axes={"L3": (0.5, -0.5)}, leds=["#00ff00"] * 24)
    assert not renders                                      # nothing changed at all
    view.update()
    assert renders == [1]


def test_pressed_parts_sink_triggers_tint_sticks_tilt(view):
    parts = {p.name: p for p in view.parts if p.name}
    assert view._local(parts["A"]) == parts["A"].verts
    view.pressed = {"A", "P1", "L3", "LT"}
    assert view._local(parts["A"])[0][2] == parts["A"].verts[0][2] - 2
    assert view._local(parts["P1"])[0][2] == parts["P1"].verts[0][2] + 2      # the back paddle sinks backwards
    assert view._local(parts["L3"]) == parts["L3"].verts                       # pressed sticks do not sink
    view.axes = {"L3": (1, 0)}
    tilted = view._local(parts["L3"])
    top = max(range(len(tilted)), key=lambda k: parts["L3"].verts[k][2])
    assert tilted[top][0] > parts["L3"].verts[top][0]                          # pushed right: the cap leans right
    view.pressed = set()
    view.levels = {"LT": 0.01, "RT": 0.5}
    assert view._color(parts["LT"]) == view.mat["trigger"][0]
    assert view._color(parts["RT"]) not in (view.mat["trigger"][0], theme.ACCENT)
    m = view._matrix()
    flat = tuple(v for row in m for v in row)
    assert view._local_point(parts["P1"], (0, 0, 0), flat) == (0, 0, 0)
    view.pressed = {"P1"}
    assert view._local_point(parts["P1"], (0, 0, 0), flat) == pytest.approx((m[0][2] * 2, m[1][2] * 2, m[2][2] * 2))


def test_leds_off_use_the_skin_colour_and_degenerate_faces_are_skipped(view):
    view.set_skin(theme.SKINS["lilac"])
    assert view._led(0, 1.0) == theme.SKINS["lilac"]["led_off"]
    flat = model3d.Part("", "btn")
    flat.add((0, 0, 50), (0, 0, 50), (1, 1, 50))
    flat.faces.append((0, 1, 2))
    view.parts.append(flat)
    view.render()                                           # a zero-area face is not drawn (and does not crash)


# ---------------------------------------------------------------- the switch in the window
def _chip(app, page, text):
    return next(w for w in walk(app.views[page]["switch"][0]) if isinstance(w, widgets.Pill) and w.text == text)


def test_switch_builds_the_3d_views_saves_the_choice_and_back(app, settings_file):
    assert app.view_mode == "2d" and app.views["home"]["3d"] is None
    click(app, _chip(app, "home", "3D"))
    assert app.view_mode == "3d" and app_mod.load_settings() == {"view": "3d"}
    for page in ("home", "leds"):
        v = app.views[page]
        assert v["3d"] is not None and v["3d"].c.winfo_manager() == "pack" and v["2d"].winfo_manager() == ""
    app.choose_view("3d")                                    # already there: nothing to do
    app.set_skin_pref("lilac")
    assert app.views["home"]["3d"].mat["face"][0] == theme.SKINS["lilac"]["face"][0]
    app.set_skin_pref(theme.DEFAULT_SKIN)
    click(app, _chip(app, "leds", "2D"))
    assert app.view_mode == "2d" and app.views["home"]["2d"].winfo_manager() == "pack"
    assert app.views["home"]["3d"].c.winfo_manager() == "" and app_mod.load_settings()["view"] == "2d"


def test_animate_feeds_the_visible_3d_view(app, monkeypatch):
    app.set_view("3d")
    try:
        seen = []
        monkeypatch.setattr(app.views["home"]["3d"], "update", lambda *a: seen.append(a))
        app.show("home")
        app.pad_down.add("A")
        app.pad_axes.update({0: 32767, 1: -32767, 2: 32767})
        app.animate()
        pressed, levels, axes, leds = seen[-1]
        assert "A" in pressed and levels["LT"] == 1 and axes["L3"] == (1, 1) and leds is not None and len(leds) == 24
        app.show("buttons")
        assert not app.frame_3d("buttons", 0, None)          # no 3D view on that page
        app.animate()
    finally:
        app.pad_down.clear()
        app.pad_axes.clear()
        app.show("home")
        app.set_view("2d")


def test_pose_lights_the_extras_through_their_function(app):
    app.v["keys"]["P1"].set("A")
    app.pad_down.add("A")
    app.lit_until["B"] = 1e12
    try:
        pressed, _levels, _axes = app.pose_3d(0)
        assert {"A", "P1", "B"} <= pressed
    finally:
        app.pad_down.clear()
        app.lit_until.clear()
        app.v["keys"]["P1"].set("P1")


def test_other_controllers_have_no_switch_and_stay_in_2d(app):
    app.view_pref = "3d"
    app.model = models.ULTIMATE_BT
    try:
        app.refresh_view_switches()
        assert app.view_mode == "2d" and app.views["home"]["switch"][0].winfo_manager() == ""
    finally:
        app.model = models.ULTIMATE2
        app.view_pref = "2d"
        app.refresh_view_switches()
    assert app.views["home"]["switch"][0].winfo_manager() == "place" and app.view_mode == "2d"


def test_app_starts_in_the_saved_view(monkeypatch):
    from .conftest import make_app
    app_mod.save_settings({"view": "3d"})
    a = make_app(monkeypatch)
    try:
        assert a.view_mode == "3d" and a.views["home"]["3d"] is not None
    finally:
        a.destroy()
        app_mod.save_settings({})
