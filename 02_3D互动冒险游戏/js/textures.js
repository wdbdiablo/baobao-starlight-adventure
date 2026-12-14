/* ==========================================================================
   textures.js — 手作微缩 PBR 织物、核桃木、粗棒针、天鹅绒与木匾纹理工厂
   生成 Color + Bump/Roughness 贴图，让 3D 微缩家园拥有皮克斯级手作质感
   ========================================================================== */
(function (global) {
  'use strict';

  function createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // 确定性伪随机，确保每次运行木纹与编织质感一致美观
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** 1. 暖核桃木拼花地板（漫反射 + 凹凸） */
  function makeWalnutWoodColor() {
    const c = createCanvas(512, 512);
    const ctx = c.getContext('2d');
    const rng = mulberry32(1042);

    ctx.fillStyle = '#5a3a24';
    ctx.fillRect(0, 0, 512, 512);

    const plankRows = 8;
    const plankH = 512 / plankRows;

    for (let r = 0; r < plankRows; r++) {
      const y0 = r * plankH;
      const splitX = Math.floor(((r % 2) * 256 + rng() * 90) % 512);
      const segments = [[0, splitX], [splitX, 512]];
      for (const [x0, x1] of segments) {
        const w = x1 - x0;
        if (w <= 0) continue;
        const hueShift = (rng() - 0.5) * 14;
        const lumShift = (rng() - 0.5) * 14;
        const baseR = Math.min(255, Math.max(0, 108 + hueShift + lumShift));
        const baseG = Math.min(255, Math.max(0, 69 + lumShift * 0.8));
        const baseB = Math.min(255, Math.max(0, 42 + lumShift * 0.55));
        ctx.fillStyle = `rgb(${baseR | 0},${baseG | 0},${baseB | 0})`;
        ctx.fillRect(x0, y0, w, plankH);

        // 精细木纹丝
        for (let i = 0; i < 28; i++) {
          const gy = y0 + rng() * plankH;
          ctx.strokeStyle = rng() > 0.45
            ? `rgba(42, 22, 11, ${0.12 + rng() * 0.16})`
            : `rgba(182, 132, 86, ${0.07 + rng() * 0.1})`;
          ctx.lineWidth = 0.8 + rng() * 1.6;
          ctx.beginPath();
          ctx.moveTo(x0, gy);
          const wave = (rng() - 0.5) * 5;
          ctx.bezierCurveTo(x0 + w * 0.33, gy + wave, x0 + w * 0.66, gy - wave, x1, gy + wave * 0.4);
          ctx.stroke();
        }
      }
      // 木板接缝倒角
      ctx.fillStyle = 'rgba(26, 13, 6, 0.58)';
      ctx.fillRect(0, y0, 512, 2);
      ctx.fillStyle = 'rgba(195, 146, 98, 0.12)';
      ctx.fillRect(0, y0 + 2, 512, 1.5);
      ctx.fillStyle = 'rgba(26, 13, 6, 0.52)';
      ctx.fillRect(splitX, y0, 2, plankH);
    }
    return c;
  }

  function makeWalnutWoodBump() {
    const c = createCanvas(512, 512);
    const ctx = c.getContext('2d');
    const rng = mulberry32(2042);
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, 512, 512);
    const plankH = 64;
    for (let r = 0; r < 8; r++) {
      const y0 = r * plankH;
      for (let i = 0; i < 36; i++) {
        const gy = y0 + rng() * plankH;
        const v = (110 + (rng() - 0.5) * 55) | 0;
        ctx.strokeStyle = `rgb(${v},${v},${v})`;
        ctx.lineWidth = 1 + rng() * 1.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(512, gy + (rng() - 0.5) * 3);
        ctx.stroke();
      }
      ctx.fillStyle = '#1e1e1e';
      ctx.fillRect(0, y0, 512, 2.5);
    }
    return c;
  }

  /** 2. 米白燕麦手工编织圆地毯 */
  function makeWovenRugColor() {
    const c = createCanvas(512, 512);
    const ctx = c.getContext('2d');
    const rng = mulberry32(3099);
    const cx = 256, cy = 256;
    ctx.fillStyle = '#dfd0b8';
    ctx.fillRect(0, 0, 512, 512);

    const bands = ['#e7dac5', '#d5bfa0', '#e9decb', '#c69e72', '#e4d5bc', '#9c6e4b', '#e7dac5', '#d8c3a5'];
    for (let r = 248; r >= 8; r -= 11) {
      const col = bands[Math.floor((r / 18) % bands.length)];
      ctx.strokeStyle = col;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // 编织斜股纹理
      const steps = Math.max(24, Math.floor(r * 0.9));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x1 = cx + Math.cos(a) * (r - 4);
        const y1 = cy + Math.sin(a) * (r - 4);
        const x2 = cx + Math.cos(a + 0.08) * (r + 4);
        const y2 = cy + Math.sin(a + 0.08) * (r + 4);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,248,236,0.28)' : 'rgba(84,56,34,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    // 柔细织物绒感噪点
    for (let i = 0; i < 3200; i++) {
      const x = rng() * 512, y = rng() * 512;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,242,0.14)' : 'rgba(92,65,40,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
    return c;
  }

  function makeWovenRugBump() {
    const c = createCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    for (let r = 248; r >= 8; r -= 11) {
      ctx.strokeStyle = '#c8c8c8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#3c3c3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(256, 256, r - 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    return c;
  }

  /** 3. 奶油粗棒针毛线织物（用于 3D 沙发与可推动 Q 弹抱枕） */
  function makeChunkyKnitColor(tintHex) {
    return function () {
      const c = createCanvas(256, 256);
      const ctx = c.getContext('2d');
      const rng = mulberry32(4111);
      ctx.fillStyle = tintHex || '#dfd2bf';
      ctx.fillRect(0, 0, 256, 256);

      const cols = 16, rows = 16;
      const cw = 256 / cols, ch = 256 / rows;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const x = col * cw;
          const y = r * ch;
          // V 字棒针针脚
          ctx.strokeStyle = 'rgba(255,250,242,0.34)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(x + 2, y + 2);
          ctx.lineTo(x + cw * 0.5, y + ch - 2);
          ctx.lineTo(x + cw - 2, y + 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(62,42,26,0.22)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x + 3.5, y + 4);
          ctx.lineTo(x + cw * 0.5, y + ch);
          ctx.lineTo(x + cw - 3.5, y + 4);
          ctx.stroke();
        }
      }
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(60,40,20,0.08)';
        ctx.fillRect(rng() * 256, rng() * 256, 1.5, 1.5);
      }
      return c;
    };
  }

  function makeChunkyKnitBump() {
    const c = createCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#555555';
    ctx.fillRect(0, 0, 256, 256);
    const cols = 16, rows = 16;
    const cw = 16, ch = 16;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw, y = r * ch;
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2);
        ctx.lineTo(x + cw * 0.5, y + ch - 2);
        ctx.lineTo(x + cw - 2, y + 2);
        ctx.stroke();
      }
    }
    return c;
  }

  /** 4. 钱虎银行深红金边天鹅绒 */
  function makeRedVelvetColor() {
    const c = createCanvas(256, 256);
    const ctx = c.getContext('2d');
    const rng = mulberry32(5521);
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#8d1e24');
    grad.addColorStop(0.5, '#a8262e');
    grad.addColorStop(1, '#7a171d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // 菱格绒纹 + 微金点
    ctx.strokeStyle = 'rgba(246, 200, 108, 0.14)';
    ctx.lineWidth = 1;
    for (let i = -256; i < 512; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + 256, 0); ctx.lineTo(i, 256); ctx.stroke();
    }
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,190,170,0.08)' : 'rgba(40,6,10,0.14)';
      ctx.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
    return c;
  }

  /** 5. 暖米色竖条手绘壁纸 + 木护墙板 */
  function makeWallpaperColor() {
    const c = createCanvas(256, 256);
    const ctx = c.getContext('2d');
    const rng = mulberry32(6011);
    ctx.fillStyle = '#d9ccb6';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = 'rgba(182, 160, 130, 0.25)';
      ctx.fillRect(x, 0, 10, 256);
    }
    // 淡淡星点印花
    ctx.fillStyle = 'rgba(255, 240, 204, 0.26)';
    for (let y = 16; y < 256; y += 36) {
      for (let x = 12; x < 256; x += 48) {
        ctx.beginPath();
        ctx.arc(x + ((y / 36) % 2) * 24, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(80,60,40,0.06)';
      ctx.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
    return c;
  }

  /** 6. 暖陶壁炉红砖墙 */
  function makeBrickColor() {
    const c = createCanvas(256, 256);
    const ctx = c.getContext('2d');
    const rng = mulberry32(7731);
    ctx.fillStyle = '#b4a595';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8, cols = 4;
    const bh = 32, bw = 64;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw / 2);
      for (let col = -1; col <= cols; col++) {
        const x = col * bw + offset;
        const y = r * bh;
        const s = (rng() - 0.5) * 22;
        ctx.fillStyle = `rgb(${(152 + s) | 0}, ${(79 + s * 0.6) | 0}, ${(58 + s * 0.5) | 0})`;
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }
    return c;
  }

  /** 7. 拼布阁楼暖毯 */
  function makePatchworkQuiltColor() {
    const c = createCanvas(512, 512);
    const ctx = c.getContext('2d');
    const palette = ['#486284', '#d8a657', '#9b4a48', '#5e7e6c', '#c88c5e', '#3b4e70', '#d7c3a1'];
    const n = 8, sz = 512 / n;
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        ctx.fillStyle = palette[(r * 3 + col * 5) % palette.length];
        ctx.fillRect(col * sz, r * sz, sz, sz);
        // 缝纫虚线针脚
        ctx.strokeStyle = 'rgba(255, 245, 224, 0.42)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(col * sz + 4, r * sz + 4, sz - 8, sz - 8);
        ctx.setLineDash([]);
      }
    }
    return c;
  }

  /** 8. 钱虎银行烫金招牌 */
  function makeBankSignTexture() {
    const c = createCanvas(512, 160);
    const ctx = c.getContext('2d');
    // 深红漆底 + 金色双框
    ctx.fillStyle = '#75151a';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#f2c361';
    ctx.lineWidth = 7;
    ctx.strokeRect(10, 10, 492, 140);
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 472, 120);

    // 烫金大字
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 58px "PingFang SC", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('钱 虎 银 行', 256, 68);

    ctx.fillStyle = '#f6cc76';
    ctx.font = '600 22px "Georgia", serif';
    ctx.fillText('★  QIANHU BANK · 最洋气金库  ★', 256, 118);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  /** 9. 柔和发光径向光斑 Sprite（用于体积光尘、星点、香气微粒） */
  function makeSoftGlowTexture(innerRgba, outerRgba) {
    const c = createCanvas(128, 128);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, innerRgba || 'rgba(255,248,220,1)');
    g.addColorStop(0.35, innerRgba || 'rgba(255,220,140,0.65)');
    g.addColorStop(1, outerRgba || 'rgba(255,200,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /** 10. 星空十字微芒点贴图 */
  function makeStarSpriteTexture() {
    const c = createCanvas(128, 128);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 60);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,246,216,0.92)');
    g.addColorStop(0.5, 'rgba(180,210,255,0.28)');
    g.addColorStop(1, 'rgba(130,170,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    // 柔美星芒十字
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(64, 14); ctx.lineTo(64, 114); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 64); ctx.lineTo(114, 64); ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  global.V2Textures = {
    getWalnutFloor(rx, ry) {
      return {
        map: V2Assets.loadPBRTexture('walnutWood', makeWalnutWoodColor, rx || 4, ry || 3, true),
        bumpMap: V2Assets.loadPBRTexture('walnutWoodBump', makeWalnutWoodBump, rx || 4, ry || 3, false),
        normalMap: V2Assets.loadOptionalPBRMap('walnutWoodNormal', rx || 4, ry || 3),
        roughnessMap: V2Assets.loadOptionalPBRMap('walnutWoodRoughness', rx || 4, ry || 3)
      };
    },
    getWovenRug() {
      return {
        map: V2Assets.loadPBRTexture('wovenRug', makeWovenRugColor, 1, 1, true),
        bumpMap: V2Assets.loadPBRTexture('wovenRugBump', makeWovenRugBump, 1, 1, false),
        normalMap: V2Assets.loadOptionalPBRMap('wovenRugNormal', 1, 1),
        roughnessMap: V2Assets.loadOptionalPBRMap('wovenRugRoughness', 1, 1)
      };
    },
    getChunkyKnit(colorKey, tintHex, rx, ry) {
      return {
        map: V2Assets.loadPBRTexture(colorKey || 'knitSofa', makeChunkyKnitColor(tintHex || '#e5d8c4'), rx || 2, ry || 2, true),
        bumpMap: V2Assets.loadPBRTexture('knitBump', makeChunkyKnitBump, rx || 2, ry || 2, false),
        normalMap: V2Assets.loadOptionalPBRMap('knitNormal', rx || 2, ry || 2),
        roughnessMap: V2Assets.loadOptionalPBRMap('knitRoughness', rx || 2, ry || 2)
      };
    },
    getRedVelvet() {
      return {
        map: V2Assets.loadPBRTexture('redVelvet', makeRedVelvetColor, 2, 1, true),
        normalMap: V2Assets.loadOptionalPBRMap('redVelvetNormal', 2, 1),
        roughnessMap: V2Assets.loadOptionalPBRMap('redVelvetRoughness', 2, 1)
      };
    },
    getWallpaper(rx, ry) {
      return {
        map: V2Assets.loadPBRTexture('wallpaper', makeWallpaperColor, rx || 4, ry || 1.5, true),
        normalMap: V2Assets.loadOptionalPBRMap('wallpaperNormal', rx || 4, ry || 1.5)
      };
    },
    getAtticTimber(rx, ry) {
      return {
        map: V2Assets.loadPBRTexture('atticTimber', makeWalnutWoodColor, rx || 3, ry || 2, true),
        bumpMap: V2Assets.loadPBRTexture('atticTimberBump', makeWalnutWoodBump, rx || 3, ry || 2, false),
        normalMap: V2Assets.loadOptionalPBRMap('atticTimberNormal', rx || 3, ry || 2)
      };
    },
    getBrick() {
      return {
        map: V2Assets.loadPBRTexture('brick', makeBrickColor, 2, 2, true)
      };
    },
    getPatchworkQuilt() {
      return {
        map: V2Assets.loadPBRTexture('quilt', makePatchworkQuiltColor, 1, 1, true)
      };
    },
    makeBankSignTexture,
    makeSoftGlowTexture,
    makeStarSpriteTexture
  };
})(window);
