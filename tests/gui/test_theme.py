"""theme (fonts, skins, dark/light interface themes) plus sanity checks of the constant tables in catalog and geometry."""
import pytest

from ultimate2.gui import app as app_mod, catalog, geometry, pages, theme, widgets

from .conftest import click, make_app, walk


@pytest.mark.parametrize("families,expected", [([], "Sans"), (["Foo", "Noto Sans", "Cantarell"], "Cantarell"),
                                               (["DejaVu Sans", "Inter"], "Inter")])
def test_pick_family(monkeypatch, families, expected):
    monkeypatch.setattr(theme.tkfont, "families", lambda root=None: families)
    assert theme.pick_family(None) == expected


def test_font(monkeypatch):
    monkeypatch.setattr(theme, "FAMILY", "Foo")
    assert theme.font(10) == ("Foo", 10, "normal")
    assert theme.font(9, "bold") == ("Foo", 9, "bold")


def test_skins_are_complete():
    roles = set(geometry.ROLES.values()) | {"btn"}
    for name in theme.EDITION_SKINS.values():
        assert name in theme.SKINS
    for sk in theme.SKINS.values():
        assert roles <= set(sk) and len(sk["body"]) == 3
    assert set(theme.THEME_NAMES) == {2, 3, 4, 5}


def test_catalog():
    assert [k for _, k in catalog.SECTIONS][0] == "buttons" and "None" in catalog.KEY_NAMES
    assert "P3" in catalog.KEY_NAMES and catalog.DISPLAY == {"P1": "PR", "P2": "PL", "P3": "L4", "P4": "R4"}
    assert set(catalog.GYRO_KEYS) == {"LT", "RT", "LB", "RB", "L3", "R3"}
    assert {t for _, _, t in catalog.LED_TARGETS} == {2, 3, 4}


def test_geometry_parts_fit_the_box():
    assert set(geometry.BEHIND) <= set(geometry.PARTS) and set(geometry.ROLES) <= set(geometry.PARTS)
    for pts in (geometry.BODY, geometry.LB_PTS, geometry.LT_PTS):
        assert all(0 <= x <= geometry.WIDTH and 0 <= y <= geometry.HEIGHT for x, y in pts)
    assert all(target in geometry.PARTS or target == "sticks" for *_, target in geometry.CALLOUTS)
    assert all(12 <= y <= geometry.HEIGHT - 12 for _t, _s, y, *_ in geometry.CALLOUTS)   # 22-unit cards + outline fit


# ---------------------------------------------------------------- dark / light interface themes
def test_palettes_have_the_same_names():
    dark, light = (set(theme.PALETTES[k]) for k in ("dark", "light"))
    assert dark == light and set(theme.UI_THEMES) == set(theme.PALETTES) and theme.DEFAULT_UI_THEME == "dark"


def test_apply_updates_theme_and_the_copies_in_other_modules():
    assert theme.apply("light") == "light" and theme.UI_THEME == "light"
    light = theme.PALETTES["light"]
    assert theme.BG == light["BG"] and pages.BG == light["BG"] and widgets.TILE == light["TILE"]
    assert theme.SKINS["line"]["line"] == light["LINE_FG"] and theme.SKINS["line"]["body"][0] == light["BG"]
    assert theme.SKINS["dark"]["btn"][2] == theme.LABEL                 # labels on dark buttons stay light
    assert theme.apply("no-such-theme") == "dark" and pages.BG == theme.PALETTES["dark"]["BG"]


def test_dark_palette_is_the_original_look():
    theme.apply("dark")
    assert (theme.BG, theme.TILE, theme.FG, theme.ACCENT) == ("#1b1b1b", "#262626", "#ececec", "#4cd964")
    assert theme.SKINS["line"]["line"] == "#e8e8e8"


def test_app_starts_in_the_saved_theme(monkeypatch):
    app_mod.save_settings({"theme": "light"})
    a = make_app(monkeypatch)
    try:
        assert a.ui_theme == "light" and a.cget("bg") == theme.PALETTES["light"]["BG"]
        assert a.theme_var.get() == "light" and a.theme_pick.get() == "light"
    finally:
        a.destroy()
        app_mod.save_settings({})              # the shared window may be built next, before the settings reset


def test_choosing_a_theme_saves_and_restarts(app, monkeypatch):
    app_mod.save_settings({"lang": "pt"})
    destroyed = []
    monkeypatch.setattr(app, "destroy", lambda: destroyed.append(1))
    chip = lambda text: next(w for w in walk(app.pages["profile"]) if isinstance(w, widgets.Pill) and w.text == text)
    click(app, chip("Escuro"))                                  # the theme in use: nothing happens
    assert not destroyed and not app.restart
    click(app, chip("Claro"))
    app.update()
    assert destroyed == [1] and app.restart is True
    assert app_mod.load_settings() == {"lang": "pt", "theme": "light"}
    app.restart = False
    app.theme_var.set("dark")                                   # the shared window keeps the theme it was built in


def test_footer_theme_selector(app, monkeypatch):
    foot = app.status.master
    picker = foot.pack_slaves()[5]
    assert picker.text == "Escuro  ▾"
    destroyed = []
    monkeypatch.setattr(app, "destroy", lambda: destroyed.append(1))
    picker.menu.invoke(1)
    app.update()
    assert destroyed == [1] and app_mod.load_settings() == {"theme": "light"}
    app.restart = False
    app.theme_pick.set("dark")
