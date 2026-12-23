"""model3d: the procedural Ultimate 2 model (closed, outward-facing solids; LEDs; JSON for the web version)."""
import json
import os

import pytest

from ultimate2 import model3d as m

WEB_MODEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "src", "adapters", "ui", "model3d.json")


def volume(part):
    """Signed volume (divergence theorem): positive when the faces point outwards."""
    s = 0.0
    for f in part.faces:
        for a, b, c in ([f] if len(f) == 3 else [(f[0], f[1], f[2]), (f[0], f[2], f[3])]):
            (ax, ay, az), (bx, by, bz), (cx, cy, cz) = part.verts[a], part.verts[b], part.verts[c]
            s += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)
    return s / 6


def normal_z(part, f):
    (ax, ay, _), (bx, by, _), (cx, cy, _) = (part.verts[i] for i in f[:3])
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)


@pytest.mark.parametrize("detail", ["low", "high"])
def test_every_solid_is_closed_and_faces_outwards(detail):
    parts = m.build(detail)
    names = {p.name for p in parts if p.name}
    assert names == {"LT", "RT", "LB", "RB", "P1", "P2", "P3", "P4", "L3", "R3", "A", "B", "X", "Y", "Select", "Start",
                     "Home", "Star", "Up", "Down", "Left", "Right"}
    for p in parts:
        assert all(i < len(p.verts) for f in p.faces for i in f) and all(len(f) in (3, 4) for f in p.faces)
        if p.role not in ("led", "well"):                   # open surfaces lying on the shell
            assert volume(p) > 0, (p.name, p.role)
    (x0, x1), (y0, y1), (z0, z1) = m.bounds(parts)
    assert -221 < x0 < x1 < 221 and y1 < 170 and z0 >= -m.DEPTH - 30 and z1 < 30


def test_leds_one_segment_each_facing_the_viewer_clockwise_from_the_top():
    leds = [p for p in m.build("low") if p.role == "led"]
    assert sorted(p.led for p in leds) == list(range(24))
    assert all(normal_z(p, f) > 0 for p in leds for f in p.faces)
    left = {p.led: p for p in leds}
    top, right = left[0].verts[0], left[3].verts[0]          # index 0 at the top, 3 at the right (clockwise)
    cx, cy, _ = m.to3(*m.g.RINGS[0][:2])
    assert top[1] > cy and abs(top[0] - cx) < 10 and right[0] > cx and abs(right[1] - cy) < 10


def test_parts_know_their_side_label_and_pivot():
    parts = {p.name: p for p in m.build("low") if p.name}
    assert parts["LT"].side == "top" and parts["P1"].side == "back" and parts["A"].side == "front"
    assert parts["P1"].normal == (0, 0, -1) and parts["A"].label == "A" and parts["P3"].label == "L4"
    assert parts["L3"].pivot is not None and parts["A"].pivot is None
    assert [p for p in m.build("low") if p.side == "body"][0].role == "body"


def test_helpers():
    assert m.area([(0, 0), (1, 0), (0, 1)]) == 0.5
    assert m.ccw([(0, 0), (0, 1), (1, 0)]) == [(1, 0), (0, 1), (0, 0)]
    assert m.resample([(0, 0), (4, 0), (4, 4), (0, 4)], 8)[1] == (2, 0)
    assert m.normals([(0, 0), (0, 0), (1, 0)])[1] == (0, 1)              # repeated point: no division by zero
    assert m.dedupe([(1, 1), (1, 1), (2, 2)]) == [(1, 1), (2, 2)]
    sq = [(0, 0), (2, 0), (2, 2), (0, 2)]
    assert len(m.triangulate(sq)) == 2
    assert len(m.triangulate([(0, 0), (1, 0), (2, 0), (3, 0), (1, 1)])) == 3   # collinear run: fan fallback
    assert len(m.spline(sq, 4)) == 16 and len(m.circle(0, 0, 1, 6)) == 6
    assert m.stadium_pts(0, 0, 10, 4, 8)[0] == (10, 2)


def test_json_shape():
    data = m.to_json(m.build("low"))
    assert data["width"] == 440 and data["units"] == "drawing"
    for p in data["parts"]:
        assert len(p["verts"]) % 3 == 0 and len(p["tris"]) % 3 == 0
        assert max(p["tris"]) < len(p["verts"]) // 3
    a = next(p for p in data["parts"] if p["name"] == "A")
    assert a["label"] == "A" and len(a["anchor"]) == 3 and a["normal"] == [0, 0, 1]
    assert {p["led"] for p in data["parts"] if p["role"] == "led"} == set(range(24))
    assert next(p for p in data["parts"] if p["name"] == "L3")["pivot"]


def test_web_model_is_up_to_date():
    """web/src/adapters/ui/model3d.json is what tools/export_model3d.py writes now (run it after changing the model)."""
    with open(WEB_MODEL, encoding="utf-8") as f:
        assert json.load(f) == json.loads(json.dumps(m.to_json(m.build("high"))))
