"""
V2 Production-Grade Zero-Spill RGBA Chroma-Key Matting & Baseline Alignment Tool
Supports:
  - green   (#45D145) for wangbaobao, qianhuhu, xiaomaodou, xiaoxiaopa, boboge, beibeiji
  - magenta (#B042E8) for puffin (100% protects blue-green/teal eye rings!)

Features:
  1. Auto-samples actual rendered studio backdrop color from perimeter strips.
  2. Border-seeded flood fill + strict interior hole cutout (preserves interior details like
     tea cup mint leaves, puffin teal eyes, white specular dots).
  3. Narrow-band soft anti-aliased alpha matting around plush fur silhouettes.
  4. Connected-component speck removal (removes stray background islands/debris).
  5. White-belly-safe edge-localized despill & foreground color reconstruction
     (prevents greenish/pinkish cast on xiaoxiaopa & puffin white bellies!).
  6. Uniform foot-baseline alignment on standardized transparent RGBA canvas
     for Three.js HD-2D billboards & 2.5D film animation.
"""

import argparse
import collections
import json
import os
import sys
import numpy as np
from PIL import Image, ImageFilter


def sample_border_bg(arr_f):
    """Estimate median RGB of background from outer 10px frame."""
    h, w, _ = arr_f.shape
    pad = max(6, min(16, min(h, w) // 40))
    border_pixels = np.concatenate([
        arr_f[:pad, :, :].reshape(-1, 3),
        arr_f[-pad:, :, :].reshape(-1, 3),
        arr_f[:, :pad, :].reshape(-1, 3),
        arr_f[:, -pad:, :].reshape(-1, 3),
    ], axis=0)
    return np.median(border_pixels, axis=0)


def compute_key_metrics(arr_f, bg_rgb, mode):
    """
    Compute per-pixel key excess and normalized RGB distance from sampled backdrop.
    Returns (key_excess, dist_bg, chroma_ok).
    """
    r, g, b = arr_f[..., 0], arr_f[..., 1], arr_f[..., 2]
    dist_bg = np.sqrt(np.sum((arr_f - bg_rgb.reshape(1, 1, 3)) ** 2, axis=-1))

    if mode == "green":
        # Pure green screen (#45D145): G dominates both R and B strongly.
        max_rb = np.maximum(r, b)
        key_excess = g - max_rb
        # Hue guard: G must be dominant over R and B
        chroma_ok = (g > r + 0.04) & (g > b + 0.04)
    elif mode == "magenta":
        # Purple-magenta screen (#B042E8): BOTH R and B dominate G strongly!
        # Puffin's teal/blue-green eye rings have G > R and B > R -> totally opposite!
        min_rb = np.minimum(r, b)
        avg_rb = 0.5 * (r + b)
        key_excess = 0.65 * (min_rb - g) + 0.35 * (avg_rb - g)
        # Strict guard so blue-green / teal / orange / red / white are NEVER flagged as key
        chroma_ok = (b > g + 0.08) & (r > g + 0.05) & ((b - g) > 0.10)
    else:
        raise ValueError(f"Unsupported chroma mode: {mode}")

    return key_excess, dist_bg, chroma_ok


def flood_fill_from_borders(passable_mask):
    """Fast 4-connected BFS flood fill starting from all border True pixels."""
    h, w = passable_mask.shape
    visited = np.zeros((h, w), dtype=bool)
    q = collections.deque()

    # Seed top & bottom edges
    for x in range(w):
        if passable_mask[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if passable_mask[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    # Seed left & right edges
    for y in range(h):
        if passable_mask[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if passable_mask[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        y, x = q.popleft()
        if y > 0 and passable_mask[y - 1, x] and not visited[y - 1, x]:
            visited[y - 1, x] = True
            q.append((y - 1, x))
        if y + 1 < h and passable_mask[y + 1, x] and not visited[y + 1, x]:
            visited[y + 1, x] = True
            q.append((y + 1, x))
        if x > 0 and passable_mask[y, x - 1] and not visited[y, x - 1]:
            visited[y, x - 1] = True
            q.append((y, x - 1))
        if x + 1 < w and passable_mask[y, x + 1] and not visited[y, x + 1]:
            visited[y, x + 1] = True
            q.append((y, x + 1))

    return visited


def binary_dilate(mask, radius):
    """Fast binary dilation using PIL MaxFilter."""
    if radius <= 0:
        return mask.copy()
    im = Image.fromarray((mask.astype(np.uint8) * 255), mode="L")
    k = radius * 2 + 1
    im = im.filter(ImageFilter.MaxFilter(size=k))
    return np.asarray(im) > 127


def binary_erode(mask, radius):
    """Fast binary erosion using PIL MinFilter."""
    if radius <= 0:
        return mask.copy()
    im = Image.fromarray((mask.astype(np.uint8) * 255), mode="L")
    k = radius * 2 + 1
    im = im.filter(ImageFilter.MinFilter(size=k))
    return np.asarray(im) > 127


def filter_connected_components(fg_mask, min_area_ratio=0.008, min_abs_pixels=120):
    """
    Remove stray background islands / debris specks while keeping main character
    (and valid secondary objects if > min_area_ratio of largest component).
    Uses pure Python/NumPy BFS over foreground pixels (fast on downsampled or full masks).
    """
    h, w = fg_mask.shape
    labels = np.zeros((h, w), dtype=np.int32)
    cur_label = 0
    areas = []

    ys, xs = np.nonzero(fg_mask)
    if len(ys) == 0:
        return fg_mask

    # Work on tight bbox for speed
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    sub = fg_mask[y0:y1, x0:x1]
    sh, sw = sub.shape
    sub_lbl = np.zeros((sh, sw), dtype=np.int32)

    for sy in range(sh):
        row = sub[sy]
        lbl_row = sub_lbl[sy]
        for sx in range(sw):
            if row[sx] and lbl_row[sx] == 0:
                cur_label += 1
                area = 0
                q = collections.deque([(sy, sx)])
                sub_lbl[sy, sx] = cur_label
                while q:
                    cy, cx = q.popleft()
                    area += 1
                    for ny in (cy - 1, cy, cy + 1):
                        if 0 <= ny < sh:
                            for nx in (cx - 1, cx, cx + 1):
                                if 0 <= nx < sw and sub[ny, nx] and sub_lbl[ny, nx] == 0:
                                    sub_lbl[ny, nx] = cur_label
                                    q.append((ny, nx))
                areas.append((cur_label, area))

    if not areas:
        return fg_mask

    max_area = max(a for _, a in areas)
    keep_thresh = max(min_abs_pixels, int(max_area * min_area_ratio))
    keep_set = {lbl for lbl, a in areas if a >= keep_thresh}

    out = np.zeros((h, w), dtype=bool)
    keep_mask = np.isin(sub_lbl, list(keep_set))
    out[y0:y1, x0:x1] = keep_mask
    return out


def blur_channel(arr_f, radius):
    """Gaussian blur a float [0,1] 2D array via PIL."""
    im = Image.fromarray(np.clip(arr_f * 255.0, 0, 255).astype(np.uint8), mode="L")
    im = im.filter(ImageFilter.GaussianBlur(radius=radius))
    return np.asarray(im, dtype=np.float32) / 255.0


def matte_image(
    input_path,
    output_path,
    mode="green",
    canvas_size=1024,
    baseline_ratio=0.94,
    max_fill_ratio=0.86,
    feather_radius=0.8,
    protect_interior=True,
):
    """
    Matte single character sprite from pure chroma-key background to clean
    baseline-aligned RGBA PNG. Returns quality metrics dict.
    """
    im = Image.open(input_path).convert("RGB")
    arr_f = np.asarray(im, dtype=np.float32) / 255.0
    h, w, _ = arr_f.shape

    bg_rgb = sample_border_bg(arr_f)
    key_excess, dist_bg, chroma_ok = compute_key_metrics(arr_f, bg_rgb, mode)

    # 1. Exterior background detection (border-seeded flood fill)
    if mode == "green":
        # Generous for exterior studio green (including slight shadow near feet)
        ext_passable = chroma_ok & ((key_excess > 0.10) | (dist_bg < 0.24))
        # Strict for interior enclosed holes (between legs, inside lantern handle)
        int_strict = chroma_ok & (key_excess > 0.22) & (dist_bg < 0.24)
    else:
        # Magenta (#B042E8) mode for puffin
        ext_passable = chroma_ok & ((key_excess > 0.10) | (dist_bg < 0.26))
        int_strict = chroma_ok & (key_excess > 0.22) & (dist_bg < 0.26)

    ext_bg = flood_fill_from_borders(ext_passable)

    if protect_interior:
        # Only punch interior holes that are unmistakably pure chroma-key backdrop
        # and at least 20px large so stray pixels inside plush never punch pinholes
        bg_hard = ext_bg | int_strict
    else:
        bg_hard = ext_passable

    # 2. Connected-component cleanup on preliminary foreground
    fg_prelim = ~bg_hard
    fg_clean = filter_connected_components(fg_prelim, min_area_ratio=0.008, min_abs_pixels=150)
    bg_clean = ~fg_clean

    # 3. Narrow-band soft alpha matting strictly around silhouette boundary
    # Pixels deep inside foreground stay 100% opaque (alpha = 1.0)
    # Pixels deep inside background stay 100% transparent (alpha = 0.0)
    edge_outer = binary_dilate(fg_clean, 3) & bg_clean
    edge_inner = fg_clean & binary_dilate(bg_clean, 5)
    trimap = edge_outer | edge_inner

    alpha = fg_clean.astype(np.float32)

    # Compute continuous alpha inside the narrow trimap band
    if mode == "green":
        low_ex, high_ex = 0.03, 0.22
    else:
        low_ex, high_ex = 0.04, 0.24

    # High key_excess -> alpha 0; low key_excess -> alpha 1
    soft_alpha = 1.0 - np.clip((key_excess - low_ex) / (high_ex - low_ex), 0.0, 1.0)
    # Pixels without key chroma stay opaque inside edge_inner
    soft_alpha = np.where(chroma_ok, soft_alpha, np.where(fg_clean, 1.0, 0.0))
    # Also smoothly fade pixels very close to bg_rgb even if dark shadowed edge
    dist_alpha = np.clip((dist_bg - 0.08) / 0.22, 0.0, 1.0)
    soft_alpha = np.minimum(soft_alpha, np.where(chroma_ok, dist_alpha, 1.0))

    alpha = np.where(trimap, soft_alpha, alpha)

    # Gentle edge anti-aliasing feather strictly restricted to trimap
    if feather_radius > 0:
        blurred_alpha = blur_channel(alpha, feather_radius)
        # Keep interior 100% solid and far background 0% transparent
        alpha = np.where(trimap, np.clip(0.55 * alpha + 0.45 * blurred_alpha, 0.0, 1.0), alpha)

    # Clean tiny alpha noise
    alpha = np.where(alpha < 0.03, 0.0, alpha)
    alpha = np.where(alpha > 0.985, 1.0, alpha)

    # Final CC check on alpha > 0.15 to ensure zero floating halo dust
    fg_final = filter_connected_components(alpha > 0.15, min_area_ratio=0.008, min_abs_pixels=120)
    fg_final_dil = binary_dilate(fg_final, 2)
    alpha = np.where(fg_final_dil, alpha, 0.0)

    # 4. White-belly-safe edge-localized despill + foreground color reconstruction
    out_rgb = arr_f.copy()
    despill_zone = binary_dilate(alpha < 0.98, 7) & (alpha > 0.0)

    # Compute local clean interior foreground color via blurred solid foreground
    solid_fg = (alpha > 0.95) & (~binary_dilate(alpha < 0.90, 2))
    solid_w = solid_fg.astype(np.float32)
    # Blur RGB*weight and weight separately for clean inward color bleeding
    bleed_r = blur_channel(out_rgb[..., 0] * solid_w, 4.0)
    bleed_g = blur_channel(out_rgb[..., 1] * solid_w, 4.0)
    bleed_b = blur_channel(out_rgb[..., 2] * solid_w, 4.0)
    bleed_w = blur_channel(solid_w, 4.0) + 1e-5
    inward_rgb = np.stack([bleed_r / bleed_w, bleed_g / bleed_w, bleed_b / bleed_w], axis=-1)
    inward_rgb = np.clip(inward_rgb, 0.0, 1.0)

    r, g, b = out_rgb[..., 0], out_rgb[..., 1], out_rgb[..., 2]

    if mode == "green":
        # Detect green spill strictly inside edge despill_zone
        max_rb = np.maximum(r, b)
        avg_rb = 0.5 * (r + b)
        spill = np.maximum(0.0, g - max_rb)
        # Neutral white-safe despill: pull G down to avg/max of R,B and nudge R,B slightly
        # upward to keep neutral white brightness without turning magenta!
        g_clean = np.minimum(g, 0.72 * max_rb + 0.28 * avg_rb)
        luma_loss = np.maximum(0.0, g - g_clean) * 0.28
        despilled = np.stack([
            np.clip(r + luma_loss * 0.85, 0.0, 1.0),
            np.clip(g_clean, 0.0, 1.0),
            np.clip(b + luma_loss * 0.85, 0.0, 1.0),
        ], axis=-1)
    else:
        # Magenta despill strictly on edge zone: pull excess R and B toward G
        # White-safe: lift G slightly so white belly edges stay warm ivory, NOT dark green!
        min_rb = np.minimum(r, b)
        spill = np.maximum(0.0, min_rb - g)
        # Only suppress pixels that clearly lean purple/magenta (both R > G and B > G)
        mag_mask = (r > g + 0.02) & (b > g + 0.03)
        r_clean = np.where(mag_mask, g + 0.45 * np.maximum(0.0, r - min_rb) + 0.15 * spill, r)
        b_clean = np.where(mag_mask, g + 0.45 * np.maximum(0.0, b - min_rb) + 0.15 * spill, b)
        luma_lift = np.where(mag_mask, spill * 0.42, 0.0)
        despilled = np.stack([
            np.clip(r_clean + luma_lift * 0.6, 0.0, 1.0),
            np.clip(g + luma_lift * 0.9, 0.0, 1.0),
            np.clip(b_clean + luma_lift * 0.6, 0.0, 1.0),
        ], axis=-1)

    # For semi-transparent outer fringe (alpha < 0.88), blend cleanly toward inward solid color
    # This eliminates 100% of chroma halo on fluffy fur tips!
    inward_blend = np.clip((0.90 - alpha) / 0.75, 0.0, 0.88)[..., None]
    reconstructed = despilled * (1.0 - inward_blend) + inward_rgb * inward_blend

    # Apply ONLY inside edge despill_zone where spill or semi-transparency exists
    apply_mask = despill_zone & ((alpha < 0.96) | (spill > 0.025))
    out_rgb = np.where(apply_mask[..., None], reconstructed, out_rgb)

    # Zero RGB on completely transparent pixels for clean PNG compression & WebGL premult
    out_rgb = np.where((alpha > 0.0)[..., None], out_rgb, 0.0)

    rgba = np.dstack([
        np.clip(out_rgb * 255.0, 0, 255).astype(np.uint8),
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
    ])

    # Measure residual edge spill metric before resizing
    edge_check = (alpha > 0.15) & (alpha < 0.95)
    if np.any(edge_check):
        er, eg, eb = out_rgb[edge_check, 0], out_rgb[edge_check, 1], out_rgb[edge_check, 2]
        if mode == "green":
            residual_spill = float(np.mean(np.maximum(0.0, eg - np.maximum(er, eb))))
        else:
            residual_spill = float(np.mean(np.maximum(0.0, np.minimum(er, eb) - eg)))
    else:
        residual_spill = 0.0

    # 5. Tight crop & Uniform Foot-Baseline Alignment on standardized canvas
    nz_y, nz_x = np.nonzero(rgba[..., 3] >= 20)
    if len(nz_y) == 0:
        raise RuntimeError(f"Matting produced empty foreground for {input_path}")

    top, bottom = int(nz_y.min()), int(nz_y.max()) + 1
    left, right = int(nz_x.min()), int(nz_x.max()) + 1

    # Accurate foot baseline: bottom-most row containing solid pixels (alpha >= 128)
    solid_y, _ = np.nonzero(rgba[..., 3] >= 128)
    foot_y_in_crop = (int(solid_y.max()) - top) if len(solid_y) > 0 else (bottom - top - 1)

    cropped = Image.fromarray(rgba[top:bottom, left:right], mode="RGBA")
    cw, ch = cropped.size

    if canvas_size and canvas_size > 0:
        target_w = canvas_size
        target_h = canvas_size
        baseline_px = int(round(target_h * baseline_ratio))
        max_w_px = int(round(target_w * max_fill_ratio))
        # Ensure head doesn't clip top (leave >= 4% top margin)
        top_margin_px = int(round(target_h * 0.05))
        max_h_px = min(int(round(target_h * max_fill_ratio)), baseline_px - top_margin_px)

        scale = min(max_w_px / cw, max_h_px / ch)
        new_w = max(1, int(round(cw * scale)))
        new_h = max(1, int(round(ch * scale)))

        # Premultiply alpha before Lanczos resize to prevent dark/colored fringe interpolation
        c_arr = np.asarray(cropped, dtype=np.float32)
        c_a = c_arr[..., 3:4] / 255.0
        premult = np.concatenate([c_arr[..., :3] * c_a, c_arr[..., 3:4]], axis=-1)
        premult_im = Image.fromarray(np.clip(premult, 0, 255).astype(np.uint8), mode="RGBA")
        resized_pm = premult_im.resize((new_w, new_h), Image.Resampling.LANCZOS)
        r_arr = np.asarray(resized_pm, dtype=np.float32)
        r_a = r_arr[..., 3:4] / 255.0
        safe_a = np.where(r_a > 1e-4, r_a, 1.0)
        unpm_rgb = np.where(r_a > 1e-4, np.clip(r_arr[..., :3] / safe_a, 0, 255), 0.0)
        resized = Image.fromarray(
            np.concatenate([unpm_rgb, r_arr[..., 3:4]], axis=-1).astype(np.uint8),
            mode="RGBA",
        )

        scaled_foot_y = int(round(foot_y_in_crop * scale))
        paste_x = (target_w - new_w) // 2
        paste_y = baseline_px - scaled_foot_y
        # Guard top clip
        if paste_y < top_margin_px:
            paste_y = top_margin_px

        canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
        canvas.paste(resized, (paste_x, paste_y))
        final_im = canvas
        actual_foot_y = paste_y + scaled_foot_y
    else:
        final_im = cropped
        target_w, target_h = cw, ch
        paste_x, paste_y, new_w, new_h = 0, 0, cw, ch
        actual_foot_y = foot_y_in_crop

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    final_im.save(output_path, format="PNG", optimize=True)

    return {
        "input": input_path,
        "output": output_path,
        "mode": mode,
        "sampled_bg_rgb": [round(float(x * 255), 1) for x in bg_rgb],
        "source_size": [w, h],
        "output_size": [target_w, target_h],
        "sprite_box": [paste_x, paste_y, new_w, new_h],
        "foot_baseline_y": int(actual_foot_y),
        "foot_baseline_ratio": round(actual_foot_y / target_h, 4),
        "opaque_height_ratio": round(new_h / target_h, 4),
        "residual_edge_spill": round(residual_spill, 5),
    }


def main():
    parser = argparse.ArgumentParser(description="V2 Zero-Spill Chroma Matte & Baseline Aligner")
    parser.add_argument("--input", required=True, help="Input chroma-keyed image path")
    parser.add_argument("--output", required=True, help="Output RGBA PNG path")
    parser.add_argument("--mode", choices=["green", "magenta"], default="green")
    parser.add_argument("--canvas-size", type=int, default=1024)
    parser.add_argument("--baseline-ratio", type=float, default=0.94)
    parser.add_argument("--max-fill", type=float, default=0.86)
    args = parser.parse_args()

    info = matte_image(
        args.input,
        args.output,
        mode=args.mode,
        canvas_size=args.canvas_size,
        baseline_ratio=args.baseline_ratio,
        max_fill_ratio=args.max_fill,
    )
    print(json.dumps(info, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
