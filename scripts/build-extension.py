#!/usr/bin/env python3
"""Zips extension/ for the browser stores: one build for Chromium, one for Firefox."""
import json, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE, OUT = ROOT / "extension", ROOT / "dist"
manifest = json.loads((SOURCE / "manifest.json").read_text())
OUT.mkdir(exist_ok=True)

for target in ("chromium", "firefox"):
    m = json.loads(json.dumps(manifest))
    if target == "chromium":
        del m["background"]["scripts"], m["browser_specific_settings"]
    else:
        del m["background"]["service_worker"]
    out = OUT / f"nudgepet-extension-{target}-{m['version']}.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", json.dumps(m, indent=2))
        for file in sorted(SOURCE.rglob("*")):
            if file.is_file() and file.name != "manifest.json":
                archive.write(file, file.relative_to(SOURCE).as_posix())
    print(out.relative_to(ROOT))
