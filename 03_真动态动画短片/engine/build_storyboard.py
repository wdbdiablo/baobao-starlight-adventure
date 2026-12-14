"""
12-Scene Cinematic Dynamic Storyboard Compiler for 《停电夜的星光来电》 (V2)
Combines:
- audio/film_schedule.json (authoritative TTS-measured timestamps, SFX cues, <=22 char subtitles)
- 01_美术资产/v2_manifest.json (V2 RGBA sprites + 16:9 layered backgrounds)
Outputs:
- storyboard_timeline.json ready for render_engine.html + capture_movie.js (1920x1080 @ 30fps)
"""
import json
import os


# Desired visual canvas heights on 1920x1080 stage preserving strict canon proportions
# (V2 sprites occupy ~84% of their 1024x1024 canvas height with foot_baseline_y=0.9404)
TARGET_HEIGHT_PX = {
    "boboge": 475,
    "beibeiji": 445,
    "boboge_beibeiji_warm": 490,
    "wangbaobao": 430,
    "wangbaobao_lantern": 442,
    "wangbaobao_sheepish": 428,
    "puffin": 374,
    "puffin_command": 384,
    "xiaomaodou": 362,
    "xiaomaodou_crying": 346,
    "xiaomaodou_calling": 366,
    "qianhuhu": 356,
    "qianhuhu_ribbon": 368,
    "xiaoxiaopa": 292,
    "xiaoxiaopa_tea": 302,
}


def load_manifest_assets(project_root: str):
    """Map V2 manifest keys to HTTP URLs served by capture_movie.js (/project/01_美术资产/...)."""
    manifest_path = os.path.join(project_root, "01_美术资产", "v2_manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        m = json.load(f)

    assets = {}
    meta = {}

    def norm_rel(p: str) -> str:
        p = p.replace("\\", "/").lstrip("/")
        if not p.startswith("01_美术资产/"):
            p = "01_美术资产/" + p
        return "/project/" + p

    # Sprites
    for k, info in (m.get("sprites") or {}).items():
        if isinstance(info, str):
            assets[k] = norm_rel(info)
            meta[k] = {"height": 1024, "foot_baseline_y": 0.94}
        else:
            assets[k] = norm_rel(info["path"])
            meta[k] = {
                "height": info.get("height", 1024),
                "foot_baseline_y": info.get("foot_baseline_y", 0.94),
            }

    # Backgrounds
    for k, info in (m.get("backgrounds") or {}).items():
        p = info if isinstance(info, str) else info["path"]
        key = k if k.startswith("bg_") else "bg_" + k
        assets[key] = norm_rel(p)

    # Alias hero_ prefixed names seamlessly
    for base in ("wangbaobao", "puffin", "qianhuhu", "xiaomaodou", "xiaoxiaopa", "boboge", "beibeiji"):
        if base in assets and f"hero_{base}" not in assets:
            assets[f"hero_{base}"] = assets[base]
            meta[f"hero_{base}"] = meta[base]
        elif f"hero_{base}" in assets and base not in assets:
            assets[base] = assets[f"hero_{base}"]
            meta[base] = meta[f"hero_{base}"]

    return assets, meta


def compile_storyboard(project_root: str):
    film_dir = os.path.join(project_root, "03_真动态动画短片")
    sched_path = os.path.join(film_dir, "audio", "film_schedule.json")
    with open(sched_path, "r", encoding="utf-8") as f:
        sched = json.load(f)

    assets, meta = load_manifest_assets(project_root)

    def sc_scale(pose_key: str, mult: float = 1.0) -> float:
        base_key = pose_key.replace("hero_", "")
        target_h = TARGET_HEIGHT_PX.get(base_key, 330)
        img_h = meta.get(pose_key, meta.get(base_key, {})).get("height", 1024)
        return round((target_h / max(200, img_h)) * mult, 4)

    def fbase(pose_key: str) -> float:
        base_key = pose_key.replace("hero_", "")
        return meta.get(pose_key, meta.get(base_key, {})).get("foot_baseline_y", 0.94)

    # Index scene timings and line local timestamps
    sc_map = {s["id"]: s for s in sched["scenes"]}
    cues = sched["sfx_cues"]

    def lt(sc_id: str, line_id: str, offset: float = 0.0) -> float:
        s = sc_map[sc_id]
        for ln in s["lines"]:
            if ln["id"] == line_id:
                return round(max(0.0, ln["start"] - s["start"] + offset), 3)
        return 0.0

    def lt_end(sc_id: str, line_id: str, offset: float = 0.0) -> float:
        s = sc_map[sc_id]
        for ln in s["lines"]:
            if ln["id"] == line_id:
                return round(max(0.0, ln["end"] - s["start"] + offset), 3)
        return s["duration"]

    def cue_local(sc_id: str, cue_name: str, fallback: float) -> float:
        if cue_name in cues:
            return round(max(0.0, cues[cue_name] - sc_map[sc_id]["start"]), 3)
        return fallback

    scenes_out = []

    # =========================================================================
    # SCENE 01: 钱虎银行·雨夜最洋气剪彩
    # (P2 check: uses hero_qianhuhu, NOT qianhuhu_ribbon before blackout!)
    # =========================================================================
    s01 = sc_map["S01"]
    d1 = s01["duration"]
    t_md_enter = max(2.5, lt("S01", "S01_02", -2.2))
    t_md_arrive = lt("S01", "S01_02", -0.15)
    t_xp_line = lt("S01", "S01_04", -0.3)
    scenes_out.append({
        "id": "S01",
        "start": s01["start"],
        "end": s01["end"],
        "sky3d": {"mode": 0, "starBright": 0.0},
        "bg": "bg_living_rain_lit",
        "bgZ": 0.62,
        "bgOverscan": 1.18,
        "fgStyle": "cozyRoom",
        "rain": 0.55,
        "rainBehindActors": False,
        "rainClip": {"x": 420, "y": 0, "w": 1120, "h": 620},
        "warmTint": 0.25,
        "vignette": 0.34,
        "titleCard": {
            "type": "opening",
            "startT": 0.35,
            "endT": 3.25,
            "kicker": "抱抱一家 · 星夜剧场 V2 原创真动态动画短片",
            "title": "停电夜的星光来电",
            "subtitle": "A Starlight Call in the Blackout Night"
        },
        "camera": [
            {"t": 0.0, "x": -65, "y": 10, "scale": 1.00},
            {"t": 3.5, "x": -10, "y": 4, "scale": 1.05, "ease": "inOutCubic"},
            {"t": t_md_arrive, "x": 55, "y": -4, "scale": 1.10, "ease": "inOutCubic"},
            {"t": d1, "x": 25, "y": 0, "scale": 1.11, "ease": "inOutQuad"}
        ],
        "lightning": [
            {"t": cue_local("S01", "thunder_distant", 13.0), "peak": 0.38, "dur": 0.35}
        ],
        "lightningX": 1310,
        "lanterns": [
            {"x": 360, "y": 365, "radius": 420, "intensity": 0.42},
            {"x": 1720, "y": 440, "radius": 420, "intensity": 0.48}
        ],
        "actors": [
            {
                "id": "wangbaobao", "defaultPose": "wangbaobao",
                "keyframes": [
                    {"t": 0.0, "x": 310, "y": 872, "scale": sc_scale("wangbaobao", 0.94), "z": 0.92, "flip": False, "action": "idle"},
                    {"t": 6.0, "x": 345, "y": 872, "scale": sc_scale("wangbaobao", 0.94), "z": 0.92, "flip": False, "action": "hopWalk", "emote": "music"},
                    {"t": 9.5, "x": 370, "y": 875, "scale": sc_scale("wangbaobao", 0.94), "z": 0.92, "flip": False, "action": "idle"},
                    {"t": d1,  "x": 370, "y": 875, "scale": sc_scale("wangbaobao", 0.94), "z": 0.92, "flip": False, "action": "idle"}
                ]
            },
            {
                "id": "xiaoxiaopa", "defaultPose": "xiaoxiaopa",
                "keyframes": [
                    {"t": 0.0, "x": 600, "y": 916, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.98, "flip": False, "action": "idle"},
                    {"t": t_xp_line, "x": 585, "y": 916, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.98, "flip": False, "action": "miniWalk", "emote": "question"},
                    {"t": d1, "x": 565, "y": 916, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.98, "flip": False, "action": "idle", "emote": "question"}
                ]
            },
            {
                "id": "qianhuhu", "defaultPose": "qianhuhu",
                "keyframes": [
                    # NEVER flip qianhuhu (preserves non-mirrored medallion calligraphy & natural front-left facing!)
                    {"t": 0.0, "x": 1290, "y": 906, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "proud", "emote": "sparkle"},
                    {"t": lt("S01", "S01_01"), "x": 1280, "y": 906, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "cheer", "emote": "sparkle"},
                    {"t": lt_end("S01", "S01_01"), "x": 1295, "y": 906, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "proud"},
                    {"t": lt("S01", "S01_03"), "x": 1265, "y": 906, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "proud", "emote": "exclaim"},
                    {"t": d1, "x": 1275, "y": 906, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "idle"}
                ]
            },
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou",
                "keyframes": [
                    # hero_xiaomaodou naturally faces slight-left, so flip=True faces RIGHT toward Qiantiger!
                    {"t": 0.0, "x": 120, "y": 912, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.03, "flip": True, "opacity": 0.0, "action": "hopWalk"},
                    {"t": t_md_enter, "x": 140, "y": 912, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.03, "flip": True, "opacity": 1.0, "action": "hopWalk"},
                    {"t": t_md_arrive, "x": 965, "y": 914, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.03, "flip": True, "opacity": 1.0, "action": "idle", "emote": "music", "ease": "outCubic"},
                    {"t": d1, "x": 985, "y": 914, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.03, "flip": True, "opacity": 1.0, "action": "idle"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 02: 惊雷跳闸与圆牌失踪 (Lightning -> Blackout -> Abacus Scatter -> Plush Pat & Cry!)
    # =========================================================================
    s02 = sc_map["S02"]
    d2 = s02["duration"]
    t_abacus = cue_local("S02", "abacus_scatter", 1.9)
    t_thund = cue_local("S02", "thunder_strike", 4.6)
    t_blk = cue_local("S02", "blackout", 4.95)
    t_pat = cue_local("S02", "pat_plop", lt("S02", "S02_03"))
    t_cry = lt("S02", "S02_04", -0.25)
    t_panic = lt("S02", "S02_05", -0.15)
    t_paper = cue_local("S02", "paper_blow", lt("S02", "S02_06", -0.4))

    scenes_out.append({
        "id": "S02",
        "start": s02["start"],
        "end": s02["end"],
        "transitionIn": 0.25,
        "sky3d": {"mode": 0, "starBright": 0.0},
        "bg": "bg_living_rain_lit",
        "bgAlt": "bg_living_blackout",
        "bgOpacity": [{"t": 0.0, "v": 1.0}, {"t": t_blk, "v": 1.0}, {"t": t_blk + 0.12, "v": 0.0}],
        "bgAltOpacity": [{"t": 0.0, "v": 0.0}, {"t": t_blk, "v": 0.0}, {"t": t_blk + 0.12, "v": 1.0}],
        "bgZ": 0.62,
        "bgOverscan": 1.18,
        "fgStyle": "cozyRoom",
        "rain": 0.85,
        "rainBehindActors": False,
        "rainClip": {"x": 420, "y": 0, "w": 1120, "h": 620},
        "vignette": 0.44,
        "warmTint": [{"t": 0.0, "v": 0.2}, {"t": t_blk, "v": 0.2}, {"t": t_blk + 0.2, "v": -0.45}],
        "blackout": [
            {"t": 0.0, "v": 0.06},
            {"t": t_blk - 0.14, "v": 0.06},
            {"t": t_blk - 0.06, "v": 0.45},
            {"t": t_blk, "v": 0.12},
            {"t": t_blk + 0.14, "v": 0.72, "ease": "outCubic"},
            {"t": d2, "v": 0.70}
        ],
        "moonWindow": {"x": 1280, "y": 410, "radius": 720, "strength": 0.72},
        "lightning": [
            {"t": t_thund, "peak": 1.0, "dur": 0.48}
        ],
        "lightningX": 1280,
        "shakes": [
            {"t": t_abacus, "amp": 12, "dur": 0.42},
            {"t": t_thund, "amp": 26, "dur": 0.72},
            {"t": t_pat + 0.25, "amp": 9, "dur": 0.30}
        ],
        "abacusBeads": {
            "startT": t_abacus,
            "count": 16,
            "originX": 1160,
            "originY": 670,
            "floorY": 928,
            "biasX": -220
        },
        "herbalPages": {
            "startT": t_paper,
            "count": 5,
            "originX": 780,
            "originY": 540
        },
        "goldMedallion": {
            "x": 1420,
            "y": 935,
            "z": 1.04,
            "radius": 22,
            "opacity": [{"t": 0.0, "v": 0}, {"t": t_abacus + 0.5, "v": 0}, {"t": t_abacus + 0.8, "v": 1}]
        },
        "camera": [
            {"t": 0.0, "x": 20, "y": 0, "scale": 1.08},
            {"t": t_thund, "x": 0, "y": -8, "scale": 1.12, "ease": "inOutQuad"},
            {"t": t_cry, "x": -50, "y": 14, "scale": 1.16, "ease": "outCubic"},
            {"t": t_panic, "x": 75, "y": 6, "scale": 1.13, "ease": "inOutCubic"},
            {"t": d2, "x": -10, "y": 12, "scale": 1.10, "ease": "inOutQuad"}
        ],
        "actors": [
            {
                "id": "wangbaobao", "defaultPose": "wangbaobao",
                "keyframes": [
                    {"t": 0.0, "x": 340, "y": 880, "scale": sc_scale("wangbaobao", 0.96), "z": 0.92, "flip": False, "action": "idle"},
                    {"t": t_blk, "x": 360, "y": 880, "scale": sc_scale("wangbaobao", 0.96), "z": 0.92, "flip": False, "action": "hopWalk", "emote": "exclaim"},
                    {"t": lt_end("S02", "S02_02"), "x": 450, "y": 890, "scale": sc_scale("wangbaobao", 0.96), "z": 0.92, "flip": False, "action": "idle"},
                    {"t": d2, "x": 450, "y": 890, "scale": sc_scale("wangbaobao", 0.96), "z": 0.92, "flip": False, "action": "idle"}
                ]
            },
            {
                "id": "xiaoxiaopa", "defaultPose": "xiaoxiaopa",
                "keyframes": [
                    {"t": 0.0, "x": 585, "y": 918, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.96, "flip": False, "action": "idle"},
                    {"t": t_paper, "x": 540, "y": 920, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.96, "flip": True, "action": "miniWalk", "emote": "exclaim"},
                    {"t": d2, "x": 465, "y": 920, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.96, "flip": True, "action": "idle", "emote": "question"}
                ]
            },
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou",
                "keyframes": [
                    {"t": 0.0, "x": 985, "y": 914, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.02, "flip": True, "action": "dash", "emote": "exclaim"},
                    {"t": t_abacus, "x": 820, "y": 910, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.02, "flip": True, "action": "idle", "ease": "outCubic"},
                    {"t": t_pat + 0.15, "x": 830, "y": 910, "scale": sc_scale("xiaomaodou_crying", 1.04), "z": 1.02, "flip": False, "pose": "xiaomaodou_crying", "action": "tumbleSit", "emote": "exclaim"},
                    {"t": t_cry, "x": 695, "y": 926, "scale": sc_scale("xiaomaodou_crying", 1.04), "z": 1.02, "flip": False, "pose": "xiaomaodou_crying", "action": "crying", "emote": "tears", "ease": "outCubic"},
                    {"t": d2, "x": 675, "y": 926, "scale": sc_scale("xiaomaodou_crying", 1.04), "z": 1.02, "flip": False, "pose": "xiaomaodou_crying", "action": "crying", "emote": "tears"}
                ]
            },
            {
                "id": "qianhuhu", "defaultPose": "qianhuhu",
                "keyframes": [
                    {"t": 0.0, "x": 1275, "y": 906, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "idle"},
                    {"t": t_pat - 0.35, "x": 1220, "y": 906, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "dash"},
                    {"t": t_pat, "x": 990, "y": 910, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "patAction", "emote": "exclaim", "ease": "outBack"},
                    {"t": t_panic, "x": 1150, "y": 910, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "hopWalk", "emote": "exclaim"},
                    {"t": d2, "x": 1260, "y": 912, "scale": sc_scale("qianhuhu", 1.05), "z": 1.0, "flip": False, "action": "idle", "emote": "question"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 03: 沙发角的秘密“星光来电”
    # (CANON REDLINE: xiaomaodou_calling holds UNIQUE NON-GLOWING transparent drop,
    #  NO second pendant on chest, ZERO glow/sparkles near pendant!)
    # =========================================================================
    s03 = sc_map["S03"]
    d3 = s03["duration"]
    t_phone = cue_local("S03", "phone_lift", lt("S03", "S03_02", -0.35))
    t_glance = lt("S03", "S03_03", 1.2)
    scenes_out.append({
        "id": "S03",
        "start": s03["start"],
        "end": s03["end"],
        "transitionIn": 0.55,
        "sky3d": {"mode": 0, "starBright": 0.1},
        "bg": "bg_living_blackout",
        "bgZ": 0.60,
        "bgOverscan": 1.24,
        "fgStyle": "cozyRoom",
        "rain": 0.45,
        "rainBehindActors": False,
        "rainClip": {"x": 1000, "y": 100, "w": 560, "h": 560},
        "blackout": 0.56,
        "moonWindow": {"x": 640, "y": 540, "radius": 680, "strength": 0.88},
        "warmTint": -0.32,
        "vignette": 0.46,
        "camera": [
            {"t": 0.0, "x": -130, "y": 24, "scale": 1.14},
            {"t": t_phone, "x": -190, "y": 18, "scale": 1.24, "ease": "inOutCubic"},
            {"t": d3, "x": -210, "y": 12, "scale": 1.32, "ease": "inOutQuad"}
        ],
        "actors": [
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou_crying",
                "keyframes": [
                    # Facing slight-right (flip=True) toward the living room while hiding by the left sofa corner!
                    {"t": 0.0, "x": 750, "y": 918, "scale": sc_scale("xiaomaodou_crying", 1.06), "z": 1.0, "flip": True, "pose": "xiaomaodou_crying", "action": "miniWalk"},
                    {"t": 1.5, "x": 610, "y": 922, "scale": sc_scale("xiaomaodou_crying", 1.06), "z": 1.0, "flip": True, "pose": "xiaomaodou_crying", "action": "crying", "ease": "outCubic"},
                    {"t": t_phone - 0.15, "x": 610, "y": 922, "scale": sc_scale("xiaomaodou_calling", 1.08), "z": 1.0, "flip": True, "pose": "xiaomaodou_calling", "action": "phoneAct"},
                    {"t": t_glance, "x": 620, "y": 922, "scale": sc_scale("xiaomaodou_calling", 1.08), "z": 1.0, "flip": True, "pose": "xiaomaodou_calling", "action": "phoneAct"},
                    {"t": d3, "x": 616, "y": 922, "scale": sc_scale("xiaomaodou_calling", 1.08), "z": 1.0, "flip": True, "pose": "xiaomaodou_calling", "action": "phoneAct"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 04: 爷爷奶奶的温柔接戏 (Boboge + Beibeiji play along -> warm flashlight clicks on!)
    # =========================================================================
    s04 = sc_map["S04"]
    d4 = s04["duration"]
    t_gflash = cue_local("S04", "grandpa_flashlight", lt("S04", "S04_02"))
    t_md_run = lt("S04", "S04_03", -0.35)
    scenes_out.append({
        "id": "S04",
        "start": s04["start"],
        "end": s04["end"],
        "transitionIn": 0.55,
        "sky3d": {"mode": 0, "starBright": 0.12},
        "bg": "bg_living_blackout",
        "bgZ": 0.62,
        "bgOverscan": 1.18,
        "fgStyle": "cozyRoom",
        "rain": 0.38,
        "rainClip": {"x": 1100, "y": 0, "w": 820, "h": 440},
        "blackout": [
            {"t": 0.0, "v": 0.65},
            {"t": t_gflash, "v": 0.65},
            {"t": t_gflash + 0.35, "v": 0.42, "ease": "outCubic"},
            {"t": d4, "v": 0.38}
        ],
        "moonWindow": {"x": 1220, "y": 480, "radius": 680, "strength": 0.72},
        "lanterns": [
            {
                "x": 1180, "y": 730, "radius": 480,
                "intensity": [{"t": 0.0, "v": 0.0}, {"t": t_gflash, "v": 0.0}, {"t": t_gflash + 0.3, "v": 0.92, "ease": "outCubic"}]
            }
        ],
        "warmTint": [{"t": 0.0, "v": -0.25}, {"t": t_gflash + 0.5, "v": 0.15}],
        "vignette": 0.40,
        "camera": [
            {"t": 0.0, "x": -110, "y": 12, "scale": 1.12},
            {"t": 2.2, "x": 85, "y": 4, "scale": 1.07, "ease": "inOutCubic"},
            {"t": t_md_run, "x": 35, "y": 8, "scale": 1.05, "ease": "inOutQuad"},
            {"t": d4, "x": 65, "y": 4, "scale": 1.08, "ease": "inOutCubic"}
        ],
        "actors": [
            {
                "id": "boboge", "defaultPose": "boboge",
                "keyframes": [
                    {"t": 0.0, "x": 1150, "y": 910, "scale": sc_scale("boboge", 1.02), "z": 0.96, "flip": True, "action": "idle"},
                    {"t": lt("S04", "S04_01"), "x": 1140, "y": 910, "scale": sc_scale("boboge", 1.02), "z": 0.96, "flip": True, "action": "idle", "emote": "heart"},
                    {"t": d4, "x": 1140, "y": 910, "scale": sc_scale("boboge", 1.02), "z": 0.96, "flip": True, "action": "idle"}
                ]
            },
            {
                "id": "beibeiji", "defaultPose": "beibeiji",
                "keyframes": [
                    {"t": 0.0, "x": 1390, "y": 912, "scale": sc_scale("beibeiji", 1.02), "z": 0.98, "flip": True, "action": "idle"},
                    {"t": t_gflash, "x": 1355, "y": 912, "scale": sc_scale("beibeiji", 1.02), "z": 0.98, "flip": True, "action": "miniWalk", "emote": "heart"},
                    {"t": d4, "x": 1350, "y": 912, "scale": sc_scale("beibeiji", 1.02), "z": 0.98, "flip": True, "action": "idle", "emote": "heart"}
                ]
            },
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou_calling",
                "keyframes": [
                    {"t": 0.0, "x": 470, "y": 920, "scale": sc_scale("xiaomaodou_calling", 1.04), "z": 1.02, "flip": True, "pose": "xiaomaodou_calling", "action": "phoneAct"},
                    {"t": t_gflash + 0.4, "x": 495, "y": 920, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.02, "flip": True, "pose": "xiaomaodou", "action": "idle", "emote": "exclaim"},
                    {"t": t_md_run, "x": 510, "y": 920, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.02, "flip": True, "pose": "xiaomaodou", "action": "hopWalk"},
                    {"t": lt("S04", "S04_03", 1.6), "x": 915, "y": 918, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.02, "flip": True, "pose": "xiaomaodou", "action": "cheer", "emote": "heart", "ease": "outCubic"},
                    {"t": d4, "x": 935, "y": 918, "scale": sc_scale("xiaomaodou", 1.04), "z": 1.02, "flip": True, "pose": "xiaomaodou", "action": "idle"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 05: 小太阳爸爸一键揽全活 (1st Warm Camp Lantern lights up the stage!)
    # =========================================================================
    s05 = sc_map["S05"]
    d5 = s05["duration"]
    t_l1 = cue_local("S05", "lantern_1", lt("S05", "S05_01"))
    t_ex = lt("S05", "S05_02")
    t_tease = lt("S05", "S05_03")
    scenes_out.append({
        "id": "S05",
        "start": s05["start"],
        "end": s05["end"],
        "transitionIn": 0.4,
        "sky3d": {"mode": 0, "starBright": 0.1},
        "bg": "bg_living_blackout",
        "bgZ": 0.62,
        "bgOverscan": 1.18,
        "fgStyle": "cozyRoom",
        "rain": 0.35,
        "rainClip": {"x": 1150, "y": 0, "w": 770, "h": 420},
        "blackout": [
            {"t": 0.0, "v": 0.56},
            {"t": t_l1 + 0.5, "v": 0.34, "ease": "outCubic"},
            {"t": d5, "v": 0.32}
        ],
        "lanterns": [
            {
                "x": [{"t": 0.0, "v": 260}, {"t": t_l1 + 1.4, "v": 900, "ease": "outCubic"}, {"t": t_ex + 2.5, "v": 980}],
                "y": [{"t": 0.0, "v": 720}, {"t": d5, "v": 700}],
                "radius": 620,
                "intensity": [{"t": 0.0, "v": 0.5}, {"t": t_l1 + 0.25, "v": 1.05}]
            }
        ],
        "warmTint": 0.22,
        "vignette": 0.36,
        "camera": [
            {"t": 0.0, "x": -90, "y": 8, "scale": 1.04},
            {"t": t_ex, "x": 10, "y": 0, "scale": 1.08, "ease": "inOutCubic"},
            {"t": t_tease, "x": 70, "y": 4, "scale": 1.10, "ease": "inOutQuad"},
            {"t": d5, "x": 45, "y": 4, "scale": 1.08}
        ],
        "actors": [
            {
                "id": "wangbaobao", "defaultPose": "wangbaobao_lantern",
                "keyframes": [
                    {"t": 0.0, "x": 160, "y": 904, "scale": sc_scale("wangbaobao_lantern", 1.05), "z": 1.02, "flip": False, "pose": "wangbaobao_lantern", "action": "hopWalk"},
                    {"t": t_l1 + 1.4, "x": 860, "y": 904, "scale": sc_scale("wangbaobao_lantern", 1.05), "z": 1.02, "flip": False, "pose": "wangbaobao_lantern", "action": "cheer", "emote": "sparkle", "ease": "outBack"},
                    {"t": t_ex, "x": 910, "y": 904, "scale": sc_scale("wangbaobao_lantern", 1.05), "z": 1.02, "flip": False, "pose": "wangbaobao_lantern", "action": "cheer", "emote": "music"},
                    {"t": t_tease, "x": 880, "y": 908, "scale": sc_scale("wangbaobao_lantern", 1.05), "z": 1.02, "flip": False, "pose": "wangbaobao_lantern", "action": "proud"},
                    {"t": d5, "x": 880, "y": 908, "scale": sc_scale("wangbaobao_lantern", 1.05), "z": 1.02, "flip": False, "pose": "wangbaobao_lantern", "action": "idle"}
                ]
            },
            {
                "id": "xiaoxiaopa", "defaultPose": "xiaoxiaopa",
                "keyframes": [
                    {"t": 0.0, "x": 410, "y": 922, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.97, "flip": False, "action": "idle"},
                    {"t": t_ex, "x": 445, "y": 922, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.97, "flip": False, "action": "miniWalk"},
                    {"t": d5, "x": 455, "y": 922, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 0.97, "flip": False, "action": "idle"}
                ]
            },
            {
                "id": "qianhuhu", "defaultPose": "qianhuhu",
                "keyframes": [
                    {"t": 0.0, "x": 1440, "y": 912, "scale": sc_scale("qianhuhu", 1.04), "z": 0.99, "flip": False, "action": "idle"},
                    {"t": t_tease - 0.2, "x": 1365, "y": 912, "scale": sc_scale("qianhuhu", 1.04), "z": 0.99, "flip": False, "action": "hopWalk", "emote": "question"},
                    {"t": d5, "x": 1350, "y": 912, "scale": sc_scale("qianhuhu", 1.04), "z": 0.99, "flip": False, "action": "idle", "emote": "sweat"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 06: puffin 一翅点停·干脆分工 (puffin glides in smoothly -> Wang Baobao sheepish!)
    # =========================================================================
    s06 = sc_map["S06"]
    d6 = s06["duration"]
    t_stop = cue_local("S06", "puffin_stop", lt("S06", "S06_01"))
    t_sheep = lt("S06", "S06_02", -0.25)
    t_plan = lt("S06", "S06_03", -0.2)
    t_chorus = lt("S06", "S06_04", -0.15)
    scenes_out.append({
        "id": "S06",
        "start": s06["start"],
        "end": s06["end"],
        "transitionIn": 0.25,
        "sky3d": {"mode": 0, "starBright": 0.14},
        "bg": "bg_living_blackout",
        "bgZ": 0.62,
        "bgOverscan": 1.18,
        "fgStyle": "cozyRoom",
        "rain": 0.30,
        "rainClip": {"x": 1180, "y": 0, "w": 740, "h": 400},
        "blackout": 0.32,
        "moonWindow": {"x": 1520, "y": 350, "radius": 620, "strength": 0.72},
        "lanterns": [
            {"x": 840, "y": 760, "radius": 580, "intensity": 0.95}
        ],
        "warmTint": 0.14,
        "vignette": 0.36,
        "camera": [
            {"t": 0.0, "x": 45, "y": 4, "scale": 1.08},
            {"t": t_stop + 0.4, "x": 20, "y": -6, "scale": 1.14, "ease": "outBack"},
            {"t": t_plan, "x": 0, "y": 2, "scale": 1.02, "ease": "inOutCubic"},
            {"t": d6, "x": 0, "y": 0, "scale": 1.04}
        ],
        "actors": [
            {
                "id": "wangbaobao", "defaultPose": "wangbaobao_lantern",
                "keyframes": [
                    {"t": 0.0, "x": 815, "y": 904, "scale": sc_scale("wangbaobao_lantern", 1.04), "z": 0.98, "flip": False, "pose": "wangbaobao_lantern", "action": "proud"},
                    {"t": t_stop + 0.15, "x": 790, "y": 908, "scale": sc_scale("wangbaobao_sheepish", 1.04), "z": 0.98, "flip": False, "pose": "wangbaobao_sheepish", "action": "sheepish", "emote": "sweat", "ease": "outCubic"},
                    {"t": t_plan, "x": 775, "y": 908, "scale": sc_scale("wangbaobao_sheepish", 1.04), "z": 0.98, "flip": False, "pose": "wangbaobao_sheepish", "action": "idle"},
                    {"t": t_chorus, "x": 775, "y": 904, "scale": sc_scale("wangbaobao_lantern", 1.04), "z": 0.98, "flip": False, "pose": "wangbaobao_lantern", "action": "cheer"},
                    {"t": d6, "x": 775, "y": 904, "scale": sc_scale("wangbaobao_lantern", 1.04), "z": 0.98, "flip": False, "pose": "wangbaobao_lantern", "action": "idle"}
                ]
            },
            {
                "id": "puffin", "defaultPose": "puffin_command",
                "keyframes": [
                    {"t": 0.0, "x": 1760, "y": 908, "scale": sc_scale("puffin_command", 1.06), "z": 1.03, "flip": True, "pose": "puffin_command", "action": "dash"},
                    {"t": t_stop + 0.1, "x": 1115, "y": 908, "scale": sc_scale("puffin_command", 1.06), "z": 1.03, "flip": True, "pose": "puffin_command", "action": "command", "emote": "exclaim", "ease": "outCubic"},
                    {"t": t_plan, "x": 1125, "y": 908, "scale": sc_scale("puffin_command", 1.06), "z": 1.03, "flip": False, "pose": "puffin_command", "action": "command"},
                    {"t": d6, "x": 1125, "y": 908, "scale": sc_scale("puffin_command", 1.06), "z": 1.03, "flip": False, "pose": "puffin_command", "action": "idle"}
                ]
            },
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou",
                "keyframes": [
                    {"t": 0.0, "x": 495, "y": 920, "scale": sc_scale("xiaomaodou", 1.0), "z": 1.0, "flip": False, "action": "idle"},
                    {"t": t_chorus, "x": 510, "y": 920, "scale": sc_scale("xiaomaodou", 1.0), "z": 1.0, "flip": False, "action": "cheer", "emote": "exclaim"},
                    {"t": d6, "x": 530, "y": 920, "scale": sc_scale("xiaomaodou", 1.0), "z": 1.0, "flip": False, "action": "hopWalk"}
                ]
            },
            {
                "id": "xiaoxiaopa", "defaultPose": "xiaoxiaopa",
                "keyframes": [
                    {"t": 0.0, "x": 280, "y": 926, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 1.01, "flip": False, "action": "idle"},
                    {"t": t_chorus, "x": 295, "y": 926, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 1.01, "flip": False, "action": "cheer", "emote": "sparkle"},
                    {"t": d6, "x": 310, "y": 926, "scale": sc_scale("xiaoxiaopa", 1.02), "z": 1.01, "flip": False, "action": "miniWalk"}
                ]
            },
            {
                "id": "qianhuhu", "defaultPose": "qianhuhu",
                "keyframes": [
                    {"t": 0.0, "x": 1525, "y": 914, "scale": sc_scale("qianhuhu", 1.02), "z": 0.99, "flip": False, "action": "idle"},
                    {"t": t_chorus, "x": 1490, "y": 914, "scale": sc_scale("qianhuhu", 1.02), "z": 0.99, "flip": False, "action": "hopWalk"},
                    {"t": d6, "x": 1475, "y": 914, "scale": sc_scale("qianhuhu", 1.02), "z": 0.99, "flip": False, "action": "idle"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 07: 手电光锥里的算盘珠与真相 (Volumetric Sweeping Flashlight + Beads + Medallion!)
    # =========================================================================
    s07 = sc_map["S07"]
    d7 = s07["duration"]
    t_beads = cue_local("S07", "bead_pickup", lt("S07", "S07_01"))
    t_found = cue_local("S07", "medallion_found", lt("S07", "S07_03"))
    t_realize = lt("S07", "S07_04")
    scenes_out.append({
        "id": "S07",
        "start": s07["start"],
        "end": s07["end"],
        "transitionIn": 0.45,
        "sky3d": {"mode": 0, "starBright": 0.15},
        "bg": "bg_bank_counter",
        "bgZ": 0.62,
        "bgOverscan": 1.20,
        "fgStyle": "bankRoom",
        "blackout": 0.80,
        "lanterns": [
            {
                "x": [{"t": 0.0, "v": 440}, {"t": t_found, "v": 750, "ease": "inOutCubic"}, {"t": d7, "v": 780}],
                "y": 780,
                "radius": 410,
                "intensity": 0.34
            }
        ],
        "warmTint": -0.18,
        "vignette": 0.46,
        "camera": [
            {"t": 0.0, "x": -95, "y": 24, "scale": 1.04},
            {"t": t_beads + 2.5, "x": -10, "y": 28, "scale": 1.09, "ease": "inOutQuad"},
            {"t": t_found + 0.5, "x": 85, "y": 38, "scale": 1.24, "ease": "inOutCubic"},
            {"t": t_realize, "x": 40, "y": 20, "scale": 1.15, "ease": "inOutQuad"},
            {"t": d7, "x": 30, "y": 18, "scale": 1.14}
        ],
        "flashlight": {
            "active": 1,
            "ox": [
                {"t": 0.0, "v": 520},
                {"t": t_beads + 2.5, "v": 720, "ease": "inOutQuad"},
                {"t": t_found, "v": 790, "ease": "inOutCubic"},
                {"t": d7, "v": 805}
            ],
            "oy": [
                {"t": 0.0, "v": 760},
                {"t": t_found, "v": 768},
                {"t": d7, "v": 768}
            ],
            "tx": [
                {"t": 0.0, "v": 820},
                {"t": t_beads + 1.4, "v": 1240, "ease": "inOutQuad"},
                {"t": t_beads + 3.8, "v": 940, "ease": "inOutQuad"},
                # Locks right onto the REAL knitted cushion tucked under the bank desk (x=1085, y=855)!
                {"t": t_found - 0.2, "v": 1085, "ease": "inOutCubic"},
                {"t": d7, "v": 1085}
            ],
            "ty": [
                {"t": 0.0, "v": 895},
                {"t": t_beads + 1.4, "v": 910},
                {"t": t_found - 0.2, "v": 855},
                {"t": d7, "v": 855}
            ],
            "spread": 0.28,
            "poolRadius": 230
        },
        # Pre-settled abacus beads on the floor right in front of the bank desk!
        "abacusBeads": {
            "startT": -3.6,
            "count": 12,
            "originX": 1040,
            "originY": 720,
            "floorY": 935,
            "biasX": -20
        },
        # Gold medallion tucked right beside the real knitted cushion under the counter in bg_bank_counter!
        "goldMedallion": {
            "x": 1085,
            "y": 855,
            "z": 1.03,
            "radius": 24
        },
        "actors": [
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou",
                "keyframes": [
                    {"t": 0.0, "x": 455, "y": 920, "scale": sc_scale("xiaomaodou", 1.05), "z": 1.02, "flip": True, "action": "hopWalk"},
                    {"t": t_beads + 2.5, "x": 710, "y": 922, "scale": sc_scale("xiaomaodou", 1.05), "z": 1.02, "flip": True, "action": "miniWalk", "ease": "inOutQuad"},
                    {"t": t_found, "x": 815, "y": 922, "scale": sc_scale("xiaomaodou", 1.05), "z": 1.02, "flip": True, "action": "cheer", "emote": "exclaim", "ease": "outBack"},
                    {"t": d7, "x": 835, "y": 922, "scale": sc_scale("xiaomaodou", 1.05), "z": 1.02, "flip": True, "action": "idle"}
                ]
            },
            {
                "id": "qianhuhu", "defaultPose": "qianhuhu",
                "keyframes": [
                    {"t": 0.0, "x": 270, "y": 915, "scale": sc_scale("qianhuhu", 1.04), "z": 0.99, "flip": False, "action": "miniWalk"},
                    {"t": t_beads + 2.5, "x": 510, "y": 916, "scale": sc_scale("qianhuhu", 1.04), "z": 0.99, "flip": False, "action": "idle"},
                    {"t": t_found + 0.5, "x": 630, "y": 916, "scale": sc_scale("qianhuhu", 1.04), "z": 0.99, "flip": False, "action": "hopWalk", "emote": "exclaim"},
                    {"t": t_realize, "x": 665, "y": 916, "scale": sc_scale("qianhuhu", 1.04), "z": 0.99, "flip": False, "action": "idle", "emote": "heart"},
                    {"t": d7, "x": 675, "y": 916, "scale": sc_scale("qianhuhu", 1.04), "z": 0.99, "flip": False, "action": "idle"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 08: 金丝带系暖灯·好朋友和好 (Qiantiger -> qianhuhu_ribbon + 2nd Warm Lantern!)
    # =========================================================================
    s08 = sc_map["S08"]
    d8 = s08["duration"]
    t_rib = lt("S08", "S08_02", -0.25)
    t_l2 = cue_local("S08", "lantern_2", lt("S08", "S08_03"))
    t_yay = lt("S08", "S08_04")
    scenes_out.append({
        "id": "S08",
        "start": s08["start"],
        "end": s08["end"],
        "transitionIn": 0.4,
        "sky3d": {"mode": 0, "starBright": 0.16},
        "bg": "bg_bank_counter",
        "bgZ": 0.62,
        "bgOverscan": 1.18,
        "fgStyle": "bankRoom",
        "blackout": [
            {"t": 0.0, "v": 0.58},
            {"t": t_l2, "v": 0.52},
            {"t": t_l2 + 0.45, "v": 0.16, "ease": "outCubic"},
            {"t": d8, "v": 0.14}
        ],
        "lanterns": [
            {
                "x": 1165, "y": 805, "radius": 640,
                "intensity": [
                    {"t": 0.0, "v": 0.25},
                    {"t": t_l2, "v": 0.30},
                    {"t": t_l2 + 0.4, "v": 1.05, "ease": "outBack"}
                ]
            }
        ],
        "warmTint": [{"t": 0.0, "v": 0.0}, {"t": t_l2 + 0.5, "v": 0.34}],
        "vignette": 0.34,
        "camera": [
            {"t": 0.0, "x": 0, "y": 14, "scale": 1.12},
            {"t": t_l2, "x": 15, "y": 6, "scale": 1.16, "ease": "inOutCubic"},
            {"t": d8, "x": 0, "y": 0, "scale": 1.08, "ease": "inOutQuad"}
        ],
        "actors": [
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou",
                "keyframes": [
                    {"t": 0.0, "x": 745, "y": 918, "scale": sc_scale("xiaomaodou", 1.07), "z": 1.02, "flip": True, "action": "miniWalk"},
                    {"t": t_rib, "x": 785, "y": 918, "scale": sc_scale("xiaomaodou", 1.07), "z": 1.02, "flip": True, "action": "idle"},
                    {"t": t_yay, "x": 810, "y": 918, "scale": sc_scale("xiaomaodou", 1.07), "z": 1.02, "flip": True, "action": "cheer", "emote": "heart"},
                    {"t": d8, "x": 825, "y": 918, "scale": sc_scale("xiaomaodou", 1.07), "z": 1.02, "flip": True, "action": "idle", "emote": "heart"}
                ]
            },
            {
                "id": "qianhuhu", "defaultPose": "qianhuhu",
                "keyframes": [
                    {"t": 0.0, "x": 1190, "y": 914, "scale": sc_scale("qianhuhu", 1.07), "z": 1.0, "flip": False, "pose": "qianhuhu", "action": "idle"},
                    {"t": t_rib, "x": 1150, "y": 914, "scale": sc_scale("qianhuhu_ribbon", 1.08), "z": 1.0, "flip": False, "pose": "qianhuhu_ribbon", "action": "proud", "emote": "sparkle", "ease": "outBack"},
                    {"t": t_l2, "x": 1110, "y": 914, "scale": sc_scale("qianhuhu_ribbon", 1.08), "z": 1.0, "flip": False, "pose": "qianhuhu_ribbon", "action": "cheer", "emote": "sparkle"},
                    {"t": t_yay, "x": 1115, "y": 914, "scale": sc_scale("qianhuhu_ribbon", 1.08), "z": 1.0, "flip": False, "pose": "qianhuhu_ribbon", "action": "proud", "emote": "heart"},
                    {"t": d8, "x": 1115, "y": 914, "scale": sc_scale("qianhuhu_ribbon", 1.08), "z": 1.0, "flip": False, "pose": "qianhuhu_ribbon", "action": "idle"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 09: 闻香寻页与暖身桂花陈皮茶 (Herbal Window + Tea Steam & Aroma Ribbons!)
    # =========================================================================
    s09 = sc_map["S09"]
    d9 = s09["duration"]
    t_tea = cue_local("S09", "tea_pour", lt("S09", "S09_03"))
    t_bobo_tea = lt("S09", "S09_04")
    scenes_out.append({
        "id": "S09",
        "start": s09["start"],
        "end": s09["end"],
        "transitionIn": 0.5,
        "sky3d": {"mode": 0, "starBright": 0.25},
        "bg": "bg_herbal_window",
        "bgZ": 0.62,
        "bgOverscan": 1.18,
        "fgStyle": "cozyRoom",
        "rain": [{"t": 0.0, "v": 0.30}, {"t": d9, "v": 0.10}],
        "rainClip": {"x": 200, "y": 0, "w": 1380, "h": 620},
        "blackout": 0.16,
        "lanterns": [
            {"x": 1185, "y": 575, "radius": 580, "intensity": 0.92}
        ],
        "teaSteam": {
            "active": [{"t": 0.0, "v": 0.55}, {"t": t_tea - 0.1, "v": 0.55}, {"t": t_tea + 0.3, "v": 1.0}],
            "x": [{"t": 0.0, "v": 1185}, {"t": t_tea - 0.15, "v": 1185}, {"t": t_tea, "v": 895}, {"t": d9, "v": 1020, "ease": "inOutQuad"}],
            "y": [{"t": 0.0, "v": 490}, {"t": t_tea - 0.15, "v": 490}, {"t": t_tea, "v": 770}, {"t": d9, "v": 770}],
            "z": 1.06
        },
        "warmTint": 0.32,
        "vignette": 0.32,
        "camera": [
            {"t": 0.0, "x": -95, "y": 10, "scale": 1.08},
            {"t": t_tea, "x": 20, "y": 4, "scale": 1.12, "ease": "inOutCubic"},
            {"t": d9, "x": 65, "y": 2, "scale": 1.08, "ease": "inOutQuad"}
        ],
        "actors": [
            {
                "id": "xiaoxiaopa", "defaultPose": "xiaoxiaopa",
                "keyframes": [
                    {"t": 0.0, "x": 450, "y": 938, "scale": sc_scale("xiaoxiaopa", 1.08), "z": 1.03, "flip": True, "pose": "xiaoxiaopa", "action": "miniWalk", "emote": "music"},
                    {"t": lt("S09", "S09_02"), "x": 765, "y": 938, "scale": sc_scale("xiaoxiaopa", 1.08), "z": 1.03, "flip": True, "pose": "xiaoxiaopa", "action": "idle", "emote": "sparkle", "ease": "outCubic"},
                    {"t": t_tea - 0.15, "x": 835, "y": 938, "scale": sc_scale("xiaoxiaopa_tea", 1.09), "z": 1.03, "flip": True, "pose": "xiaoxiaopa_tea", "action": "miniWalk", "emote": "heart"},
                    {"t": t_bobo_tea, "x": 965, "y": 938, "scale": sc_scale("xiaoxiaopa_tea", 1.09), "z": 1.03, "flip": True, "pose": "xiaoxiaopa_tea", "action": "idle", "emote": "heart"},
                    {"t": d9, "x": 975, "y": 938, "scale": sc_scale("xiaoxiaopa_tea", 1.09), "z": 1.03, "flip": True, "pose": "xiaoxiaopa_tea", "action": "idle"}
                ]
            },
            {
                "id": "boboge", "defaultPose": "boboge",
                "keyframes": [
                    {"t": 0.0, "x": 1280, "y": 912, "scale": sc_scale("boboge", 1.02), "z": 0.97, "flip": True, "action": "idle"},
                    {"t": t_bobo_tea, "x": 1245, "y": 912, "scale": sc_scale("boboge", 1.02), "z": 0.97, "flip": True, "action": "cheer", "emote": "sparkle"},
                    {"t": d9, "x": 1245, "y": 912, "scale": sc_scale("boboge", 1.02), "z": 0.97, "flip": True, "action": "idle"}
                ]
            },
            {
                "id": "beibeiji", "defaultPose": "beibeiji",
                "keyframes": [
                    {"t": 0.0, "x": 1500, "y": 914, "scale": sc_scale("beibeiji", 1.02), "z": 0.98, "flip": True, "action": "idle"},
                    {"t": lt("S09", "S09_02"), "x": 1460, "y": 914, "scale": sc_scale("beibeiji", 1.02), "z": 0.98, "flip": True, "action": "miniWalk", "emote": "heart"},
                    {"t": d9, "x": 1460, "y": 914, "scale": sc_scale("beibeiji", 1.02), "z": 0.98, "flip": True, "action": "idle"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 10: 推开阁楼天窗·停电换来星海 (All 7 Family Members + Skylight Reveal!)
    # =========================================================================
    s10 = sc_map["S10"]
    d10 = s10["duration"]
    t_open = cue_local("S10", "skylight_open", lt("S10", "S10_02", -0.8))
    scenes_out.append({
        "id": "S10",
        "start": s10["start"],
        "end": s10["end"],
        "transitionIn": 0.6,
        "sky3d": {
            "mode": 1,
            "starBright": [{"t": 0.0, "v": 0.3}, {"t": t_open, "v": 0.4}, {"t": t_open + 1.5, "v": 1.35, "ease": "outCubic"}],
            "warmGlow": 0.65
        },
        "bg": "bg_attic_skylight",
        "bgZ": 0.60,
        "bgOverscan": 1.18,
        "fgStyle": "atticEaves",
        "rain": [{"t": 0.0, "v": 0.12}, {"t": max(1.0, t_open - 1.2), "v": 0.0}],
        "blackout": [{"t": 0.0, "v": 0.34}, {"t": t_open + 1.2, "v": 0.14, "ease": "outCubic"}],
        "skylightRays": [
            {"t": 0.0, "v": 0.12},
            {"t": t_open, "v": 0.15},
            {"t": t_open + 1.4, "v": 0.95, "ease": "outCubic"}
        ],
        "lanterns": [
            {"x": 450, "y": 820, "radius": 380, "intensity": 0.80},
            {"x": 1085, "y": 760, "radius": 460, "intensity": 0.90},
            {"x": 1350, "y": 830, "radius": 380, "intensity": 0.78}
        ],
        "teaSteam": {"active": 1, "x": 770, "y": 815, "z": 1.05},
        "warmTint": 0.15,
        "vignette": 0.32,
        "camera": [
            {"t": 0.0, "x": 0, "y": 38, "scale": 1.18},
            {"t": t_open, "x": 0, "y": 24, "scale": 1.14, "ease": "inOutQuad"},
            {"t": t_open + 2.2, "x": 0, "y": -18, "scale": 1.00, "ease": "outCubic"},
            {"t": d10, "x": 0, "y": -24, "scale": 1.02}
        ],
        "actors": [
            {
                "id": "boboge_beibeiji", "rmsId": "boboge", "defaultPose": "boboge_beibeiji_warm",
                "keyframes": [
                    {"t": 0.0, "x": 440, "y": 878, "scale": sc_scale("boboge_beibeiji_warm", 0.94), "z": 0.92, "flip": False, "action": "miniWalk"},
                    {"t": t_open, "x": 495, "y": 876, "scale": sc_scale("boboge_beibeiji_warm", 0.94), "z": 0.92, "flip": False, "action": "stargaze", "emote": "heart"},
                    {"t": d10, "x": 505, "y": 876, "scale": sc_scale("boboge_beibeiji_warm", 0.94), "z": 0.92, "flip": False, "action": "stargaze"}
                ]
            },
            {
                "id": "wangbaobao", "defaultPose": "wangbaobao_lantern",
                "keyframes": [
                    {"t": 0.0, "x": 1095, "y": 864, "scale": sc_scale("wangbaobao_lantern", 0.96), "z": 0.92, "flip": False, "action": "hopWalk"},
                    {"t": t_open, "x": 1070, "y": 864, "scale": sc_scale("wangbaobao_lantern", 0.96), "z": 0.92, "flip": False, "action": "cheer", "emote": "sparkle"},
                    {"t": d10, "x": 1070, "y": 864, "scale": sc_scale("wangbaobao_lantern", 0.96), "z": 0.92, "flip": False, "action": "stargaze"}
                ]
            },
            {
                "id": "puffin", "defaultPose": "puffin",
                "keyframes": [
                    {"t": 0.0, "x": 1525, "y": 886, "scale": sc_scale("puffin", 0.96), "z": 0.94, "flip": True, "action": "hopWalk"},
                    {"t": lt("S10", "S10_01"), "x": 1475, "y": 886, "scale": sc_scale("puffin", 0.96), "z": 0.94, "flip": True, "action": "command", "emote": "exclaim"},
                    {"t": t_open + 0.4, "x": 1460, "y": 886, "scale": sc_scale("puffin", 0.96), "z": 0.94, "flip": True, "action": "stargaze"},
                    {"t": d10, "x": 1460, "y": 886, "scale": sc_scale("puffin", 0.96), "z": 0.94, "flip": True, "action": "stargaze"}
                ]
            },
            {
                "id": "xiaoxiaopa", "defaultPose": "xiaoxiaopa_tea",
                "keyframes": [
                    {"t": 0.0, "x": 665, "y": 942, "scale": sc_scale("xiaoxiaopa_tea", 0.95), "z": 1.03, "flip": True, "action": "miniWalk"},
                    {"t": t_open, "x": 715, "y": 942, "scale": sc_scale("xiaoxiaopa_tea", 0.95), "z": 1.03, "flip": True, "action": "stargaze"},
                    {"t": d10, "x": 725, "y": 942, "scale": sc_scale("xiaoxiaopa_tea", 0.95), "z": 1.03, "flip": True, "action": "stargaze"}
                ]
            },
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou",
                "keyframes": [
                    {"t": 0.0, "x": 870, "y": 942, "scale": sc_scale("xiaomaodou", 0.95), "z": 1.04, "flip": False, "action": "hopWalk"},
                    {"t": t_open, "x": 910, "y": 942, "scale": sc_scale("xiaomaodou", 0.95), "z": 1.04, "flip": False, "action": "stargaze"},
                    {"t": d10, "x": 920, "y": 942, "scale": sc_scale("xiaomaodou", 0.95), "z": 1.04, "flip": False, "action": "stargaze"}
                ]
            },
            {
                "id": "qianhuhu", "defaultPose": "qianhuhu_ribbon",
                "keyframes": [
                    {"t": 0.0, "x": 1350, "y": 942, "scale": sc_scale("qianhuhu_ribbon", 0.95), "z": 1.03, "flip": False, "action": "hopWalk"},
                    {"t": t_open, "x": 1275, "y": 942, "scale": sc_scale("qianhuhu_ribbon", 0.95), "z": 1.03, "flip": False, "action": "cheer", "emote": "sparkle"},
                    {"t": d10, "x": 1265, "y": 942, "scale": sc_scale("qianhuhu_ribbon", 0.95), "z": 1.03, "flip": False, "action": "stargaze", "emote": "sparkle"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 11: “我刚才其实是演的啦” (Warm Seven-Member Huddle — ZERO Glow on Pendant!)
    # =========================================================================
    s11 = sc_map["S11"]
    d11 = s11["duration"]
    t_grandma = lt("S11", "S11_02")
    t_huddle = lt("S11", "S11_03", -0.25)
    scenes_out.append({
        "id": "S11",
        "start": s11["start"],
        "end": s11["end"],
        "transitionIn": 0.45,
        "sky3d": {"mode": 1, "starBright": 1.35, "warmGlow": 0.72},
        "bg": "bg_attic_skylight",
        "bgZ": 0.60,
        "bgOverscan": 1.20,
        "fgStyle": "atticEaves",
        "blackout": 0.14,
        "skylightRays": 0.95,
        "lanterns": [
            {"x": 495, "y": 820, "radius": 380, "intensity": 0.80},
            {"x": 1075, "y": 760, "radius": 520, "intensity": 1.00},
            {"x": 1310, "y": 830, "radius": 380, "intensity": 0.78}
        ],
        "teaSteam": {"active": 1, "x": 790, "y": 815, "z": 1.05},
        "warmTint": 0.22,
        "vignette": 0.30,
        "camera": [
            {"t": 0.0, "x": 0, "y": 10, "scale": 1.06},
            {"t": lt("S11", "S11_01", 1.8), "x": -18, "y": 24, "scale": 1.20, "ease": "inOutCubic"},
            {"t": t_grandma, "x": -8, "y": 12, "scale": 1.10, "ease": "inOutCubic"},
            {"t": t_huddle + 1.4, "x": 0, "y": 0, "scale": 1.03, "ease": "outCubic"},
            {"t": d11, "x": 0, "y": -14, "scale": 1.02}
        ],
        "actors": [
            {
                "id": "boboge_beibeiji", "rmsId": "beibeiji", "defaultPose": "boboge_beibeiji_warm",
                "keyframes": [
                    {"t": 0.0, "x": 515, "y": 876, "scale": sc_scale("boboge_beibeiji_warm", 0.94), "z": 0.92, "flip": False, "action": "stargaze"},
                    {"t": t_grandma, "x": 545, "y": 876, "scale": sc_scale("boboge_beibeiji_warm", 0.94), "z": 0.92, "flip": False, "action": "idle", "emote": "heart"},
                    {"t": t_huddle + 1.2, "x": 590, "y": 880, "scale": sc_scale("boboge_beibeiji_warm", 0.94), "z": 0.92, "flip": False, "action": "cheer", "emote": "heart", "ease": "inOutCubic"},
                    {"t": d11, "x": 595, "y": 880, "scale": sc_scale("boboge_beibeiji_warm", 0.94), "z": 0.92, "flip": False, "action": "stargaze", "emote": "heart"}
                ]
            },
            {
                "id": "wangbaobao", "defaultPose": "wangbaobao_lantern",
                "keyframes": [
                    {"t": 0.0, "x": 1075, "y": 864, "scale": sc_scale("wangbaobao_lantern", 0.96), "z": 0.92, "flip": False, "action": "stargaze"},
                    {"t": t_huddle, "x": 1055, "y": 868, "scale": sc_scale("wangbaobao_lantern", 0.96), "z": 0.92, "flip": False, "action": "cheer", "emote": "heart", "ease": "inOutCubic"},
                    {"t": d11, "x": 1050, "y": 868, "scale": sc_scale("wangbaobao_lantern", 0.96), "z": 0.92, "flip": False, "action": "stargaze", "emote": "heart"}
                ]
            },
            {
                "id": "puffin", "defaultPose": "puffin",
                "keyframes": [
                    {"t": 0.0, "x": 1455, "y": 886, "scale": sc_scale("puffin", 0.96), "z": 0.94, "flip": True, "action": "stargaze"},
                    {"t": t_huddle + 1.2, "x": 1390, "y": 890, "scale": sc_scale("puffin", 0.96), "z": 0.94, "flip": True, "action": "cheer", "emote": "heart", "ease": "inOutCubic"},
                    {"t": d11, "x": 1380, "y": 890, "scale": sc_scale("puffin", 0.96), "z": 0.94, "flip": True, "action": "stargaze"}
                ]
            },
            {
                "id": "xiaoxiaopa", "defaultPose": "xiaoxiaopa_tea",
                "keyframes": [
                    {"t": 0.0, "x": 725, "y": 942, "scale": sc_scale("xiaoxiaopa_tea", 0.95), "z": 1.03, "flip": True, "action": "stargaze"},
                    {"t": t_huddle + 1.2, "x": 765, "y": 942, "scale": sc_scale("xiaoxiaopa_tea", 0.95), "z": 1.03, "flip": True, "action": "cheer", "ease": "inOutCubic"},
                    {"t": d11, "x": 770, "y": 942, "scale": sc_scale("xiaoxiaopa_tea", 0.95), "z": 1.03, "flip": True, "action": "stargaze"}
                ]
            },
            {
                "id": "xiaomaodou", "defaultPose": "xiaomaodou",
                "keyframes": [
                    # Quiet unlit transparent water-drop on chest — ZERO emote/glow near pendant!
                    {"t": 0.0, "x": 920, "y": 944, "scale": sc_scale("xiaomaodou", 0.96), "z": 1.05, "flip": False, "action": "idle"},
                    {"t": t_huddle + 1.2, "x": 940, "y": 944, "scale": sc_scale("xiaomaodou", 0.96), "z": 1.05, "flip": False, "action": "cheer", "ease": "inOutCubic"},
                    {"t": d11, "x": 945, "y": 944, "scale": sc_scale("xiaomaodou", 0.96), "z": 1.05, "flip": False, "action": "stargaze"}
                ]
            },
            {
                "id": "qianhuhu", "defaultPose": "qianhuhu_ribbon",
                "keyframes": [
                    {"t": 0.0, "x": 1265, "y": 942, "scale": sc_scale("qianhuhu_ribbon", 0.95), "z": 1.04, "flip": False, "action": "stargaze"},
                    {"t": t_huddle + 1.2, "x": 1210, "y": 942, "scale": sc_scale("qianhuhu_ribbon", 0.95), "z": 1.04, "flip": False, "action": "cheer", "emote": "heart", "ease": "inOutCubic"},
                    {"t": d11, "x": 1200, "y": 942, "scale": sc_scale("qianhuhu_ribbon", 0.95), "z": 1.04, "flip": False, "action": "stargaze"}
                ]
            }
        ]
    })

    # =========================================================================
    # SCENE 12: 3D 穿窗飞升·云海之上的回应 (EPIC REAL-TIME WEBGL2 3D FLY-THROUGH!)
    # Pure starry cloud sea & rotating Milky Way — ZERO figures, ZERO silhouettes, ZERO magic circles!
    # =========================================================================
    s12 = sc_map["S12"]
    d12 = s12["duration"]
    t_credits = max(lt_end("S12", "S12_02", 0.35), d12 - 4.2)
    scenes_out.append({
        "id": "S12",
        "start": s12["start"],
        "end": s12["end"],
        "transitionIn": 0.85,
        "sky3d": {
            "mode": 2,
            "flyProgress": [
                {"t": 0.0, "v": 0.02},
                {"t": 4.5, "v": 0.38, "ease": "inOutQuad"},
                {"t": 11.5, "v": 0.84, "ease": "inOutCubic"},
                {"t": d12, "v": 1.0, "ease": "outCubic"}
            ],
            "camPitch": [
                {"t": 0.0, "v": 0.08},
                {"t": 6.0, "v": 0.24, "ease": "inOutCubic"},
                {"t": d12, "v": 0.34, "ease": "outQuad"}
            ],
            "camYaw": [
                {"t": 0.0, "v": -0.14},
                {"t": d12, "v": 0.26, "ease": "inOutQuad"}
            ],
            "camRoll": [
                {"t": 0.0, "v": -0.02},
                {"t": d12 * 0.5, "v": 0.025},
                {"t": d12, "v": 0.0}
            ],
            "starBright": [
                {"t": 0.0, "v": 0.95},
                {"t": 6.0, "v": 1.35, "ease": "outCubic"},
                {"t": d12, "v": 1.45}
            ],
            "warmGlow": [
                {"t": 0.0, "v": 0.35},
                {"t": 7.0, "v": 0.88, "ease": "inOutCubic"},
                {"t": d12, "v": 0.95}
            ]
        },
        # Seamless hybrid climax: WebGL2 3D skylight flyout & wool-felt clouds -> painted starry cloud sea
        # supercharged with live screen-composited WebGL2 rotating Milky Way stars & golden meteors!
        "bg": "bg_starry_cloud_sea",
        "bgZ": 0.50,
        "bgOverscan": 1.24,
        "bgOpacity": [
            {"t": 0.0, "v": 0.0},
            {"t": 5.2, "v": 0.0},
            {"t": 9.8, "v": 0.72, "ease": "inOutCubic"},
            {"t": d12, "v": 0.65}
        ],
        "skyOverlayAlpha": [
            {"t": 0.0, "v": 0.0},
            {"t": 5.2, "v": 0.0},
            {"t": 9.8, "v": 0.68, "ease": "inOutCubic"},
            {"t": d12, "v": 0.72}
        ],
        # Attic wooden skylight recedes smoothly past camera as we fly out into the sky!
        "skylightFlyout": {
            "progress": [
                {"t": 0.0, "v": 0.0},
                {"t": 4.2, "v": 1.0, "ease": "inCubic"}
            ]
        },
        "camera": [
            {"t": 0.0, "x": 0, "y": 40, "scale": 1.0},
            {"t": d12, "x": 0, "y": -45, "scale": 1.12, "ease": "inOutQuad"}
        ],
        "vignette": 0.28,
        "warmTint": 0.06,
        "titleCard": {
            "type": "ending",
            "startT": t_credits,
            "endT": d12 - 0.3,
            "title": "抱抱一家 · 停电夜的星光来电",
            "lines": [
                "一家人挤在一起，就不怕黑喽",
                "波波哥 · 焙焙鸡 · 王抱抱 · puffin · 钱虎虎 · 小毛斗 · 小小趴",
                "特别献声：云端的老外公",
                "《抱抱一家 · 星夜剧场与3D冒险》 V2 全新原创出品"
            ]
        }
    })

    timeline = {
        "title": sched["title"],
        "fps": sched["fps"],
        "duration": sched["duration"],
        "assets": assets,
        "subtitles": sched["subtitles"],
        "scenes": scenes_out,
    }

    out_path = os.path.join(film_dir, "storyboard_timeline.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(timeline, f, ensure_ascii=False, indent=2)
    print(f"[Storyboard] Compiled {len(scenes_out)} scenes ({sched['duration']:.2f}s, {len(assets)} assets) -> {out_path}")


if __name__ == "__main__":
    compile_storyboard(r"d:\我的坚果云\抱枕一家\抱抱一家·星夜剧场与3D冒险")
