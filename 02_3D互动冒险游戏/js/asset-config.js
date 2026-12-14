/* ==========================================================================
   asset-config.js — V2 资产配置与零 404 安全加载层
   已正式接入 @v2-art-lead 通过关口 V2-B(1/2) 签收的：
   - 7 位毛绒主角全新 HD-2D 实绘透明精灵（1024x1024，foot_baseline_y=0.9404）
   - 8 套 512x512 无缝 PBR 织物/木纹/拉丝黄铜贴图（map/bump/normal/roughness）
   - 16:9 旗舰星夜主视觉海报
   待批次 V2-B 8 张动态表情差分精灵签收后，立即在此追加映射，实现全差分无缝切换！
   ========================================================================== */
(function (global) {
  'use strict';

  const ART_BASE = '../01_美术资产/';
  const SPR_BASE = ART_BASE + 'sprites/';
  const TEX_BASE = ART_BASE + 'textures/';
  const IS_HTTP = (typeof location !== 'undefined' && location.protocol !== 'file:');

  const V2Assets = {
    useExternalSprites: IS_HTTP,
    useExternalPBR: IS_HTTP,

    // 全套 14 张单人 HD-2D 实绘透明精灵（7 主角主图 + 7 动态表演差分，全部 1024x1024、foot_baseline_y=0.9404）
    sprites: {
      wangbaobao: {
        idle: SPR_BASE + 'hero_wangbaobao.png',
        happy: SPR_BASE + 'hero_wangbaobao.png',
        lantern: SPR_BASE + 'wangbaobao_lantern.png',
        sheepish: SPR_BASE + 'wangbaobao_sheepish.png'
      },
      puffin: {
        idle: SPR_BASE + 'hero_puffin.png',
        happy: SPR_BASE + 'hero_puffin.png',
        command: SPR_BASE + 'puffin_command.png'
      },
      qianhuhu: {
        idle: SPR_BASE + 'hero_qianhuhu.png',
        happy: SPR_BASE + 'hero_qianhuhu.png',
        huff: SPR_BASE + 'hero_qianhuhu.png',
        ribbon: SPR_BASE + 'qianhuhu_ribbon.png'
      },
      xiaomaodou: {
        idle: SPR_BASE + 'hero_xiaomaodou.png',
        happy: SPR_BASE + 'hero_xiaomaodou.png',
        cry: SPR_BASE + 'xiaomaodou_crying.png',
        calling: SPR_BASE + 'xiaomaodou_calling.png'
      },
      xiaoxiaopa: {
        idle: SPR_BASE + 'hero_xiaoxiaopa.png',
        happy: SPR_BASE + 'hero_xiaoxiaopa.png',
        tea: SPR_BASE + 'xiaoxiaopa_tea.png'
      },
      boboge: {
        idle: SPR_BASE + 'hero_boboge.png',
        happy: SPR_BASE + 'hero_boboge.png'
      },
      beibeiji: {
        idle: SPR_BASE + 'hero_beibeiji.png',
        happy: SPR_BASE + 'hero_beibeiji.png'
      }
    },

    preloadAllSprites(fallbackBuilder) {
      if (!this.useExternalSprites) return;
      Object.keys(this.sprites).forEach((charId) => {
        Object.keys(this.sprites[charId]).forEach((expr) => {
          this.getCharacterSprite(charId, expr, fallbackBuilder);
        });
      });
    },

    pbr: {
      walnutWood:            TEX_BASE + 'tex_walnut_wood_map.png',
      walnutWoodBump:        TEX_BASE + 'tex_walnut_wood_bump.png',
      walnutWoodNormal:      TEX_BASE + 'tex_walnut_wood_normal.png',
      walnutWoodRoughness:   TEX_BASE + 'tex_walnut_wood_roughness.png',

      wovenRug:              TEX_BASE + 'tex_woven_rug_map.png',
      wovenRugBump:          TEX_BASE + 'tex_woven_rug_bump.png',
      wovenRugNormal:        TEX_BASE + 'tex_woven_rug_normal.png',
      wovenRugRoughness:     TEX_BASE + 'tex_woven_rug_roughness.png',

      knitSofa:              TEX_BASE + 'tex_knit_sofa_map.png',
      knitBump:              TEX_BASE + 'tex_knit_sofa_bump.png',
      knitNormal:            TEX_BASE + 'tex_knit_sofa_normal.png',
      knitRoughness:         TEX_BASE + 'tex_knit_sofa_roughness.png',

      redVelvet:             TEX_BASE + 'tex_red_velvet_map.png',
      redVelvetBump:         TEX_BASE + 'tex_red_velvet_bump.png',
      redVelvetNormal:       TEX_BASE + 'tex_red_velvet_normal.png',
      redVelvetRoughness:    TEX_BASE + 'tex_red_velvet_roughness.png',

      wallpaper:             TEX_BASE + 'tex_warm_wallpaper_map.png',
      wallpaperBump:         TEX_BASE + 'tex_warm_wallpaper_bump.png',
      wallpaperNormal:       TEX_BASE + 'tex_warm_wallpaper_normal.png',
      wallpaperRoughness:    TEX_BASE + 'tex_warm_wallpaper_roughness.png',

      atticTimber:           TEX_BASE + 'tex_attic_timber_map.png',
      atticTimberBump:       TEX_BASE + 'tex_attic_timber_bump.png',
      atticTimberNormal:     TEX_BASE + 'tex_attic_timber_normal.png',
      atticTimberRoughness:  TEX_BASE + 'tex_attic_timber_roughness.png',

      plushFelt:             TEX_BASE + 'tex_plush_felt_map.png',
      plushFeltNormal:       TEX_BASE + 'tex_plush_felt_normal.png',
      plushFeltRoughness:    TEX_BASE + 'tex_plush_felt_roughness.png',

      brassBrushed:          TEX_BASE + 'tex_brass_brushed_map.png',
      brassBrushedNormal:    TEX_BASE + 'tex_brass_brushed_normal.png',
      brassBrushedRoughness: TEX_BASE + 'tex_brass_brushed_roughness.png'
    },

    keyVisual: IS_HTTP ? (ART_BASE + 'key_visual/V2_星夜停电主视觉.png') : null,
    _texCache: new Map(),

    getCharacterSprite(charId, expression, fallbackBuilder) {
      const expr = expression || 'idle';
      const charEntry = this.useExternalSprites && this.sprites[charId];
      const extUrl = charEntry ? (charEntry[expr] || charEntry.idle || null) : null;

      // 相同外部 URL 共享同一张 GPU 纹理，极大节省显存并秒级加载！
      const key = extUrl ? `ext:${extUrl}` : `char:${charId}:${expr}`;
      if (this._texCache.has(key)) return this._texCache.get(key);

      // 将 512x640 程序化兜底居中画进 1:1 768x768 方画布（与 1024x1024 实绘精灵 foot_baseline_y=0.9404 严丝合缝）
      const rawFallback = fallbackBuilder(charId, expr);
      const squareFallback = document.createElement('canvas');
      squareFallback.width = 768;
      squareFallback.height = 768;
      const fctx = squareFallback.getContext('2d');
      fctx.clearRect(0, 0, 768, 768);
      const fh = Math.round(768 * 0.90);
      const fw = Math.round(fh * (rawFallback.width / rawFallback.height));
      fctx.drawImage(rawFallback, (768 - fw) * 0.5, Math.round(768 * 0.94) - fh, fw, fh);

      const texture = new THREE.CanvasTexture(squareFallback);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = 4;
      texture.needsUpdate = true;

      const record = {
        texture,
        canvas: squareFallback,
        dataUrl: extUrl || squareFallback.toDataURL('image/png'),
        isExternal: false,
        url: extUrl
      };
      this._texCache.set(key, record);

      if (extUrl) {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          // 复写同一张 768x768 画布，杜绝 WebGL2 不可变纹理尺寸溢出警告！
          fctx.clearRect(0, 0, 768, 768);
          fctx.drawImage(img, 0, 0, 768, 768);
          texture.needsUpdate = true;
          record.dataUrl = extUrl;
          record.isExternal = true;
          if (typeof global.onV2SpriteUpdated === 'function') {
            global.onV2SpriteUpdated(charId, expr, record);
          }
        };
        img.src = extUrl;
      }

      return record;
    },

    loadPBRTexture(pbrKey, fallbackCanvasFn, repeatX, repeatY, isColor) {
      const cacheKey = `pbr:${pbrKey}:${repeatX}x${repeatY}:${isColor ? 'c' : 'd'}`;
      if (this._texCache.has(cacheKey)) return this._texCache.get(cacheKey);

      // 统一初始化为 512x512 画布（与外部无缝 PBR 贴图尺寸 100% 一致，零 WebGL2 texSubImage2D 溢出警告！）
      const rawCanvas = fallbackCanvasFn();
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(rawCanvas, 0, 0, 512, 512);

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
      if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      this._texCache.set(cacheKey, tex);

      const extUrl = this.useExternalPBR && this.pbr[pbrKey];
      if (extUrl) {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          ctx.clearRect(0, 0, 512, 512);
          ctx.drawImage(img, 0, 0, 512, 512);
          tex.needsUpdate = true;
        };
        img.src = extUrl;
      }
      return tex;
    },

    loadOptionalPBRMap(pbrKey, repeatX, repeatY) {
      if (!this.useExternalPBR || !this.pbr[pbrKey]) return null;
      const cacheKey = `pbrOpt:${pbrKey}:${repeatX}x${repeatY}`;
      if (this._texCache.has(cacheKey)) return this._texCache.get(cacheKey);

      // 与外部 512x512 PBR 贴图保持严格一致的 512x512 初始尺寸，零 WebGL2 警告！
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = pbrKey.includes('Normal') ? '#8080ff' : '#c8c8c8';
      ctx.fillRect(0, 0, 512, 512);

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
      tex.anisotropy = 4;
      this._texCache.set(cacheKey, tex);

      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        ctx.clearRect(0, 0, 512, 512);
        ctx.drawImage(img, 0, 0, 512, 512);
        tex.needsUpdate = true;
      };
      img.src = this.pbr[pbrKey];
      return tex;
    }
  };

  global.V2Assets = V2Assets;
})(window);
