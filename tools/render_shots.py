#!/usr/bin/env python3
"""Render the four dossier screenshots from the game's own staged scenes.

Mirrors game/index.html layout and colours (dark slate, gold headings, coloured
ASCII glyphs) at 1280x800, drawing the exact map cells and panel lines that
tools/dump_shot.mjs exports from the real engine state.
"""
import json
import subprocess
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
BG = (16, 20, 28)
BOX = (22, 29, 42)
BORDER = (51, 68, 95)
GOLD = (242, 212, 146)
TEXT = (216, 226, 240)
MUTED = (143, 165, 196)
CELL_COLORS = {
    "hero": (255, 226, 122), "rock": (90, 108, 138), "pine": (78, 138, 90),
    "path": (125, 142, 169), "scree": (160, 139, 98), "ice": (174, 227, 255),
    "chasm": (255, 122, 107), "shadow": (107, 90, 158), "snow": (238, 244, 255),
    "water": (77, 184, 232), "exit": (255, 215, 107), "shrine": (255, 226, 122),
    "relic": (255, 226, 122), "item": (143, 227, 136), "foe": (255, 143, 122),
    "foe-hot": (255, 83, 64), "intent": (255, 83, 64),
}
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
MONO_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"


def font(size, bold=False):
    return ImageFont.truetype(MONO_B if bold else MONO, size)


def render(scene, out_name):
    data = json.loads(subprocess.check_output(
        ["node", str(ROOT / "tools/dump_shot.mjs"), scene, "mountain-1"], text=True))
    img = Image.new("RGB", (1280, 800), BG)
    d = ImageDraw.Draw(img)
    d.text((18, 10), "WHEN THE MOUNTAIN CALLS", font=font(26, True), fill=GOLD)
    d.text((470, 16), "nine regions, one pack, no free steps", font=font(15), fill=MUTED)
    y = 46
    for line in textwrap.wrap(data["legend"], 118):
        d.text((18, y), line, font=font(12), fill=MUTED)
        y += 16
    # Map box
    map_x, map_y, cw, ch = 18, y + 6, 15.2, 24
    d.rounded_rectangle([map_x - 6, map_y - 6, map_x + 34 * cw + 8, map_y + 16 * ch + 8],
                        radius=8, fill=BOX, outline=BORDER)
    x, cy = map_x, map_y
    for cell in data["cells"]:
        if cell.get("newline"):
            x, cy = map_x, cy + ch
            continue
        d.text((x, cy), cell["glyph"], font=font(19, cell["cls"] in ("hero", "foe", "foe-hot", "item", "exit")),
               fill=CELL_COLORS.get(cell["cls"], TEXT))
        x += cw
    # Panel lines
    px, py, pw = 560, map_y - 6, 700
    d.rounded_rectangle([px, py, px + pw, 786], radius=8, fill=BOX, outline=BORDER)
    py += 10
    for raw in data["panel"]:
        heading = raw.isupper() and len(raw) > 4 or raw.startswith(("SEED", "ENCOUNTER", "PACK", "@ HP", "NO FOE", "LOG"))
        for line in textwrap.wrap(raw, 74) or [""]:
            if py > 762:
                break
            d.text((px + 14, py), line, font=font(14, heading), fill=GOLD if heading else TEXT)
            py += 19
        py += 3
    out = ROOT / "screenshots" / out_name
    img.save(out, quality=88)
    print(out_name, out.stat().st_size)


if __name__ == "__main__":
    render("quest", "1-quest.jpg")
    render("encounter", "2-encounter.jpg")
    render("gear", "3-gear-swap.jpg")
    render("return", "4-changed-return.jpg")
