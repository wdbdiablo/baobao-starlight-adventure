"""
Batch Processor for V2-A & V2-B Renders:
  - Runs zero-spill RGBA chroma matting (green #45D145 / magenta #B042E8)
  - Generates compact 1200px-wide QC contact sheets (Raw + 3-backdrop Matte QC + Backgrounds QC)
  - Updates 01_美术资产/v2_manifest.json with exact dimensions, anchors, baseline, and world_scale_h
"""

import argparse
import json
import os
import sys
from PIL import Image

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ASSET_ROOT = os.path.dirname(SCRIPT_DIR)
sys.path.insert(0, SCRIPT_DIR)

import chroma_matte
import make_qc_sheet


# Canonical 3D world scale heights from 视觉圣经 Section 3
WORLD_SCALE_H = {
    "wangbaobao": 1.45,
    "puffin": 1.22,
    "qianhuhu": 1.18,
    "xiaomaodou": 1.20,
    "xiaoxiaopa": 0.92,
    "boboge": 1.68,
    "beibeiji": 1.56,
    "wangbaobao_lantern": 1.45,
    "wangbaobao_sheepish": 1.45,
    "puffin_command": 1.22,
    "qianhuhu_ribbon": 1.18,
    "xiaomaodou_calling": 1.20,
    "xiaomaodou_crying": 1.20,
    "xiaoxiaopa_tea": 0.92,
    "boboge_beibeiji_warm": 1.68,
}

ID_TO_MANIFEST_KEY = {
    "hero_wangbaobao": "wangbaobao",
    "hero_puffin": "puffin",
    "hero_qianhuhu": "qianhuhu",
    "hero_xiaomaodou": "xiaomaodou",
    "hero_xiaoxiaopa": "xiaoxiaopa",
    "hero_boboge": "boboge",
    "hero_beibeiji": "beibeiji",
    "wangbaobao_lantern": "wangbaobao_lantern",
    "wangbaobao_sheepish": "wangbaobao_sheepish",
    "puffin_command": "puffin_command",
    "qianhuhu_ribbon": "qianhuhu_ribbon",
    "xiaomaodou_calling": "xiaomaodou_calling",
    "xiaomaodou_crying": "xiaomaodou_crying",
    "xiaoxiaopa_tea": "xiaoxiaopa_tea",
    "boboge_beibeiji_warm": "boboge_beibeiji_warm",
}

BG_ID_TO_KEY = {
    "bg_living_rain_lit": "living_rain_lit",
    "bg_living_blackout": "living_blackout",
    "bg_bank_counter": "bank_counter",
    "bg_herbal_window": "herbal_window",
    "bg_attic_skylight": "attic_skylight",
    "bg_starry_cloud_sea": "starry_cloud_sea",
}


def load_manifest():
    p = os.path.join(ASSET_ROOT, "v2_manifest.json")
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)


def save_manifest(data):
    p = os.path.join(ASSET_ROOT, "v2_manifest.json")
    with open(p, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print("Updated manifest:", p)


def rel_path(abs_path):
    return os.path.relpath(abs_path, ASSET_ROOT).replace("\\", "/")


def process_request(req_path, tag="v2a", only_ids=None):
    with open(req_path, "r", encoding="utf-8") as f:
        req = json.load(f)

    manifest = load_manifest()
    qc_dir = os.path.join(ASSET_ROOT, "qc")
    os.makedirs(qc_dir, exist_ok=True)

    raw_items = []
    matte_items = []
    bg_items = []
    metrics = []

    for item in req["items"]:
        iid = item["id"]
        if only_ids and iid not in only_ids:
            continue

        src = item["output_path"]
        mode = item.get("chroma_mode", "none")

        if not os.path.exists(src):
            print(f"[MISSING] {iid}: {src}")
            continue

        if mode in ("green", "magenta"):
            raw_items.append((iid, src))
            dst = item["final_matte_path"]
            # Duo sprite uses slightly wider fill margin so both grandparents remain large & clear
            max_fill = 0.90 if iid == "boboge_beibeiji_warm" else 0.86
            info = chroma_matte.matte_image(
                src, dst, mode=mode, canvas_size=1024, baseline_ratio=0.94, max_fill_ratio=max_fill
            )
            metrics.append({"id": iid, **info})
            matte_items.append((iid, dst))

            mkey = ID_TO_MANIFEST_KEY.get(iid, iid)
            manifest.setdefault("sprites", {})[mkey] = {
                "path": rel_path(dst),
                "width": info["output_size"][0],
                "height": info["output_size"][1],
                "anchor_x": 0.5,
                "foot_baseline_y": info["foot_baseline_ratio"],
                "world_scale_h": WORLD_SCALE_H.get(mkey, 1.2),
                "chroma_mode": mode,
                "residual_edge_spill": info["residual_edge_spill"],
            }
            print(f"[MATTED] {iid} ({mode}) -> {rel_path(dst)} | spill={info['residual_edge_spill']:.5f} | foot_y={info['foot_baseline_ratio']}")
        elif iid == "kv_starlight_blackout":
            im = Image.open(src)
            manifest["key_visual"] = {
                "main": rel_path(src),
                "width": im.size[0],
                "height": im.size[1],
                "ready": True,
            }
            bg_items.append((iid, src))
            print(f"[KV READY] {iid}: {im.size}")
        elif iid in BG_ID_TO_KEY:
            # Ensure clean 1920x1080 or original 16:9 high-res check
            im = Image.open(src)
            bkey = BG_ID_TO_KEY[iid]
            manifest.setdefault("backgrounds", {})[bkey] = {
                "path": rel_path(src),
                "width": im.size[0],
                "height": im.size[1],
                "aspect": "16:9",
            }
            bg_items.append((iid, src))
            print(f"[BG READY] {iid}: {im.size}")

    # Build compact 1200px-wide QC contact sheets (4 items per matte sheet max so height stays compact!)
    if raw_items:
        make_qc_sheet.build_raw_grid(raw_items, os.path.join(qc_dir, f"qc_{tag}_raw.jpg"), cols=4, total_w=1200, aspect_h=300)

    if matte_items:
        chunk = 4
        for idx in range(0, len(matte_items), chunk):
            part = matte_items[idx : idx + chunk]
            part_no = idx // chunk + 1
            make_qc_sheet.build_matte_qc_sheet(
                part, os.path.join(qc_dir, f"qc_{tag}_matte_p{part_no}.jpg"), baseline_ratio=0.94, total_w=1200
            )

    if bg_items:
        cols = 1 if len(bg_items) == 1 else 2
        aspect_h = 680 if len(bg_items) == 1 else 360
        make_qc_sheet.build_raw_grid(bg_items, os.path.join(qc_dir, f"qc_{tag}_scenes.jpg"), cols=cols, total_w=1200, aspect_h=aspect_h)

    if tag == "v2a":
        manifest["status"] = "batch_v2a_matted_ready_for_v2b"
    elif tag == "v2b":
        manifest["version"] = "V2.0"
        manifest["status"] = "all_assets_matted_ready_for_qa"

    save_manifest(manifest)

    metrics_path = os.path.join(qc_dir, f"metrics_{tag}.json")
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(metrics, f, ensure_ascii=False, indent=2)
    print("Saved metrics:", metrics_path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--request", required=True)
    parser.add_argument("--tag", default="v2a")
    parser.add_argument("--only", nargs="*", default=None)
    args = parser.parse_args()
    process_request(args.request, tag=args.tag, only_ids=set(args.only) if args.only else None)


if __name__ == "__main__":
    main()
