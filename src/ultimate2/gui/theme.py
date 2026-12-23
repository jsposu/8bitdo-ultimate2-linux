"""Colours, fonts, timings and controller skins of the interface.

Values that other modules read at call time (``FAMILY``, ``AUTOSAVE_MS``, ``POLL_MS``, ``FRAME_MS``, ``RETRY_MS``) are
always accessed as ``theme.NAME`` so they can be changed in one place (and patched in tests).
"""
import sys
import tkinter.font as tkfont

# palettes of the interface themes ("dark" is the original look); apply() copies one into the names below
PALETTES = {
    "dark": dict(BG="#1b1b1b", TILE="#262626", TILE_HI="#313131", LINE="#3c3c3c", FG="#ececec", MUTED="#8c8c8c",
                 ACCENT="#4cd964", ACCENT_HI="#62e07a", DANGER="#ff6b6b", WARN="#ffcc66", WARN_BG="#2b2618",
                 DANGER_BG="#3a1d1d", BODY_FILL="#222222", SEL_FILL="#1d3524", DISABLED_FILL="#202020",
                 CALLOUT_FILL="#1d1733", CALLOUT_LINE="#7c5cd6", CALLOUT_DOT="#b9a1ec", LINE_FG="#e8e8e8",
                 LINE_DETAIL="#6b6b6b", LINE_LED_OFF="#4a4a4a"),
    "light": dict(BG="#f2f2f4", TILE="#ffffff", TILE_HI="#e6e6ea", LINE="#cfcfd6", FG="#1c1c1f", MUTED="#6b6b74",
                  ACCENT="#1e9e3e", ACCENT_HI="#27b54a", DANGER="#d23b3b", WARN="#8a5a00", WARN_BG="#fbf0d4",
                  DANGER_BG="#fbe1e1", BODY_FILL="#e9e9ed", SEL_FILL="#d3f0da", DISABLED_FILL="#ececf0",
                  CALLOUT_FILL="#ede7fb", CALLOUT_LINE="#7c5cd6", CALLOUT_DOT="#6a4cc4", LINE_FG="#2a2a2e",
                  LINE_DETAIL="#9a9aa2", LINE_LED_OFF="#c4c4ca"),
}
UI_THEMES = {"dark": "Escuro", "light": "Claro"}     # names shown in the UI (translated where displayed)
DEFAULT_UI_THEME = "dark"
UI_THEME = DEFAULT_UI_THEME

BG, TILE, TILE_HI, LINE, FG, MUTED, ACCENT, DANGER, WARN = (PALETTES["dark"][k] for k in (
    "BG", "TILE", "TILE_HI", "LINE", "FG", "MUTED", "ACCENT", "DANGER", "WARN"))
ACCENT_HI, WARN_BG, DANGER_BG = PALETTES["dark"]["ACCENT_HI"], PALETTES["dark"]["WARN_BG"], PALETTES["dark"]["DANGER_BG"]
BODY_FILL, SEL_FILL = PALETTES["dark"]["BODY_FILL"], PALETTES["dark"]["SEL_FILL"]
DISABLED_FILL = PALETTES["dark"]["DISABLED_FILL"]
CALLOUT_FILL, CALLOUT_LINE, CALLOUT_DOT = (PALETTES["dark"][k] for k in ("CALLOUT_FILL", "CALLOUT_LINE", "CALLOUT_DOT"))

# timings (ms) and the ripple duration (s)
AUTOSAVE_MS, POLL_MS, FRAME_MS = 400, 2500, 33
RETRY_MS = 3000                  # next read attempt while the controller does not answer
TOOLTIP_MS = 500
PULSE = 0.35

FAMILY = "Sans"          # replaced at startup by pick_family()
PREFERRED_FAMILIES = ("Inter", "Cantarell", "Noto Sans", "DejaVu Sans")


def pick_family(root):
    """Nicest installed UI font (fallback: Tk's generic "Sans")."""
    return next((f for f in PREFERRED_FAMILIES if f in tkfont.families(root)), "Sans")


def font(size, weight="normal"):
    return (FAMILY, size, weight)


# LED theme names shown in the UI (protocol values: see ultimate2.protocol.THEMES)
THEME_NAMES = {2: "Dinâmico", 3: "Roda", 4: "Personalizado", 5: "Desligado"}

# controller skins: body gradient (top, middle, bottom) and (fill, outline, label) per button role. Labels on the
# dark buttons of the "dark" and "lilac" skins stay light whatever the interface theme.
LINE_FG = PALETTES["dark"]["LINE_FG"]
LABEL = "#ececec"


def _skins():
    p = PALETTES[UI_THEME]
    bg, ink = p["BG"], p["LINE_FG"]
    return {
        # outline drawing in the style of the controller diagrams: strokes on the background, no fills
        "line": dict(name="Linhas", line_art=True, glow=None, body=(bg, bg, bg), line=ink, detail=p["LINE_DETAIL"],
                     well=bg, led_off=p["LINE_LED_OFF"], btn=(bg, ink, ink), face=(bg, ink, ink),
                     dpad=(bg, bg, ink), stick=(bg, ink, ink), shoulder=(bg, ink, ink),
                     trigger=(bg, ink, ink), home=(bg, ink, ink)),
        "dark": dict(name="Preto", glow="#4b2f9a", body=("#2c2c2c", "#232323", "#1a1a1a"), line="#6a6a6a",
                     well="#161616", led_off="#3a3a3a", btn=("#2e2e2e", "#808080", LABEL),
                     face=("#2e2e2e", "#808080", LABEL), dpad=("#2e2e2e", "#2e2e2e", LABEL),
                     stick=("#1e1e1e", "#5a5a5a", LABEL), shoulder=("#2e2e2e", "#808080", LABEL),
                     trigger=("#262626", "#6a6a6a", LABEL), home=("#2e2e2e", "#808080", LABEL)),
        # colours sampled from a photo of the edition: pale mauve-pink fading to dark mauve, white shoulders and
        # ABXY with red letters, black d-pad and sticks, a pink heart on Home
        "lilac": dict(name="Rosa", glow="#6a3a5e", body=("#e2d0de", "#ab97ab", "#6f5a73"), line="#5e4a62",
                      well="#241b26", led_off="#4a3a4e", btn=("#e6d9e2", "#9a8597", "#4a3550"),
                      face=("#fdf9fb", "#c4afbd", "#a3122a"), dpad=("#2c2c30", "#2c2c30", LABEL),
                      stick=("#2a2a2e", "#46464c", LABEL), shoulder=("#f7f2f5", "#c3b1bd", "#4a3550"),
                      trigger=("#ece3e9", "#b6a2b1", "#4a3550"), home=("#e9a8c6", "#c27a9e", "#ffffff")),
    }


SKINS = _skins()
# controller edition (the app's m_ControllerColor) -> skin; 3 is the lilac edition with red stick rings
EDITION_SKINS = {3: "lilac"}
DEFAULT_SKIN = "line"            # editions without a skin of their own


def apply(name):
    """Switch the interface to the palette ``name`` (unknown names: the default). Call it before the window is built:
    it updates the names here and the copies that ``from .theme import ...`` made in the other gui modules."""
    global UI_THEME
    UI_THEME = name if name in PALETTES else DEFAULT_UI_THEME
    values = PALETTES[UI_THEME]
    globals().update(values)
    SKINS.clear()
    SKINS.update(_skins())
    for mod_name, mod in list(sys.modules.items()):
        if mod_name.startswith(__package__ + ".") and mod is not sys.modules[__name__]:
            for key, value in values.items():
                if key in vars(mod):
                    setattr(mod, key, value)
    return UI_THEME
