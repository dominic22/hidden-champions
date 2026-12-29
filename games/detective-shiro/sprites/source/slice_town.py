#!/usr/bin/env python3.9
"""Key magenta sprite sheets and slice isolated town pieces."""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "sprites" / "source"
OUT = ROOT / "sprites" / "town"

SHEETS = {
    "shops-magenta.png": [
        "bakery",
        "tofu-shop",
        "tea-shop",
        "general-store",
        "machiya",
        "school",
    ],
    "landmarks-magenta.png": [
        "clock-tower",
        "shrine",
        "torii",
        "treehouse",
        "stone-bridge",
        "fountain",
    ],
    "props-magenta.png": [
        "lantern-flower",
        "noren-bread",
        "notice-board",
        "stone-bench",
        "bread-crate",
        "hydrangea-pot",
        "rope-rail",
        "stone-lantern",
        "lantern-festival",
        "barrel",
        "crate",
        "shop-awning",
    ],
}


def magenta_score(r: int, g: int, b: int) -> int:
    return (r + b) // 2 - g


def is_magenta(rgb: tuple[int, int, int]) -> bool:
    r, g, b = rgb
    return r >= 150 and b >= 140 and magenta_score(r, g, b) >= 48


def key_magenta(im: Image.Image) -> Image.Image:
    rgba = im.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            if is_magenta((r, g, b)):
                px[x, y] = (r, g, b, 0)

    # Peel the purple chroma fringe off object edges.
    for _ in range(4):
        doomed = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0 or magenta_score(r, g, b) < 22:
                    continue
                if any(px[nx, ny][3] == 0 for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
                    doomed.append((x, y))
        for x, y in doomed:
            r, g, b, _ = px[x, y]
            px[x, y] = (r, g, b, 0)
    return rgba


def components(im: Image.Image, min_alpha: int = 28, min_area: int = 800) -> list[Image.Image]:
    w, h = im.size
    px = im.load()
    seen = [[False] * w for _ in range(h)]
    found: list[tuple[int, int, int, int, int]] = []

    for y in range(h):
        for x in range(w):
            if seen[y][x] or px[x, y][3] < min_alpha:
                continue
            stack = [(x, y)]
            seen[y][x] = True
            minx = maxx = x
            miny = maxy = y
            area = 0
            while stack:
                cx, cy = stack.pop()
                area += 1
                minx = min(minx, cx)
                maxx = max(maxx, cx)
                miny = min(miny, cy)
                maxy = max(maxy, cy)
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] >= min_alpha:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if area >= min_area:
                found.append((miny, minx, maxx, maxy, area))

    # Group into rows by vertical center so a tall neighbor does not steal the sort.
    found.sort(key=lambda b: ((b[0] + b[3]) / 2, b[1]))
    rows: list[list[tuple[int, int, int, int, int]]] = []
    for item in found:
        cy = (item[0] + item[3]) / 2
        placed = False
        for row in rows:
            row_cy = sum((b[0] + b[3]) / 2 for b in row) / len(row)
            if abs(cy - row_cy) < 120:
                row.append(item)
                placed = True
                break
        if not placed:
            rows.append([item])
    ordered = []
    for row in rows:
        row.sort(key=lambda b: b[1])
        ordered.extend(row)

    sprites = []
    pad = 6
    for miny, minx, maxx, maxy, _area in ordered:
        box = (
            max(0, minx - pad),
            max(0, miny - pad),
            min(w, maxx + 1 + pad),
            min(h, maxy + 1 + pad),
        )
        sprites.append(im.crop(box))
    return sprites


def pack(sprites: dict[str, Image.Image], path: Path, cols: int = 4) -> dict:
    cell_w = max(s.width for s in sprites.values()) + 16
    cell_h = max(s.height for s in sprites.values()) + 16
    rows = (len(sprites) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (0, 0, 0, 0))
    frames = {}
    for i, (name, sprite) in enumerate(sprites.items()):
        col, row = i % cols, i // cols
        x = col * cell_w + (cell_w - sprite.width) // 2
        y = row * cell_h + (cell_h - sprite.height) - 8
        sheet.paste(sprite, (x, y), sprite)
        frames[name] = {"x": col * cell_w, "y": row * cell_h, "w": cell_w, "h": cell_h}
    sheet.save(path)
    return {"image": path.name, "cell": {"w": cell_w, "h": cell_h}, "frames": frames}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    atlas = {}
    for filename, names in SHEETS.items():
        keyed = key_magenta(Image.open(SRC / filename))
        keyed.save(SRC / filename.replace("-magenta", "-keyed"))
        pieces = components(keyed)
        print(filename, "found", len(pieces), "expected", len(names))
        if len(pieces) != len(names):
            for i, piece in enumerate(pieces):
                piece.save(OUT / f"_unsorted-{filename[:5]}-{i}.png")
            continue
        group = {}
        for name, piece in zip(names, pieces):
            piece.save(OUT / f"{name}.png")
            group[name] = piece
        sheet_name = filename.replace("-magenta.png", "-sheet.png")
        atlas[sheet_name] = pack(group, OUT / sheet_name, cols=3 if len(names) <= 6 else 4)
    (OUT / "atlas.json").write_text(json.dumps(atlas, indent=2) + "\n")


if __name__ == "__main__":
    main()
