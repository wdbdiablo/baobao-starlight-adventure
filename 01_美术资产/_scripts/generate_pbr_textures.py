"""
V2 Procedural Pixar-Grade Seamless PBR Texture Generator for Three.js 3D Diorama
Generates seamless tileable 512x512 Albedo + Normal + Roughness maps:
  1. walnut_floor      - Warm rich walnut hardwood planks with subtle grain & plank seams
  2. woven_rug         - Handcrafted cream/oatmeal braided wool rug with warm woven weft
  3. cream_knit_sofa   - Chunky hand-knitted cream cable-knit wool fabric for cozy sofa
  4. velvet_tablecloth - Deep crimson royal velvet with subtle woven nap & gold border motif
  5. warm_wallpaper    - Warm parchment-cream subtle vertical striped & linen-textured wallpaper
  6. plush_felt        - Soft handcrafted warm beige wool felt for cushions & miniatures
  7. attic_wood        - Aged warm cedar/pine timber boards for attic & skylight frames
  8. brass_brushed     - Antique brushed warm brass metal for bank counter trim & lantern frames

All textures are mathematically periodic (toroidal FFT / periodic value noise) so they tile
100% seamlessly in Three.js with RepeatWrapping and zero seam artifacts!
"""

import json
import os
import numpy as np
from PIL import Image


def periodic_noise(size, grid, seed=0):
    """Smooth tileable 2D value noise on a torus [0, 1)."""
    rng = np.random.default_rng(seed)
    coarse = rng.random((grid, grid), dtype=np.float32)

    y = np.linspace(0, grid, size, endpoint=False, dtype=np.float32)
    x = np.linspace(0, grid, size, endpoint=False, dtype=np.float32)
    yi = np.floor(y).astype(np.int32)
    xi = np.floor(x).astype(np.int32)
    yf = y - yi
    xf = x - xi

    # Quintic smoothstep
    uy = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
    ux = xf * xf * xf * (xf * (xf * 6 - 15) + 10)

    y0 = yi % grid
    y1 = (yi + 1) % grid
    x0 = xi % grid
    x1 = (xi + 1) % grid

    c00 = coarse[np.ix_(y0, x0)]
    c10 = coarse[np.ix_(y0, x1)]
    c01 = coarse[np.ix_(y1, x0)]
    c11 = coarse[np.ix_(y1, x1)]

    top = c00 * (1.0 - ux[None, :]) + c10 * ux[None, :]
    bot = c01 * (1.0 - ux[None, :]) + c11 * ux[None, :]
    return top * (1.0 - uy[:, None]) + bot * uy[:, None]


def periodic_fbm(size, base_grid=4, octaves=4, persistence=0.5, seed=0):
    """Multi-octave tileable fractional Brownian motion in [0, 1]."""
    total = np.zeros((size, size), dtype=np.float32)
    amp = 1.0
    norm = 0.0
    g = base_grid
    for o in range(octaves):
        total += periodic_noise(size, min(g, size // 2), seed=seed + o * 137) * amp
        norm += amp
        amp *= persistence
        g *= 2
    return total / norm


def height_to_normal(height, strength=3.0):
    """Convert tileable float height map [0, 1] to OpenGL tangent-space Normal map RGB uint8."""
    # Toroidal Sobel gradients for 100% seamless normals
    h_l = np.roll(height, 1, axis=1)
    h_r = np.roll(height, -1, axis=1)
    h_u = np.roll(height, 1, axis=0)
    h_d = np.roll(height, -1, axis=0)

    dx = (h_r - h_l) * strength
    dy = (h_d - h_u) * strength
    dz = np.ones_like(height, dtype=np.float32)

    inv_len = 1.0 / np.sqrt(dx * dx + dy * dy + dz * dz + 1e-8)
    nx = -dx * inv_len
    ny = dy * inv_len
    nz = dz * inv_len

    rgb = np.stack([(nx * 0.5 + 0.5), (ny * 0.5 + 0.5), (nz * 0.5 + 0.5)], axis=-1)
    return np.clip(rgb * 255.0, 0, 255).astype(np.uint8)


def save_pbr_set(out_dir, key_name, file_prefix, albedo_f, height_f, rough_f, normal_strength=3.0):
    """Save map(albedo), bump(height), normal, roughness PNGs and return manifest entry."""
    os.makedirs(out_dir, exist_ok=True)
    albedo_u8 = np.clip(albedo_f * 255.0, 0, 255).astype(np.uint8)
    bump_u8 = np.clip(height_f * 255.0, 0, 255).astype(np.uint8)
    normal_u8 = height_to_normal(height_f, strength=normal_strength)
    rough_u8 = np.clip(rough_f * 255.0, 0, 255).astype(np.uint8)

    p_map = os.path.join(out_dir, f"{file_prefix}_map.png")
    p_bmp = os.path.join(out_dir, f"{file_prefix}_bump.png")
    p_nrm = os.path.join(out_dir, f"{file_prefix}_normal.png")
    p_rgh = os.path.join(out_dir, f"{file_prefix}_roughness.png")

    Image.fromarray(albedo_u8, mode="RGB").save(p_map, optimize=True)
    Image.fromarray(bump_u8, mode="L").save(p_bmp, optimize=True)
    Image.fromarray(normal_u8, mode="RGB").save(p_nrm, optimize=True)
    Image.fromarray(rough_u8, mode="L").save(p_rgh, optimize=True)

    return {
        "map": f"textures/{file_prefix}_map.png",
        "bump": f"textures/{file_prefix}_bump.png",
        "normal": f"textures/{file_prefix}_normal.png",
        "roughness": f"textures/{file_prefix}_roughness.png",
        "size": [512, 512],
        "seamless": True,
    }


def gen_walnut_floor(size=512):
    """Rich warm walnut wood planks with realistic staggered joints & fine grain."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    n_planks_y = 6
    plank_row = np.floor(yy * n_planks_y).astype(np.int32)
    row_frac = (yy * n_planks_y) - plank_row

    # Staggered vertical plank joints
    stagger = (plank_row % 3) * 0.3333
    x_shift = (xx + stagger) % 1.0
    plank_col = np.floor(x_shift * 2.0).astype(np.int32)
    col_frac = (x_shift * 2.0) - plank_col
    plank_id = plank_row * 7 + plank_col

    # Fine stretched wood grain along X
    n_warp = periodic_fbm(size, base_grid=4, octaves=4, seed=11)
    n_fine = periodic_fbm(size, base_grid=16, octaves=3, seed=23)
    # Stretch grain horizontally
    grain_phase = (yy * 28.0 + n_warp * 3.8 + (plank_id % 5) * 0.7) * np.pi * 2.0
    rings = 0.5 + 0.5 * np.sin(grain_phase)
    rings = rings ** 1.6
    # Subtle micro fiber streaks along X
    streaks = np.repeat(periodic_fbm(size // 4, base_grid=8, octaves=3, seed=37), 4, axis=0)
    streaks = np.repeat(streaks, 4, axis=1)
    grain = 0.55 * rings + 0.30 * n_fine + 0.15 * streaks

    # Per-plank warm tone variation
    rng = np.random.default_rng(101)
    plank_tones = rng.uniform(-0.06, 0.06, size=64)
    tone_map = plank_tones[plank_id % 64]

    # Plank bevel grooves (horizontal & vertical seams)
    groove_h = np.minimum(row_frac, 1.0 - row_frac)
    groove_v = np.minimum(col_frac, 1.0 - col_frac)
    seam_h = np.clip(groove_h / 0.032, 0.0, 1.0)
    seam_v = np.clip(groove_v / 0.014, 0.0, 1.0)
    seam = np.minimum(seam_h, seam_v)

    # Rich warm walnut palette (deep honey-walnut to espresso grooves)
    c_dark = np.array([0.23, 0.13, 0.075], dtype=np.float32)
    c_light = np.array([0.46, 0.28, 0.16], dtype=np.float32)
    albedo = c_dark + (c_light - c_dark) * grain[..., None]
    albedo = np.clip(albedo + tone_map[..., None], 0.05, 0.95)
    # Darken plank seams
    albedo *= (0.35 + 0.65 * seam[..., None])

    height = np.clip(0.25 + 0.45 * seam + 0.22 * grain + 0.08 * n_fine, 0.0, 1.0)
    # Satin varnished wood: rougher in grooves and pores, smoother on polished grain
    rough = np.clip(0.38 + 0.26 * (1.0 - seam) + 0.14 * (1.0 - rings) + 0.08 * n_fine, 0.22, 0.88)
    return albedo, height, rough


def gen_woven_rug(size=512):
    """Cozy cream & warm oatmeal handwoven braided wool rug."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    u = xx * 32.0 * np.pi * 2.0
    v = yy * 32.0 * np.pi * 2.0

    # Basket-weave / chunky wool warp & weft pattern
    warp_phase = np.floor(xx * 32.0).astype(np.int32)
    weft_phase = np.floor(yy * 32.0).astype(np.int32)
    checker = ((warp_phase + weft_phase) % 2).astype(np.float32)

    # Rounded yarn strands
    strand_x = np.abs(np.sin(xx * 32.0 * np.pi))
    strand_y = np.abs(np.sin(yy * 32.0 * np.pi))
    warp_h = (strand_x ** 0.65) * (0.65 + 0.35 * np.sin(yy * 16.0 * np.pi) ** 2)
    weft_h = (strand_y ** 0.65) * (0.65 + 0.35 * np.sin(xx * 16.0 * np.pi) ** 2)

    weave = checker * warp_h + (1.0 - checker) * weft_h
    wool_fuzz = periodic_fbm(size, base_grid=16, octaves=4, seed=55)
    macro_var = periodic_fbm(size, base_grid=4, octaves=3, seed=67)

    # Subtle geometric diamond warm terracotta/oatmeal thread accent
    diamond = np.abs(((xx * 4.0) % 1.0) - 0.5) + np.abs(((yy * 4.0) % 1.0) - 0.5)
    stripe = np.exp(-((diamond - 0.38) / 0.035) ** 2) * 0.45

    c_cream = np.array([0.85, 0.78, 0.67], dtype=np.float32)
    c_oat = np.array([0.67, 0.57, 0.45], dtype=np.float32)
    c_accent = np.array([0.72, 0.48, 0.34], dtype=np.float32)

    base = c_oat + (c_cream - c_oat) * np.clip(weave * 0.75 + macro_var * 0.25, 0.0, 1.0)[..., None]
    albedo = base * (1.0 - stripe[..., None]) + c_accent * stripe[..., None]
    albedo *= (0.86 + 0.22 * wool_fuzz[..., None])
    albedo = np.clip(albedo, 0.0, 1.0)

    height = np.clip(weave * 0.72 + wool_fuzz * 0.28, 0.0, 1.0)
    rough = np.clip(0.84 + 0.14 * (1.0 - weave) + 0.06 * wool_fuzz, 0.75, 0.98)
    return albedo, height, rough


def gen_cream_knit_sofa(size=512):
    """Chunky hand-knitted cream wool yarn loops for cozy miniature sofa."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    cols = 16.0
    rows = 16.0
    cx = (xx * cols) % 1.0
    cy = (yy * rows) % 1.0

    # Classic V-shaped knit stitch loops!
    dx = np.abs(cx - 0.5) * 2.0  # 0 at center, 1 at edge
    # V-loop tilt: y shifts with dx
    loop_y = (cy + dx * 0.45) % 1.0
    # Yarn thickness profile across each V-arm (clamped strictly >= 0)
    arm_profile = np.maximum(0.0, np.sin(np.clip(dx * np.pi, 0.0, np.pi))) ** 0.70
    row_profile = np.maximum(0.0, np.sin(np.clip(loop_y * np.pi, 0.0, np.pi))) ** 0.60
    stitch = np.clip(arm_profile * row_profile, 0.0, 1.0)

    # Twist striations inside yarn
    twist = 0.5 + 0.5 * np.sin((cx * 18.0 + cy * 12.0) * np.pi * 2.0)
    fuzz = periodic_fbm(size, base_grid=16, octaves=4, seed=81)
    soft_cloud = periodic_fbm(size, base_grid=4, octaves=3, seed=92)

    c_deep = np.array([0.74, 0.65, 0.54], dtype=np.float32)
    c_cream = np.array([0.94, 0.89, 0.80], dtype=np.float32)

    t = np.clip(stitch * 0.78 + twist * 0.10 + soft_cloud * 0.12, 0.0, 1.0)
    albedo = c_deep + (c_cream - c_deep) * t[..., None]
    albedo *= (0.92 + 0.12 * fuzz[..., None])
    albedo = np.clip(albedo, 0.0, 1.0)

    height = np.clip(stitch * 0.70 + twist * 0.12 + fuzz * 0.18, 0.0, 1.0)
    rough = np.clip(0.86 + 0.12 * (1.0 - stitch), 0.78, 0.99)
    return albedo, height, rough


def gen_velvet_tablecloth(size=512):
    """Deep royal crimson velvet with subtle woven nap sheen for Money Tiger Bank."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    nap_macro = periodic_fbm(size, base_grid=4, octaves=4, seed=111)
    nap_micro = periodic_fbm(size, base_grid=32, octaves=3, seed=123)
    # Fine woven backing lines
    weave = 0.5 + 0.25 * np.sin(xx * 96.0 * np.pi * 2.0) + 0.25 * np.sin(yy * 96.0 * np.pi * 2.0)

    # Subtle damask golden-red medallion watermark
    dx = np.sin(xx * 4.0 * np.pi) ** 2
    dy = np.sin(yy * 4.0 * np.pi) ** 2
    damask = np.clip((dx * dy) ** 1.5, 0.0, 1.0)

    c_shadow = np.array([0.32, 0.045, 0.06], dtype=np.float32)
    c_mid = np.array([0.58, 0.09, 0.11], dtype=np.float32)
    c_sheen = np.array([0.74, 0.16, 0.16], dtype=np.float32)

    albedo = c_shadow + (c_mid - c_shadow) * np.clip(nap_macro * 0.75 + nap_micro * 0.25, 0, 1)[..., None]
    albedo = albedo + (c_sheen - c_mid) * (damask * 0.35)[..., None]
    albedo = np.clip(albedo, 0.0, 1.0)

    height = np.clip(0.45 * nap_micro + 0.30 * nap_macro + 0.15 * weave + 0.10 * damask, 0.0, 1.0)
    # Velvet has directional soft roughness around 0.65-0.88
    rough = np.clip(0.72 + 0.16 * (1.0 - nap_macro) - 0.12 * damask, 0.52, 0.94)
    return albedo, height, rough


def gen_warm_wallpaper(size=512):
    """Warm cream-parchment storybook wallpaper with subtle vertical linen stripes & tiny star dust."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    # Subtle vertical stripes (12 stripes per tile)
    stripe = 0.5 + 0.5 * np.cos(xx * 12.0 * np.pi * 2.0)
    stripe = stripe ** 2.2
    # Linen cross-hatch fabric paper texture
    linen_x = 0.5 + 0.5 * np.sin(xx * 128.0 * np.pi * 2.0)
    linen_y = 0.5 + 0.5 * np.sin(yy * 128.0 * np.pi * 2.0)
    linen = 0.5 * (linen_x + linen_y)
    paper = periodic_fbm(size, base_grid=8, octaves=4, seed=141)

    c_base = np.array([0.88, 0.81, 0.70], dtype=np.float32)
    c_stripe = np.array([0.82, 0.74, 0.61], dtype=np.float32)

    albedo = c_base * (1.0 - 0.55 * stripe[..., None]) + c_stripe * (0.55 * stripe[..., None])
    albedo *= (0.94 + 0.09 * paper[..., None] + 0.03 * linen[..., None])
    albedo = np.clip(albedo, 0.0, 1.0)

    height = np.clip(0.45 * paper + 0.35 * linen + 0.20 * stripe, 0.0, 1.0)
    rough = np.clip(0.80 + 0.12 * (1.0 - stripe) + 0.06 * paper, 0.70, 0.96)
    return albedo, height, rough


def gen_plush_felt(size=512):
    """Soft handcrafted miniature wool felt for cushions, toys & storybook props."""
    f1 = periodic_fbm(size, base_grid=8, octaves=4, seed=171)
    f2 = periodic_fbm(size, base_grid=32, octaves=3, seed=185)
    f3 = periodic_noise(size, 64, seed=199)

    c_lo = np.array([0.82, 0.74, 0.64], dtype=np.float32)
    c_hi = np.array([0.93, 0.87, 0.79], dtype=np.float32)
    t = np.clip(0.55 * f1 + 0.30 * f2 + 0.15 * f3, 0.0, 1.0)
    albedo = c_lo + (c_hi - c_lo) * t[..., None]
    height = t
    rough = np.clip(0.88 + 0.10 * (1.0 - f2), 0.82, 0.99)
    return albedo, height, rough


def gen_attic_wood(size=512):
    """Warm honey-cedar timber paneling for attic ceiling rafters & window frames."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    n_boards = 4
    b_idx = np.floor(yy * n_boards).astype(np.int32)
    b_frac = (yy * n_boards) - b_idx
    seam = np.clip(np.minimum(b_frac, 1.0 - b_frac) / 0.035, 0.0, 1.0)

    warp = periodic_fbm(size, base_grid=4, octaves=4, seed=211)
    grain = 0.5 + 0.5 * np.sin((yy * 20.0 + warp * 3.0 + b_idx * 0.9) * np.pi * 2.0)
    fine = periodic_fbm(size, base_grid=16, octaves=3, seed=223)

    c_dark = np.array([0.36, 0.22, 0.12], dtype=np.float32)
    c_warm = np.array([0.60, 0.40, 0.23], dtype=np.float32)
    albedo = c_dark + (c_warm - c_dark) * (0.65 * grain + 0.35 * fine)[..., None]
    albedo *= (0.45 + 0.55 * seam[..., None])
    albedo = np.clip(albedo, 0.0, 1.0)

    height = np.clip(0.55 * seam + 0.30 * grain + 0.15 * fine, 0.0, 1.0)
    rough = np.clip(0.55 + 0.25 * (1.0 - seam) + 0.12 * (1.0 - grain), 0.40, 0.92)
    return albedo, height, rough


def gen_brass_brushed(size=512):
    """Antique brushed warm brass metal for bank trim, copper mirrors & lantern cages."""
    # Directional brushed streaks along X
    streak_1d = periodic_fbm(size, base_grid=32, octaves=3, seed=241)
    # Blur horizontally by averaging shifted rolls to create fine brushed anisotropy
    brushed = sum(np.roll(streak_1d, k, axis=1) for k in range(-6, 7)) / 13.0
    patina = periodic_fbm(size, base_grid=6, octaves=4, seed=257)

    c_patina = np.array([0.56, 0.40, 0.16], dtype=np.float32)
    c_gold = np.array([0.86, 0.69, 0.32], dtype=np.float32)
    t = np.clip(0.55 * patina + 0.45 * brushed, 0.0, 1.0)
    albedo = c_patina + (c_gold - c_patina) * t[..., None]

    height = np.clip(0.65 * brushed + 0.35 * patina, 0.0, 1.0)
    rough = np.clip(0.24 + 0.24 * (1.0 - patina) + 0.10 * brushed, 0.16, 0.58)
    return albedo, height, rough


def main():
    out_dir = r"d:\我的坚果云\抱枕一家\抱抱一家·星夜剧场与3D冒险\01_美术资产\textures"
    generators = [
        ("walnut_wood", "tex_walnut_wood", gen_walnut_floor, 3.2),
        ("woven_rug", "tex_woven_rug", gen_woven_rug, 4.2),
        ("knit_sofa", "tex_knit_sofa", gen_cream_knit_sofa, 4.6),
        ("red_velvet", "tex_red_velvet", gen_velvet_tablecloth, 2.2),
        ("warm_wallpaper", "tex_warm_wallpaper", gen_warm_wallpaper, 1.8),
        ("attic_timber", "tex_attic_timber", gen_attic_wood, 3.0),
        ("plush_felt", "tex_plush_felt", gen_plush_felt, 2.6),
        ("brass_brushed", "tex_brass_brushed", gen_brass_brushed, 1.6),
    ]

    manifest = {}
    for key_name, prefix, fn, n_str in generators:
        albedo, height, rough = fn(512)
        paths = save_pbr_set(out_dir, key_name, prefix, albedo, height, rough, normal_strength=n_str)
        manifest[key_name] = paths
        print(f"Generated PBR set: {key_name} ({prefix})")

    with open(os.path.join(out_dir, "pbr_index.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print("All 8 seamless PBR texture sets generated in textures/!")


if __name__ == "__main__":
    main()
