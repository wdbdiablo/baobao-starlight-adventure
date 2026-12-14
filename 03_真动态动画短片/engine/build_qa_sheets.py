"""
Generates compact 1200px wide QA contact sheets & consecutive-frame motion proof strips
for @v2-canon-qa and @v2-live-qa (strictly <= 1200px wide to avoid context bloat!).
"""
import json
import os
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def grab_frame(video_path: str, t_sec: float, tmp_png: str) -> Image.Image:
    subprocess.run(
        [FFMPEG, "-y", "-loglevel", "error", "-ss", f"{t_sec:.3f}", "-i", video_path, "-frames:v", "1", tmp_png],
        check=True
    )
    return Image.open(tmp_png).convert("RGB")


def label_tile(im: Image.Image, text: str) -> Image.Image:
    im = im.copy()
    dr = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 18)
    except Exception:
        font = ImageFont.load_default()
    dr.rectangle([8, 8, min(im.width - 8, 16 + len(text) * 14), 38], fill=(8, 14, 30))
    dr.text((14, 12), text, fill=(255, 224, 148), font=font)
    return im


def make_grid(tiles: list, cols: int, tile_w: int, tile_h: int, out_path: str):
    rows = (len(tiles) + cols - 1) // cols
    canvas = Image.new("RGB", (cols * tile_w, rows * tile_h), (8, 12, 24))
    for i, (im, lbl) in enumerate(tiles):
        r, c = divmod(i, cols)
        rs = im.resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        rs = label_tile(rs, lbl)
        canvas.paste(rs, (c * tile_w, r * tile_h))
    canvas.save(out_path, quality=90)
    print(f"[QA Sheet] Saved {os.path.basename(out_path)} ({canvas.width}x{canvas.height})")


def build_all_qa(film_dir: str, video_path: str):
    sched = json.load(open(os.path.join(film_dir, "audio", "film_schedule.json"), encoding="utf-8"))
    qa_dir = os.path.join(film_dir, "qa_sheets")
    tmp_dir = os.path.join(film_dir, "_work", "qa_tmp")
    os.makedirs(qa_dir, exist_ok=True)
    os.makedirs(tmp_dir, exist_ok=True)
    tmp_png = os.path.join(tmp_dir, "f.png")

    sc_map = {s["id"]: s for s in sched["scenes"]}
    cues = sched["sfx_cues"]

    # 1. Scenes 01-06 Overview Contact Sheet (1200px wide, 2x3)
    picks_a = [
        ("S01", sc_map["S01"]["start"] + 10.5, "S01 钱虎银行雨夜剪彩"),
        ("S02", cues.get("blackout", sc_map["S02"]["start"] + 5.0) + 5.2, "S02 停电黑场与算盘珠"),
        ("S03", cues.get("phone_lift", sc_map["S03"]["start"] + 9.0) + 4.0, "S03 沙发角举无光水滴通话"),
        ("S04", cues.get("grandpa_flashlight", sc_map["S04"]["start"] + 8.0) + 3.0, "S04 爷爷奶奶温柔接戏"),
        ("S05", sc_map["S05"]["start"] + 6.5, "S05 抱抱提1号暖灯揽活"),
        ("S06", cues.get("puffin_stop", sc_map["S06"]["start"] + 1.2) + 5.5, "S06 puffin柔和一翅点停"),
    ]
    tiles_a = [(grab_frame(video_path, t, tmp_png), lbl) for _, t, lbl in picks_a]
    make_grid(tiles_a, 2, 600, 338, os.path.join(qa_dir, "scenes_01_06.jpg"))

    # 2. Scenes 07-12 Overview Contact Sheet (1200px wide, 2x3)
    picks_b = [
        ("S07", cues.get("medallion_found", sc_map["S07"]["start"] + 11.0) + 1.5, "S07 手电光锥照见金圆牌"),
        ("S08", cues.get("lantern_2", sc_map["S08"]["start"] + 12.0) + 2.5, "S08 金丝带暖灯和好"),
        ("S09", cues.get("tea_pour", sc_map["S09"]["start"] + 13.0) + 3.0, "S09 小小趴捧桂花陈皮热茶"),
        ("S10", cues.get("skylight_open", sc_map["S10"]["start"] + 6.0) + 4.5, "S10 推开阁楼天窗迎银河"),
        ("S11", sc_map["S11"]["start"] + 16.5, "S11 七口人团坐大笑"),
        ("S12", sc_map["S12"]["start"] + 13.5, "S12 3D云海银河与老外公"),
    ]
    tiles_b = [(grab_frame(video_path, t, tmp_png), lbl) for _, t, lbl in picks_b]
    make_grid(tiles_b, 2, 600, 338, os.path.join(qa_dir, "scenes_07_12.jpg"))

    # 3. True Motion Proof Strip (3 rows x 4 consecutive frames = 1200x507)
    s02_a = cues.get("abacus_scatter", sc_map["S02"]["start"] + 1.6)
    s07_m = sc_map["S07"]["start"] + 5.0
    s12_s = sc_map["S12"]["start"] + 1.0
    motion_times = [
        (s02_a + 0.3, "S02 t+0.3s 撞桌"), (s02_a + 0.8, "S02 t+0.8s 珠弹"),
        (cues.get("thunder_strike", s02_a + 2.5) + 0.08, "S02 闪电照亮"), (cues.get("blackout", s02_a + 2.9) + 0.5, "S02 啪嗒停电"),
        (s07_m, "S07 光锥左扫"), (s07_m + 1.5, "S07 光锥中扫"),
        (s07_m + 3.5, "S07 光锥右探"), (cues.get("medallion_found", s07_m + 6.0) + 0.8, "S07 定格金圆牌"),
        (s12_s, "S12 穿出天窗"), (s12_s + 3.0, "S12 掠过云海"),
        (s12_s + 7.5, "S12 旋转银河"), (s12_s + 14.5, "S12 终幕星河"),
    ]
    tiles_m = [(grab_frame(video_path, t, tmp_png), lbl) for t, lbl in motion_times]
    make_grid(tiles_m, 4, 300, 169, os.path.join(qa_dir, "motion_proof_strip.jpg"))

    # 4. Quantitative 0.5s Consecutive-Frame Pixel Motion Metrics across all 12 scenes!
    metrics = []
    for s in sched["scenes"]:
        t1 = s["start"] + min(4.0, s["duration"] * 0.35)
        t2 = t1 + 0.5
        im1 = np.asarray(grab_frame(video_path, t1, tmp_png), dtype=np.float32)
        im2 = np.asarray(grab_frame(video_path, t2, tmp_png), dtype=np.float32)
        mad = float(np.mean(np.abs(im1 - im2)))
        pct = float(np.mean(np.max(np.abs(im1 - im2), axis=2) > 6.0) * 100.0)
        metrics.append({"scene": s["id"], "t1": round(t1, 2), "t2": round(t2, 2), "mad": round(mad, 2), "pct_moved": round(pct, 1)})

    with open(os.path.join(qa_dir, "motion_metrics.json"), "w", encoding="utf-8") as f:
        json.dump({"video": os.path.basename(video_path), "samples": metrics}, f, ensure_ascii=False, indent=2)
    print("[Motion Metrics]", [(m["scene"], m["mad"], f"{m['pct_moved']}%") for m in metrics])


if __name__ == "__main__":
    import sys
    fdir = r"d:\我的坚果云\抱枕一家\抱抱一家·星夜剧场与3D冒险\03_真动态动画短片"
    vid = sys.argv[1] if len(sys.argv) > 1 else os.path.join(fdir, "停电夜的星光来电_web_1080p.mp4")
    build_all_qa(fdir, vid)
