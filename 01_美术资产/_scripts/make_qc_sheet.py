"""
V2 Compact QC Contact Sheet Generator (Max 1200px wide)
Prevents context overflow when inspecting generated sprites, backgrounds, or PBR textures!
Supports:
  - raw:    4-in-1 / 6-in-1 grid of raw renders with resolution labels
  - matte:  Each RGBA sprite composited side-by-side on Checkerboard + Deep Night Blue (#0E192E)
            + Warm Lamp Cream (#F6E7CC) with red horizontal baseline guide line (y = 94%)!
  - pbr:    Albedo + Normal + Roughness 3-column preview strip for PBR textures
"""

import argparse
import os
from PIL import Image, ImageDraw


def make_checker(w, h, sq=16):
    im = Image.new("RGB", (w, h), (210, 210, 215))
    draw = ImageDraw.Draw(im)
    for y in range(0, h, sq):
        for x in range(0, w, sq):
            if ((x // sq) + (y // sq)) % 2 == 1:
                draw.rectangle([x, y, x + sq - 1, y + sq - 1], fill=(165, 165, 172))
    return im


def build_raw_grid(items, out_path, cols=2, total_w=1200, aspect_h=340):
    rows = (len(items) + cols - 1) // cols
    cell_w = total_w // cols
    cell_h = aspect_h
    canvas = Image.new("RGB", (cols * cell_w, rows * cell_h), (24, 28, 36))
    draw = ImageDraw.Draw(canvas)

    for idx, (label, path) in enumerate(items):
        r, c = divmod(idx, cols)
        x0, y0 = c * cell_w, r * cell_h
        if os.path.exists(path):
            im = Image.open(path).convert("RGB")
            orig = im.size
            im.thumbnail((cell_w - 16, cell_h - 36), Image.Resampling.LANCZOS)
            ox = x0 + (cell_w - im.width) // 2
            oy = y0 + 28 + (cell_h - 36 - im.height) // 2
            canvas.paste(im, (ox, oy))
            txt = f"{label} ({orig[0]}x{orig[1]})"
        else:
            txt = f"{label} [MISSING]"
        draw.rectangle([x0, y0, x0 + cell_w, y0 + 24], fill=(14, 18, 26))
        draw.text((x0 + 8, y0 + 5), txt, fill=(255, 224, 150))

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    canvas.save(out_path, quality=90)
    print(f"Saved raw QC sheet: {out_path} {canvas.size}")


def build_matte_qc_sheet(items, out_path, baseline_ratio=0.94, total_w=1200):
    """
    Each row shows one RGBA sprite on 3 backdrops:
    [Checkerboard] | [Deep Starry Night #0D182E] | [Warm Lamp Cream #F7E8CC]
    with a subtle red dotted foot-baseline reference line!
    """
    cell_w = total_w // 3
    cell_h = 300
    header_h = 26
    row_h = cell_h + header_h
    canvas = Image.new("RGB", (cell_w * 3, row_h * len(items)), (18, 22, 30))
    draw = ImageDraw.Draw(canvas)

    checker_bg = make_checker(cell_w, cell_h, sq=14)
    night_bg = Image.new("RGB", (cell_w, cell_h), (13, 24, 46))
    cream_bg = Image.new("RGB", (cell_w, cell_h), (247, 232, 204))
    bgs = [checker_bg, night_bg, cream_bg]

    for idx, (label, path) in enumerate(items):
        y0 = idx * row_h
        draw.rectangle([0, y0, cell_w * 3, y0 + header_h], fill=(12, 16, 24))
        if os.path.exists(path):
            sp = Image.open(path).convert("RGBA")
            orig = sp.size
            # Scale proportionally to fit cell_h - 12
            sc = min((cell_w - 16) / sp.width, (cell_h - 12) / sp.height)
            nw, nh = max(1, int(round(sp.width * sc))), max(1, int(round(sp.height * sc)))
            sp_r = sp.resize((nw, nh), Image.Resampling.LANCZOS)
            draw.text((10, y0 + 6), f"{label} ({orig[0]}x{orig[1]} RGBA)  [Checker | Night #0D182E | Warm Cream]", fill=(255, 224, 150))
            for col_i, bg_tile in enumerate(bgs):
                x0 = col_i * cell_w
                tile = bg_tile.copy()
                ox = (cell_w - nw) // 2
                oy = (cell_h - nh) // 2
                tile.paste(sp_r, (ox, oy), sp_r)
                canvas.paste(tile, (x0, y0 + header_h))
                # Draw baseline line
                by = y0 + header_h + oy + int(round(nh * baseline_ratio))
                for dx in range(x0 + 6, x0 + cell_w - 6, 10):
                    draw.line([(dx, by), (dx + 5, by)], fill=(255, 90, 90), width=1)
        else:
            draw.text((10, y0 + 6), f"{label} [MISSING]", fill=(255, 100, 100))

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    canvas.save(out_path, quality=92)
    print(f"Saved matte QC sheet: {out_path} {canvas.size}")


def build_pbr_qc_sheet(pbr_dir, names, out_path, total_w=1200):
    """Show Albedo | Normal | Roughness | 2x2 Tiled Albedo check for each PBR material."""
    cols = 4
    cell_w = total_w // cols
    cell_h = 220
    header_h = 24
    row_h = cell_h + header_h
    canvas = Image.new("RGB", (cell_w * cols, row_h * len(names)), (20, 22, 28))
    draw = ImageDraw.Draw(canvas)

    for idx, name in enumerate(names):
        y0 = idx * row_h
        draw.rectangle([0, y0, cell_w * cols, y0 + header_h], fill=(14, 16, 22))
        draw.text((10, y0 + 5), f"{name}  |  Albedo  /  Normal  /  Roughness  /  2x2 Seamless Tile Check", fill=(245, 210, 130))

        p_alb = os.path.join(pbr_dir, f"{name}_albedo.png")
        p_nrm = os.path.join(pbr_dir, f"{name}_normal.png")
        p_rgh = os.path.join(pbr_dir, f"{name}_roughness.png")

        tiles = []
        if os.path.exists(p_alb):
            alb = Image.open(p_alb).convert("RGB")
            tiles.append(alb)
            tiles.append(Image.open(p_nrm).convert("RGB") if os.path.exists(p_nrm) else Image.new("RGB", (256, 256)))
            tiles.append(Image.open(p_rgh).convert("RGB") if os.path.exists(p_rgh) else Image.new("RGB", (256, 256)))
            # Build 2x2 tiled preview to prove zero seams!
            half = alb.resize((cell_w // 2, cell_h // 2), Image.Resampling.LANCZOS)
            tiled = Image.new("RGB", (cell_w, cell_h))
            for ty in range(2):
                for tx in range(2):
                    tiled.paste(half, (tx * (cell_w // 2), ty * (cell_h // 2)))
            tiles.append(tiled)

        for ci, im in enumerate(tiles):
            x0 = ci * cell_w
            im_r = im.resize((cell_w - 8, cell_h - 8), Image.Resampling.LANCZOS)
            canvas.paste(im_r, (x0 + 4, y0 + header_h + 4))

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    canvas.save(out_path, quality=92)
    print(f"Saved PBR QC sheet: {out_path} {canvas.size}")


if __name__ == "__main__":
    print("QC sheet utilities ready.")
