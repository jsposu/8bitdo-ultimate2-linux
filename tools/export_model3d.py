#!/usr/bin/env python3
"""Write the 3D model of the controller (``ultimate2.model3d``, high detail) as JSON for the web version.

Run it after changing the model: ``python3 tools/export_model3d.py``. ``tests/test_model3d.py`` checks the file is
up to date.
"""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "src"))

from ultimate2 import model3d  # noqa: E402

OUT = os.path.join(ROOT, "web", "src", "adapters", "ui", "model3d.json")

if __name__ == "__main__":
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(model3d.to_json(model3d.build("high")), f, separators=(",", ":"))
        f.write("\n")
    print(OUT, os.path.getsize(OUT), "bytes")
