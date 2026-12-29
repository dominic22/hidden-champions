#!/usr/bin/env python3.9
"""Cut complete character and prop sprites out of the locked visual sheets."""

from __future__ import annotations

import json
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
VISUALS = ROOT / "visuals"
OUT = ROOT / "sprites" / "characters"

# Seeds sit on each figure. Extraction keeps the whole silhouette, not a tight crop.
HERO_SEEDS = {
    "idle": (190, 430),
    "front": (500, 220),
    "side": (675, 210),
    "back": (840, 220),
    "inspect": (150, 1040),
    "run": (390, 1050),
    "think": (610, 1040),
    "sit": (830, 1040),
}

CAST_SEEDS = {
    "aoi": (120, 480),
    "tokita": (380, 420),
    "hoshi": (650, 400),
    "yumi": (910, 430),
    "judge": (1125, 680),
    "shopkeeper": (1360, 420),
}

# Detail panels on the hero sheet. Props are keyed out of the panel paper.
PROP_PANELS = {
    "magnifying-glass": (414, 626, 580, 818),
    "notebook": (596, 626, 762, 818),
}

# Soft floor shadows connect neighbouring shoes. Assignment ignores them,
# then the shadows are given back to the nearest figure.
CAST_FLOOR_Y = 748
HERO_FLOOR_Y = 1120


def paper_color(im: Image.Image) -> tuple[int, int, int]:
    rgb = im.convert("RGB")
    w, h = rgb.size
    samples = [
        rgb.getpixel((2, 2)),
        rgb.getpixel((w - 3, 2)),
        rgb.getpixel((2, h - 3)),
        rgb.getpixel((w - 3, h - 3)),
        rgb.getpixel((w // 2, 2)),
    ]
    return tuple(sum(c[i] for c in samples) // len(samples) for i in range(3))


def dist(a: tuple[int, int, int], b: tuple[int, int, int]) -> int:
    return abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2])


def foreground_mask(im: Image.Image, paper: tuple[int, int, int], tol: int = 28) -> list[list[bool]]:
    """Paper flood that cannot cross closed ink outlines, so cream clothes stay."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    barrier = Image.new("L", (w, h), 0)
    bp = barrier.load()
    for y in range(h):
        for x in range(w):
            if dist(px[x, y], paper) > tol:
                bp[x, y] = 255
    barrier = barrier.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    bp = barrier.load()

    bg = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    def seed(x: int, y: int) -> None:
        if not bg[y][x] and bp[x, y] == 0:
            bg[y][x] = True
            q.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)
    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not bg[ny][nx] and bp[nx, ny] == 0:
                bg[ny][nx] = True
                q.append((nx, ny))
    return [[not bg[y][x] for x in range(w)] for y in range(h)]


def nearest_foreground(fg: list[list[bool]], x: int, y: int) -> tuple[int, int]:
    h, w = len(fg), len(fg[0])
    if 0 <= x < w and 0 <= y < h and fg[y][x]:
        return x, y
    for radius in range(1, 40):
        for ny in range(y - radius, y + radius + 1):
            for nx in range(x - radius, x + radius + 1):
                if 0 <= nx < w and 0 <= ny < h and fg[ny][nx]:
                    return nx, ny
    raise RuntimeError(f"no foreground near seed {(x, y)}")


def is_floor_shadow(rgb: tuple[int, int, int], paper: tuple[int, int, int], y: int, floor_y: int) -> bool:
    lum = sum(rgb) / 3
    sat = max(rgb) - min(rgb)
    return y >= floor_y and lum >= 168 and sat <= 58 and dist(rgb, paper) <= 165


def erode_mask(mask: list[list[bool]], radius: int) -> list[list[bool]]:
    """Shrink a mask so figures that only touch at a sleeve or tray come apart."""
    h, w = len(mask), len(mask[0])
    cur = mask
    for _ in range(radius):
        nxt = [[False] * w for _ in range(h)]
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if cur[y][x] and cur[y - 1][x] and cur[y + 1][x] and cur[y][x - 1] and cur[y][x + 1]:
                    nxt[y][x] = True
        cur = nxt
    return cur


def assign_owners(
    im: Image.Image,
    fg: list[list[bool]],
    seeds: dict[str, tuple[int, int]],
    paper: tuple[int, int, int],
    floor_y: int,
) -> list[list[str | None]]:
    """Assign figures on solid pixels, then give floor shadows to the nearest figure."""
    rgb = im.convert("RGB")
    px = rgb.load()
    h, w = len(fg), len(fg[0])
    core = [
        [fg[y][x] and not is_floor_shadow(px[x, y], paper, y, floor_y) for x in range(w)]
        for y in range(h)
    ]
    # Cast sleeves and the bread tray touch. Erode until each seed owns its own body,
    # then grow the labels back so thin parts such as whiskers return to that body.
    eroded = erode_mask(core, 5)
    owner: list[list[str | None]] = [[None] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()
    for name, (sx, sy) in seeds.items():
        x, y = nearest_foreground(eroded, sx, sy)
        if owner[y][x] is None:
            owner[y][x] = name
            q.append((x, y))
    while q:
        x, y = q.popleft()
        name = owner[y][x]
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and eroded[ny][nx] and owner[ny][nx] is None:
                owner[ny][nx] = name
                q.append((nx, ny))

    frontier = deque((x, y) for y in range(h) for x in range(w) if owner[y][x] is not None)
    while frontier:
        x, y = frontier.popleft()
        name = owner[y][x]
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and core[ny][nx] and owner[ny][nx] is None:
                owner[ny][nx] = name
                frontier.append((nx, ny))

    # Grow ownership into the soft contact shadows without crossing to a neighbour.
    frontier = deque((x, y) for y in range(h) for x in range(w) if owner[y][x] is not None)
    while frontier:
        x, y = frontier.popleft()
        name = owner[y][x]
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if (
                0 <= nx < w
                and 0 <= ny < h
                and fg[ny][nx]
                and owner[ny][nx] is None
                and is_floor_shadow(px[nx, ny], paper, ny, floor_y)
            ):
                owner[ny][nx] = name
                frontier.append((nx, ny))
    return owner


def attach_leftovers(fg: list[list[bool]], owner: list[list[str | None]], reach: int = 28) -> None:
    """Keep detached bits such as footprints with the nearest figure."""
    h, w = len(fg), len(fg[0])
    seen = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if seen[y][x] or not fg[y][x] or owner[y][x] is not None:
                continue
            stack = [(x, y)]
            seen[y][x] = True
            comp: list[tuple[int, int]] = []
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and fg[ny][nx] and owner[ny][nx] is None:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if len(comp) > 900:
                continue
            best_name = None
            best_d = reach + 1
            for cx, cy in comp:
                for ny in range(max(0, cy - reach), min(h, cy + reach + 1)):
                    for nx in range(max(0, cx - reach), min(w, cx + reach + 1)):
                        name = owner[ny][nx]
                        if name is None:
                            continue
                        d = abs(nx - cx) + abs(ny - cy)
                        if d < best_d:
                            best_d = d
                            best_name = name
            if best_name is not None:
                for cx, cy in comp:
                    owner[cy][cx] = best_name


def reclaim_tray_tip(im: Image.Image, owner: list[list[str | None]]) -> None:
    """Hoshi's sleeve touches Yumi's tray. Dark tray pixels stay with the tray."""
    rgb = im.convert("RGB")
    px = rgb.load()
    h, w = rgb.size[1], rgb.size[0]
    changed = True
    while changed:
        changed = False
        for y in range(400, 430):
            for x in range(768, 792):
                if owner[y][x] != "hoshi" or lum(px[x, y]) > 68:
                    continue
                if any(
                    0 <= nx < w and 0 <= ny < h and owner[ny][nx] == "yumi"
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
                ):
                    owner[y][x] = "yumi"
                    changed = True


def sprite_from_owner(
    im: Image.Image,
    owner: list[list[str | None]],
    name: str,
    paper: tuple[int, int, int],
    pad: int = 10,
) -> Image.Image:
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    xs = [x for y in range(h) for x in range(w) if owner[y][x] == name]
    ys = [y for y in range(h) for x in range(w) if owner[y][x] == name]
    if not xs:
        raise RuntimeError(f"empty sprite {name}")
    l = max(0, min(xs) - pad)
    t = max(0, min(ys) - pad)
    r = min(w, max(xs) + 1 + pad)
    b = min(h, max(ys) + 1 + pad)
    out = Image.new("RGBA", (r - l, b - t), (0, 0, 0, 0))
    op = out.load()
    for y in range(t, b):
        for x in range(l, r):
            if owner[y][x] != name:
                continue
            cr, cg, cb = px[x, y]
            # Soften only the paper fringe; keep the painted edge opaque.
            edge = any(
                not (0 <= nx < w and 0 <= ny < h and owner[ny][nx] == name)
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
            )
            alpha = 255
            if edge:
                d = dist((cr, cg, cb), paper)
                if d < 36:
                    alpha = max(40, min(255, int(255 * d / 36)))
            op[x - l, y - t] = (cr, cg, cb, alpha)
    return out


def sat(rgb: tuple[int, int, int]) -> int:
    return max(rgb) - min(rgb)


def lum(rgb: tuple[int, int, int]) -> float:
    return sum(rgb) / 3


def key_notebook(im: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    """Keep the notebook silhouette and drop the panel fill and painted shadow."""
    crop = im.convert("RGB").crop(box)
    w, h = crop.size
    px = crop.load()
    samples = [px[8, 8], px[w - 9, 8], px[8, h - 9], px[w - 9, h - 9], px[w // 2, 8]]
    panel = tuple(sum(c[i] for c in samples) // len(samples) for i in range(3))

    # Cover and dark rings first. The soft drop shadow stays outside this mask.
    core = Image.new("L", (w, h), 0)
    cp = core.load()
    for y in range(h):
        for x in range(w):
            rgb = px[x, y]
            if (sat(rgb) >= 68 and lum(rgb) < 205) or (lum(rgb) <= 88 and sat(rgb) <= 60):
                cp[x, y] = 255
    closed = core.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    cpix = closed.load()

    outside = [[False] * w for _ in range(h)]
    qq: deque[tuple[int, int]] = deque()

    def seed(x: int, y: int) -> None:
        if not outside[y][x] and cpix[x, y] == 0:
            outside[y][x] = True
            qq.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)
    while qq:
        x, y = qq.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not outside[ny][nx] and cpix[nx, ny] == 0:
                outside[ny][nx] = True
                qq.append((nx, ny))

    inside = [[not outside[y][x] for x in range(w)] for y in range(h)]

    # Restore the painted ring and page edges without pulling the gray shadow back in.
    for _ in range(2):
        add: list[tuple[int, int]] = []
        for y in range(h):
            for x in range(w):
                if inside[y][x]:
                    continue
                if not any(
                    0 <= nx < w and 0 <= ny < h and inside[ny][nx]
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
                ):
                    continue
                rgb = px[x, y]
                d = dist(rgb, panel)
                shadow = sat(rgb) <= 46 and 100 <= lum(rgb) <= 175 and d <= 78
                if d >= 36 and not shadow:
                    add.append((x, y))
        for x, y in add:
            inside[y][x] = True

    # Panel fill is lighter and flatter than the cover, pages, and rings.
    for _ in range(4):
        remove: list[tuple[int, int]] = []
        for y in range(h):
            for x in range(w):
                if not inside[y][x]:
                    continue
                edge = any(
                    not (0 <= nx < w and 0 <= ny < h and inside[ny][nx])
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
                )
                if not edge:
                    continue
                rgb = px[x, y]
                if lum(rgb) >= 188 and sat(rgb) <= 58:
                    remove.append((x, y))
        if not remove:
            break
        for x, y in remove:
            inside[y][x] = False

    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()
    for y in range(h):
        for x in range(w):
            if inside[y][x]:
                cr, cg, cb = px[x, y]
                op[x, y] = (cr, cg, cb, 255)
    return trim(keep_prop(out), pad=10)


def key_panel(im: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    """Remove the detail-panel paper and keep the prop, including enclosed glass."""
    sheet_paper = paper_color(im)
    crop = im.convert("RGB").crop(box)
    w, h = crop.size
    px = crop.load()
    samples = [px[8, 8], px[w - 9, 8], px[8, h - 9], px[w - 9, h - 9], px[w // 2, 8]]
    panel = tuple(sum(c[i] for c in samples) // len(samples) for i in range(3))

    def is_panel(rgb: tuple[int, int, int]) -> bool:
        # Panel fill is a warmer tan than the sheet, and lighter than the props.
        return dist(rgb, panel) <= 46 and dist(rgb, sheet_paper) >= 48

    bg = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    def maybe(x: int, y: int) -> None:
        if bg[y][x]:
            return
        rgb = px[x, y]
        if is_panel(rgb) or dist(rgb, sheet_paper) <= 28:
            bg[y][x] = True
            q.append((x, y))

    for x in range(w):
        maybe(x, 0)
        maybe(x, h - 1)
    for y in range(h):
        maybe(0, y)
        maybe(w - 1, y)
    while q:
        x, y = q.popleft()
        rgb = px[x, y]
        if not (is_panel(rgb) or dist(rgb, sheet_paper) <= 32):
            bg[y][x] = False
            continue
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not bg[ny][nx]:
                bg[ny][nx] = True
                q.append((nx, ny))

    # Restore enclosed interiors, such as the lens, that the panel flood cannot reach.
    seen = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg[y][x] and not seen[y][x]:
                seen[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if bg[y][x] and not seen[y][x]:
                seen[y][x] = True
                q.append((x, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and bg[ny][nx] and not seen[ny][nx]:
                seen[ny][nx] = True
                q.append((nx, ny))

    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()
    for y in range(h):
        for x in range(w):
            if bg[y][x] and seen[y][x]:
                continue
            cr, cg, cb = px[x, y]
            op[x, y] = (cr, cg, cb, 255)

    # Drop leftover panel crumbs that are not part of the prop.
    cleaned = keep_prop(out)
    cpix = cleaned.load()
    cw, ch = cleaned.size
    for _ in range(6):
        remove: list[tuple[int, int]] = []
        for y in range(ch):
            for x in range(cw):
                if cpix[x, y][3] < 20:
                    continue
                edge = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if not (0 <= nx < cw and 0 <= ny < ch) or cpix[nx, ny][3] < 20:
                        edge = True
                        break
                if not edge:
                    continue
                rgb = cpix[x, y][:3]
                pale_cut = lum(rgb) >= 188 and sat(rgb) <= 58
                if lum(rgb) < 150 and not pale_cut:
                    continue
                if pale_cut or dist(rgb, panel) <= 55 or dist(rgb, sheet_paper) <= 46:
                    remove.append((x, y))
        if not remove:
            break
        for x, y in remove:
            cpix[x, y] = (0, 0, 0, 0)
    return trim(keep_prop(cleaned), pad=10)


def keep_prop(im: Image.Image) -> Image.Image:
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    seen = [[False] * w for _ in range(h)]
    best: list[tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            if seen[y][x] or px[x, y][3] < 20:
                continue
            stack = [(x, y)]
            seen[y][x] = True
            comp: list[tuple[int, int]] = []
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] >= 20:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if len(comp) > len(best):
                best = comp
    keep = set(best)
    for y in range(h):
        for x in range(w):
            if (x, y) not in keep:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def drop_paper_crumbs(im: Image.Image, paper: tuple[int, int, int]) -> Image.Image:
    """Remove detached paper flecks while keeping footprints and painted dust."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    seen = [[False] * w for _ in range(h)]
    comps: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if seen[y][x] or px[x, y][3] < 20:
                continue
            stack = [(x, y)]
            seen[y][x] = True
            comp: list[tuple[int, int]] = []
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] >= 20:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            comps.append(comp)
    if not comps:
        return rgba
    comps.sort(key=len, reverse=True)
    keep = set(comps[0])
    for comp in comps[1:]:
        if len(comp) < 8:
            continue
        colors = [px[x, y][:3] for x, y in comp if px[x, y][3] >= 40]
        if colors:
            mid = len(colors) // 2
            median = tuple(sorted(c[i] for c in colors)[mid] for i in range(3))
            if dist(median, paper) <= 55 and sat(median) <= 50 and len(comp) <= 240:
                continue
        keep.update(comp)
    for y in range(h):
        for x in range(w):
            if (x, y) not in keep:
                px[x, y] = (0, 0, 0, 0)
    return trim(rgba, pad=8)


def trim(im: Image.Image, pad: int = 8) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    l, t, r, b = bbox
    cropped = im.crop((l, t, r, b))
    canvas = Image.new("RGBA", (cropped.width + pad * 2, cropped.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(cropped, (pad, pad), cropped)
    return canvas


def pack(
    sprites: dict[str, Image.Image],
    cols: int,
    path: Path,
    baseline: bool,
) -> dict:
    pad = 16
    cw = max(sprite.width for sprite in sprites.values()) + pad * 2
    ch = max(sprite.height for sprite in sprites.values()) + pad * 2
    rows = (len(sprites) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cw, rows * ch), (0, 0, 0, 0))
    frames = {}
    for i, (name, sprite) in enumerate(sprites.items()):
        col, row = i % cols, i // cols
        x = col * cw + (cw - sprite.width) // 2
        if baseline:
            y = row * ch + (ch - sprite.height) - pad
        else:
            y = row * ch + (ch - sprite.height) // 2
        sheet.paste(sprite, (x, y), sprite)
        frames[name] = {"x": col * cw, "y": row * ch, "w": cw, "h": ch}
    sheet.save(path)
    return {"image": path.name, "cell": {"w": cw, "h": ch}, "frames": frames}


def extract_sheet(path: Path, seeds: dict[str, tuple[int, int]], floor_y: int) -> dict[str, Image.Image]:
    im = Image.open(path)
    paper = paper_color(im)
    fg = foreground_mask(im, paper)
    owner = assign_owners(im, fg, seeds, paper, floor_y)
    attach_leftovers(fg, owner)
    if "yumi" in seeds and "hoshi" in seeds:
        reclaim_tray_tip(im, owner)
    sprites = {}
    for name in seeds:
        sprite = sprite_from_owner(im, owner, name, paper)
        sprites[name] = drop_paper_crumbs(trim(sprite, pad=8), paper)
    return sprites


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    hero = Image.open(VISUALS / "02-hero.png")

    shiro = extract_sheet(VISUALS / "02-hero.png", HERO_SEEDS, HERO_FLOOR_Y)
    for name, sprite in shiro.items():
        sprite.save(OUT / f"shiro-{name}.png")

    people = extract_sheet(VISUALS / "04-cast.png", CAST_SEEDS, CAST_FLOOR_Y)
    for name, sprite in people.items():
        sprite.save(OUT / f"{name}.png")

    props = {}
    for name, box in PROP_PANELS.items():
        sprite = key_notebook(hero, box) if name == "notebook" else key_panel(hero, box)
        sprite.save(OUT / f"prop-{name}.png")
        props[name] = sprite

    atlas = {
        "shiro": pack(shiro, 4, OUT / "shiro-sheet.png", baseline=True),
        "cast": pack(people, 3, OUT / "cast-sheet.png", baseline=True),
        "props": pack(props, 2, OUT / "prop-sheet.png", baseline=False),
    }
    (OUT / "atlas.json").write_text(json.dumps(atlas, indent=2) + "\n")
    print(f"wrote {len(shiro)} shiro poses, {len(people)} cast sprites, {len(props)} props")
    for group in (shiro, people, props):
        for name, sprite in group.items():
            print(f"  {name:18} {sprite.width}x{sprite.height}")


if __name__ == "__main__":
    main()
