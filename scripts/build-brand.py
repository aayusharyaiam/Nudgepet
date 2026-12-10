#!/usr/bin/env python3
"""Builds every icon and sound from brand/. Run from the repository root."""
import json, math, re, shutil, struct, subprocess, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"


def render(svg, out, size):
    subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), str(svg), "-o", str(out)], check=True)


def badge(out, letter, color):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="{color}"/>'
           f'<text x="16" y="22" font-family="sans-serif" font-size="18" font-weight="700" text-anchor="middle" fill="#fff">{letter}</text></svg>')
    subprocess.run(["rsvg-convert", "-w", "64", "-h", "64", "-o", str(out)], input=svg.encode(), check=True)


def tone(out, notes, rate=22050):
    frames = bytearray()
    for frequency, seconds in notes:
        count = int(rate * seconds)
        for i in range(count):
            fade = min(1.0, i / 200, (count - i) / 800)
            frames += struct.pack("<h", int(9000 * fade * math.sin(2 * math.pi * frequency * i / rate)))
    with wave.open(str(out), "wb") as file:
        file.setnchannels(1), file.setsampwidth(2), file.setframerate(rate)
        file.writeframes(bytes(frames))


logo, mark = ROOT / "brand/logo.svg", ROOT / "brand/mark.svg"
render(logo, ASSETS / "icon.png", 1024)
render(logo, ASSETS / "dock-icon.png", 512)
for size in (16, 32, 48, 64, 128, 256, 512):
    render(logo, ASSETS / "icons" / f"{size}x{size}.png", size)

# An .ico file is a small header followed by ordinary PNG images.
images = [(size, (ASSETS / "icons" / f"{size}x{size}.png").read_bytes()) for size in (16, 32, 48, 64, 128, 256)]
offset = 6 + 16 * len(images)
header, body = struct.pack("<HHH", 0, 1, len(images)), b""
for size, data in images:
    header += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, offset + len(body), len(data))
    body += data
(ASSETS / "icon.ico").write_bytes(header + body)

for name, size in [("tray-iconTemplate.png", 16), ("tray-iconTemplate@2x.png", 32), ("tray-icon-flashTemplate.png", 16),
                   ("tray-icon-flashTemplate@2x.png", 32), ("tray-icon-flash.png", 32)]:
    render(mark, ASSETS / name, size)

colors = ["#d97757", "#10a37f", "#2563eb", "#7c3aed", "#db2777", "#0891b2", "#ca8a04", "#475569"]
for index, icon in enumerate(sorted((ASSETS / "icons/agents").glob("*.png"))):
    badge(icon, icon.stem[0].upper(), colors[index % len(colors)])

# Simple hats of our own, drawn inside each accessory's existing box.
for file in sorted((ASSETS / "accessories").glob("*.svg")):
    box = re.search(r'viewBox="([^"]+)"', file.read_text()).group(1)
    x, y, w, h = map(float, box.split())
    file.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">'
                    f'<path d="M{x + w * .15} {y + h * .85}L{x + w * .5} {y + h * .1}L{x + w * .85} {y + h * .85}Z" fill="#6d5dfc"/></svg>\n')

for sound in (ASSETS / "sounds").iterdir():
    if sound.suffix == ".wav":
        tone(sound, [(660, .09), (880, .14)])
    elif sound.suffix == ".mp3":
        tone(ROOT / "tone.wav", [(880, .09), (660, .09), (990, .16)] if "confirm" in sound.name else [(660, .09), (880, .18)])
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(ROOT / "tone.wav"), str(sound)], check=True)
        (ROOT / "tone.wav").unlink()
