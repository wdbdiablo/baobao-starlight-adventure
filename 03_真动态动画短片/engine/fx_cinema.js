/**
 * Cinema 2.5D Multiplane Camera, Volumetric Lighting, Weather, Physics Props & Subtitles
 * for 《停电夜的星光来电》 (1920x1080 @ 30fps)
 */

class Camera25D {
  constructor(w = 1920, h = 1080) {
    this.w = w;
    this.h = h;
    this.x = 0;       // pan offset in world px (0 = center)
    this.y = 0;
    this.zoom = 1.0;
    this.roll = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  updateFromKeyframes(keyframes, localT, globalT, shakes = []) {
    const Rig = window.RigAnimator;
    if (keyframes && keyframes.length > 0) {
      const st = Rig.sampleTrack(keyframes, localT);
      this.x = st.x || 0;
      this.y = st.y || 0;
      this.zoom = st.scale ?? st.zoom ?? 1.0;
      this.roll = st.rot || 0;
    } else {
      this.x = 0; this.y = 0; this.zoom = 1.0; this.roll = 0;
    }

    // Subtle organic cinema handheld breathing (keeps every frame subtly alive!)
    this.x += Math.sin(globalT * 0.72) * 5.5 + Math.cos(globalT * 1.19) * 2.5;
    this.y += Math.cos(globalT * 0.64) * 3.8;
    this.roll += Math.sin(globalT * 0.51) * 0.0022;

    // Impulse camera shakes (thunderclap, counter bump, tumble)
    let sx = 0, sy = 0;
    for (const sh of shakes) {
      const dt = localT - sh.t;
      if (dt >= 0 && dt < (sh.dur || 0.7)) {
        const decay = Math.exp(-dt * (sh.decay || 6.5));
        const amp = (sh.amp || 18) * decay;
        sx += Math.sin(dt * 68 + 1.1) * amp;
        sy += Math.cos(dt * 79 + 2.3) * amp * 0.85;
      }
    }
    this.shakeX = sx;
    this.shakeY = sy;
  }

  /**
   * Project world coordinates (origin top-left 1920x1080 space) with real Z multiplane parallax!
   * z = 0.5 (far bg) shifts less; z = 1.0 (stage) shifts 1:1; z = 1.3 (fg) shifts more.
   */
  project(worldX, worldY, z = 1.0) {
    const cx = this.w * 0.5;
    const cy = this.h * 0.5;
    const effZoom = 1 + (this.zoom - 1) * (0.35 + 0.65 * z);
    const dx = (worldX - cx) - (this.x + this.shakeX) * z;
    const dy = (worldY - cy) - (this.y + this.shakeY) * z;
    const c = Math.cos(this.roll * z);
    const s = Math.sin(this.roll * z);
    const rx = dx * c - dy * s;
    const ry = dx * s + dy * c;
    return {
      x: cx + rx * effZoom,
      y: cy + ry * effZoom,
      scale: effZoom
    };
  }
}

class CinemaFX {
  constructor(w = 1920, h = 1080) {
    this.w = w;
    this.h = h;
    // Offscreen darkness mask canvas for crisp volumetric flashlight & warm lantern pools
    this.darkCanvas = document.createElement('canvas');
    this.darkCanvas.width = w;
    this.darkCanvas.height = h;
    this.darkCtx = this.darkCanvas.getContext('2d');
  }

  _hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  /**
   * Draw multiplane background image with seamless overscan & subtle DOF softness if requested
   */
  drawBackgroundLayer(ctx, img, camera, z = 0.62, opts = {}) {
    if (!img) return;
    const cx = this.w * 0.5;
    const cy = this.h * 0.5;
    const proj = camera.project(cx, cy, z);
    const baseOverscan = opts.overscan ?? 1.14;
    const scaleW = (this.w / (img.naturalWidth || img.width)) * baseOverscan * proj.scale;
    const scaleH = (this.h / (img.naturalHeight || img.height)) * baseOverscan * proj.scale;
    const s = Math.max(scaleW, scaleH);
    const dw = (img.naturalWidth || img.width) * s;
    const dh = (img.naturalHeight || img.height) * s;

    ctx.save();
    ctx.globalAlpha = opts.opacity ?? 1.0;
    if (opts.filter) ctx.filter = opts.filter;
    ctx.translate(proj.x, proj.y);
    ctx.rotate(camera.roll * z);
    ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
  }

  /**
   * 3-Layer Slanted Rainstorm + Window Rain Streaks
   */
  drawRainstorm(ctx, t, intensity = 1.0, wind = -0.28, clipRect = null) {
    if (intensity <= 0.01) return;
    ctx.save();
    if (clipRect) {
      ctx.beginPath();
      ctx.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h);
      ctx.clip();
    }

    const layers = [
      { count: 140, speed: 920, len: 36, width: 1.1, alpha: 0.22 * intensity },
      { count: 110, speed: 1480, len: 64, width: 1.7, alpha: 0.36 * intensity },
      { count: 48, speed: 2050, len: 95, width: 2.6, alpha: 0.25 * intensity }
    ];

    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      ctx.strokeStyle = `rgba(185, 218, 255, ${L.alpha.toFixed(3)})`;
      ctx.lineWidth = L.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < L.count; i++) {
        const seed = li * 1000 + i * 17.3;
        const rx = this._hash(seed);
        const ry = this._hash(seed + 4.1);
        const y = ((ry * 1300 + t * L.speed) % 1300) - 110;
        const x = ((rx * 2300 + t * L.speed * wind) % 2300 + 2300) % 2300 - 180;
        ctx.moveTo(x, y);
        ctx.lineTo(x + L.len * wind, y + L.len);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Dramatic Forked Lightning Flash & Cold-Blue Atmospheric Illumination
   */
  drawLightning(ctx, strength, boltX = 1480, t = 0) {
    if (strength <= 0.01) return;
    ctx.save();
    // Cold electric sky illumination wash
    const wash = ctx.createRadialGradient(boltX, 180, 40, boltX, 420, 1650);
    wash.addColorStop(0, `rgba(215, 238, 255, ${(strength * 0.58).toFixed(3)})`);
    wash.addColorStop(0.45, `rgba(140, 195, 255, ${(strength * 0.28).toFixed(3)})`);
    wash.addColorStop(1, `rgba(70, 125, 215, ${(strength * 0.12).toFixed(3)})`);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, this.w, this.h);

    // Crisp jagged lightning bolt in sky/window area
    if (strength > 0.35) {
      ctx.strokeStyle = `rgba(240, 250, 255, ${Math.min(1, strength * 1.2).toFixed(3)})`;
      ctx.shadowColor = 'rgba(130, 200, 255, 0.95)';
      ctx.shadowBlur = 24;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      let bx = boltX, by = 0;
      ctx.moveTo(bx, by);
      for (let s = 1; s <= 9; s++) {
        bx += (this._hash(s * 13 + Math.floor(t * 10)) - 0.45) * 95;
        by += 44 + this._hash(s * 29) * 24;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Deterministic Physics 3D-Shaded Abacus Beads bouncing & rolling across the floor!
   */
  drawAbacusBeads(ctx, localT, cfg, camera, flashlight = null) {
    if (!cfg || localT < cfg.startT) return;
    const dt = localT - cfg.startT;
    const count = cfg.count || 16;
    const originX = cfg.originX ?? 960;
    const originY = cfg.originY ?? 680;
    const floorY = cfg.floorY ?? 910;
    const gravity = 1580;

    ctx.save();
    for (let i = 0; i < count; i++) {
      const r1 = this._hash(i * 19.1 + 3);
      const r2 = this._hash(i * 37.7 + 11);
      const r3 = this._hash(i * 53.3 + 29);

      const vx0 = (r1 - 0.5) * 980 + (cfg.biasX || -140);
      const vy0 = -320 - r2 * 440;
      const beadFloor = floorY + (r3 - 0.5) * 95;
      const beadZ = 0.94 + r3 * 0.16;

      // Analytically simulate multi-bounce trajectory deterministically!
      let x = originX;
      let y = originY;
      let vx = vx0;
      let vy = vy0;
      let rem = Math.min(dt, 4.5);
      const step = 1 / 90;
      let spins = 0;
      while (rem > 0) {
        const h = Math.min(step, rem);
        vy += gravity * h;
        x += vx * h;
        y += vy * h;
        spins += vx * h * 0.04;
        if (y >= beadFloor) {
          y = beadFloor;
          if (Math.abs(vy) > 95) {
            vy = -vy * (0.52 + r1 * 0.14);
            vx *= 0.84;
          } else {
            vy = 0;
            vx *= Math.pow(0.28, h); // smooth floor rolling friction
          }
        }
        rem -= h;
      }

      const proj = camera.project(x, y, beadZ);
      const radius = (12 + r2 * 6) * proj.scale;

      // Check if illuminated by sweeping flashlight beam
      let flashBoost = 0;
      if (flashlight && flashlight.active) {
        const dBeam = this._pointInCone(proj.x, proj.y, flashlight);
        flashBoost = dBeam;
      }

      // Ground contact shadow
      const airH = Math.max(0, beadFloor - y);
      const shProj = camera.project(x, beadFloor, beadZ);
      ctx.fillStyle = `rgba(8, 12, 24, ${(0.38 * Math.max(0.2, 1 - airH / 260)).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(shProj.x, shProj.y + radius * 0.45, radius * 1.05, radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D-shaded glossy wooden/gold abacus bead (classic bicone/flattened sphere!)
      ctx.save();
      ctx.translate(proj.x, proj.y);
      ctx.rotate(spins);
      const isGoldBead = i % 4 === 0;
      const grad = ctx.createRadialGradient(-radius * 0.35, -radius * 0.35, radius * 0.1, 0, 0, radius * 1.15);
      if (isGoldBead) {
        grad.addColorStop(0, flashBoost > 0.2 ? '#FFFBE0' : '#FFE89E');
        grad.addColorStop(0.55, '#D99B38');
        grad.addColorStop(1, '#5C380E');
      } else {
        grad.addColorStop(0, flashBoost > 0.2 ? '#F6C28B' : '#C98047');
        grad.addColorStop(0.55, '#7C3E1D');
        grad.addColorStop(1, '#2D1308');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.18, radius * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();

      // Specular glint highlight
      ctx.fillStyle = `rgba(255, 250, 228, ${(0.55 + flashBoost * 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(-radius * 0.34, -radius * 0.28, radius * 0.32, radius * 0.16, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * 3D-Tumbling Herbal Notebook Pages blown by the rainstorm gust
   */
  drawHerbalPages(ctx, localT, cfg, camera) {
    if (!cfg || localT < cfg.startT) return;
    const dt = localT - cfg.startT;
    const count = cfg.count || 5;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const r1 = this._hash(i * 41.3 + 5);
      const r2 = this._hash(i * 73.1 + 19);
      const delay = i * 0.14;
      const t = dt - delay;
      if (t < 0 || t > 4.6) continue;

      const x = (cfg.originX ?? 1380) - t * (190 + r1 * 120) + Math.sin(t * 3.4 + i) * 70;
      const y = (cfg.originY ?? 480) + t * (95 + r2 * 55) + Math.cos(t * 4.1 + i * 2) * 48;
      const z = 0.92 + (i % 3) * 0.11;
      const proj = camera.project(x, y, z);

      // 3D foreshortened page flutter
      const tilt = Math.cos(t * 5.2 + i * 1.7);
      const rot = Math.sin(t * 2.8 + i) * 0.65 - 0.35;
      const w = 66 * proj.scale;
      const h = 84 * proj.scale;
      const alpha = Math.min(1, t * 4) * Math.max(0, 1 - Math.max(0, t - 3.6));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(proj.x, proj.y);
      ctx.rotate(rot);
      ctx.scale(1, Math.max(0.22, Math.abs(tilt)));

      ctx.fillStyle = '#FAF0D7';
      ctx.strokeStyle = '#9C7E54';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 4);
      ctx.fill(); ctx.stroke();

      // Delicate hand-drawn herbal leaf sketch & notes lines
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#5B8A61';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 12);
      ctx.quadraticCurveTo(0, -14, 12, -18);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 96, 72, 0.55)';
      ctx.lineWidth = 1.5;
      for (let ln = 0; ln < 3; ln++) {
        ctx.beginPath();
        ctx.moveTo(-w * 0.32, 16 + ln * 8);
        ctx.lineTo(w * 0.3, 16 + ln * 8);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Qiantiger's lost Soft Gold Medallion (金圆牌) catching warm gleam in the flashlight beam!
   */
  drawGoldMedallion(ctx, cfg, camera, globalT, flashlight = null) {
    if (!cfg) return;
    const proj = camera.project(cfg.x, cfg.y, cfg.z ?? 1.02);
    const r = (cfg.radius || 22) * proj.scale;
    const hit = flashlight && flashlight.active ? this._pointInCone(proj.x, proj.y, flashlight) : (cfg.alwaysLit ? 0.85 : 0.08);

    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(cfg.rot || 0.25);

    // Subtle red ribbon tail
    ctx.strokeStyle = '#D93B3B';
    ctx.lineWidth = 5 * proj.scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, 0);
    ctx.quadraticCurveTo(-r * 1.9, r * 0.4, -r * 2.4, -r * 0.25);
    ctx.stroke();

    // Soft satin gold medallion body
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, hit > 0.3 ? '#FFFBE0' : '#E8C56E');
    g.addColorStop(0.55, '#D99E34');
    g.addColorStop(1, '#8A5A12');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#FFE499';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.1, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Specular glint star ONLY when lit by beam!
    if (hit > 0.35) {
      const sp = (0.55 + 0.45 * Math.sin(globalT * 9)) * hit;
      ctx.fillStyle = `rgba(255, 252, 224, ${sp.toFixed(3)})`;
      const sr = r * 1.45 * sp;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? sr : sr * 0.18;
        const a = (k * Math.PI) / 4;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Real-time Rising Herbal Tea Steam & Osmanthus / Tangerine / Mint Scent Ribbons
   */
  drawTeaSteamAndScents(ctx, cfg, camera, t) {
    if (!cfg) return;
    const proj = camera.project(cfg.x, cfg.y, cfg.z ?? 1.05);
    ctx.save();
    ctx.translate(proj.x, proj.y);
    const s = proj.scale;

    // 4 delicate curling translucent steam plumes (gentle silk opacity so character eyes stay crystal clear!)
    for (let i = 0; i < 4; i++) {
      const phase = (t * 0.55 + i * 0.25) % 1.0;
      const alpha = Math.sin(phase * Math.PI) * 0.26;
      const sx = (i - 1.5) * 11 * s;
      ctx.strokeStyle = `rgba(255, 248, 232, ${alpha.toFixed(3)})`;
      ctx.lineWidth = (7 + phase * 13) * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      const h = (110 + phase * 115) * s;
      const w1 = Math.sin(t * 2.6 + i * 2.1) * 28 * s;
      const w2 = Math.cos(t * 2.2 + i * 1.5) * 34 * s;
      ctx.bezierCurveTo(sx + w1, -h * 0.35, sx - w2, -h * 0.7, sx + w1 * 0.6, -h);
      ctx.stroke();
    }

    // Floating herbal aroma motes (golden osmanthus + warm tangerine amber + cool mint)
    const palette = ['#FFD86B', '#FFA854', '#8CE3B0'];
    for (let i = 0; i < 12; i++) {
      const p = (t * 0.38 + i / 12) % 1.0;
      const mx = Math.sin(p * 6.5 + i * 1.9) * (42 + p * 75) * s;
      const my = -p * 230 * s;
      const a = Math.sin(p * Math.PI) * 0.85;
      ctx.fillStyle = palette[i % 3];
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(mx, my, (3.2 + (i % 3) * 1.6) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Volumetric Lighting Compositor:
   * - Blackout indigo veil with smooth cutout holes for flashlight beam + warm emergency lanterns
   * - Additive volumetric light cone with swirling dust motes
   * - Attic skylight silver-gold starlight beams
   */
  drawLightingOverlay(ctx, lighting, t) {
    if (!lighting) return;
    const blackout = lighting.blackout ?? 0; // 0 = normal lit, 0.88 = deep power blackout
    const flash = lighting.flashlight || null;
    const lanterns = lighting.lanterns || [];

    // 1. Cutout Darkness Mask (makes flashlight & lanterns genuinely illuminate the scene!)
    if (blackout > 0.01) {
      const dctx = this.darkCtx;
      dctx.clearRect(0, 0, this.w, this.h);
      dctx.globalCompositeOperation = 'source-over';
      dctx.fillStyle = `rgba(6, 14, 34, ${Math.min(0.92, blackout).toFixed(3)})`;
      dctx.fillRect(0, 0, this.w, this.h);

      dctx.globalCompositeOperation = 'destination-out';

      // Punch out sweeping volumetric flashlight cone
      if (flash && flash.active) {
        const ang = Math.atan2(flash.ty - flash.oy, flash.tx - flash.ox);
        const len = Math.hypot(flash.tx - flash.ox, flash.ty - flash.oy) * 1.35;
        const spread = flash.spread ?? 0.34;
        const grad = dctx.createRadialGradient(flash.ox, flash.oy, 18, flash.ox, flash.oy, len);
        grad.addColorStop(0, 'rgba(0,0,0,0.98)');
        grad.addColorStop(0.68, 'rgba(0,0,0,0.88)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        dctx.save();
        dctx.fillStyle = grad;
        dctx.beginPath();
        dctx.moveTo(flash.ox, flash.oy);
        dctx.arc(flash.ox, flash.oy, len, ang - spread, ang + spread);
        dctx.closePath();
        dctx.fill();

        // Soft circular pool at beam target
        const poolR = flash.poolRadius || 230;
        const pg = dctx.createRadialGradient(flash.tx, flash.ty, 10, flash.tx, flash.ty, poolR);
        pg.addColorStop(0, 'rgba(0,0,0,0.95)');
        pg.addColorStop(0.65, 'rgba(0,0,0,0.55)');
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = pg;
        dctx.beginPath();
        dctx.arc(flash.tx, flash.ty, poolR, 0, Math.PI * 2);
        dctx.fill();
        dctx.restore();
      }

      // Punch out warm emergency camping lanterns
      for (const L of lanterns) {
        const flicker = 1 + Math.sin(t * 9.3 + L.x * 0.01) * 0.035 + Math.cos(t * 17.1) * 0.015;
        const rad = (L.radius || 360) * flicker * (L.intensity ?? 1);
        if (rad <= 4) continue;
        const lg = dctx.createRadialGradient(L.x, L.y, rad * 0.08, L.x, L.y, rad);
        lg.addColorStop(0, 'rgba(0,0,0,0.96)');
        lg.addColorStop(0.55, 'rgba(0,0,0,0.68)');
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = lg;
        dctx.beginPath();
        dctx.arc(L.x, L.y, rad, 0, Math.PI * 2);
        dctx.fill();
      }

      // Punch out cool moonlight window spill if present
      if (lighting.moonWindow) {
        const mw = lighting.moonWindow;
        const mg = dctx.createRadialGradient(mw.x, mw.y, 40, mw.x, mw.y, mw.radius || 520);
        mg.addColorStop(0, `rgba(0,0,0,${(mw.strength ?? 0.62).toFixed(3)})`);
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = mg;
        dctx.beginPath();
        dctx.arc(mw.x, mw.y, mw.radius || 520, 0, Math.PI * 2);
        dctx.fill();
      }

      ctx.save();
      ctx.drawImage(this.darkCanvas, 0, 0);
      ctx.restore();
    }

    // 2. Additive Volumetric Flashlight Beam + Swirling Floating Dust Motes
    if (flash && flash.active) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const ang = Math.atan2(flash.ty - flash.oy, flash.tx - flash.ox);
      const len = Math.hypot(flash.tx - flash.ox, flash.ty - flash.oy) * 1.35;
      const spread = flash.spread ?? 0.34;

      const coneGrad = ctx.createRadialGradient(flash.ox, flash.oy, 10, flash.ox, flash.oy, len);
      coneGrad.addColorStop(0, 'rgba(255, 245, 204, 0.56)');
      coneGrad.addColorStop(0.45, 'rgba(255, 226, 152, 0.24)');
      coneGrad.addColorStop(1, 'rgba(255, 210, 120, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(flash.ox, flash.oy);
      ctx.arc(flash.ox, flash.oy, len, ang - spread, ang + spread);
      ctx.closePath();
      ctx.fill();

      // Floating glowing dust motes caught inside the light cone!
      for (let i = 0; i < 42; i++) {
        const frac = 0.14 + this._hash(i * 19.3) * 0.82;
        const spreadOff = (this._hash(i * 31.7) - 0.5) * 1.85 * spread;
        const driftX = Math.sin(t * (0.9 + (i % 4) * 0.3) + i * 2.1) * 18;
        const driftY = Math.cos(t * (0.8 + (i % 3) * 0.25) + i * 1.7) * 14;
        const px = flash.ox + Math.cos(ang + spreadOff) * (len * frac) + driftX;
        const py = flash.oy + Math.sin(ang + spreadOff) * (len * frac) + driftY;
        const mr = 1.6 + this._hash(i * 7.1) * 3.1;
        const ma = (0.35 + 0.55 * Math.sin(t * 3.5 + i)) * (1 - frac * 0.45);
        ctx.fillStyle = `rgba(255, 244, 198, ${ma.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, mr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Additive Warm Amber Glow for Emergency Camping Lanterns + Warm Motes
    if (lanterns.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const L of lanterns) {
        const flicker = 1 + Math.sin(t * 8.4 + L.x) * 0.04;
        const inten = (L.intensity ?? 1) * flicker;
        if (inten <= 0.01) continue;
        const rad = (L.radius || 340) * 1.05;
        const g = ctx.createRadialGradient(L.x, L.y, 8, L.x, L.y, rad);
        g.addColorStop(0, `rgba(255, 234, 170, ${(0.55 * inten).toFixed(3)})`);
        g.addColorStop(0.32, `rgba(255, 178, 78, ${(0.26 * inten).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(L.x, L.y, rad, 0, Math.PI * 2);
        ctx.fill();

        // Warm floating golden motes drifting lazily around every glowing lantern
        for (let m = 0; m < 14; m++) {
          const ang = this._hash(m * 31.7 + L.x) * Math.PI * 2 + t * 0.25;
          const dist = (0.15 + this._hash(m * 17.3 + L.y) * 0.65) * rad * 0.68;
          const mx = L.x + Math.cos(ang) * dist + Math.sin(t * 0.9 + m) * 14;
          const my = L.y + Math.sin(ang) * dist - ((t * 16 + m * 23) % 70) + 35;
          const ma = (0.28 + 0.45 * Math.sin(t * 2.6 + m * 1.9)) * inten;
          ctx.fillStyle = `rgba(255, 236, 178, ${ma.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, 1.5 + (m % 3) * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }

        // Warm lantern core icon if drawLamp is true
        if (L.drawLamp) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = '#3C2A1E';
          ctx.beginPath();
          ctx.roundRect(L.x - 16, L.y - 26, 32, 8, 3);
          ctx.roundRect(L.x - 18, L.y + 18, 36, 9, 4);
          ctx.fill();
          ctx.fillStyle = '#FFF1BE';
          ctx.beginPath();
          ctx.roundRect(L.x - 13, L.y - 18, 26, 36, 6);
          ctx.fill();
          ctx.globalCompositeOperation = 'screen';
        }
      }
      ctx.restore();
    }

    // 4. Attic Skylight Diagonal Starlight God-Rays
    if (lighting.skylightRays && lighting.skylightRays > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const str = lighting.skylightRays;
      for (let i = 0; i < 3; i++) {
        const bx = 660 + i * 260 + Math.sin(t * 0.45 + i) * 18;
        const g = ctx.createLinearGradient(bx, 0, bx - 120, 980);
        g.addColorStop(0, `rgba(210, 232, 255, ${(0.22 * str).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(255, 224, 152, ${(0.11 * str).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 220, 140, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx - 120, 0);
        ctx.lineTo(bx + 115, 0);
        ctx.lineTo(bx + 240, 1080);
        ctx.lineTo(bx - 240, 1080);
        ctx.closePath();
        ctx.fill();
      }
      // Floating warm-blue attic stardust motes
      for (let i = 0; i < 55; i++) {
        const px = (this._hash(i * 11.7) * 1920 + Math.sin(t * 0.6 + i) * 35) % 1920;
        const py = ((this._hash(i * 23.1) * 1080 - t * 22) % 1080 + 1080) % 1080;
        const a = (0.35 + 0.55 * Math.sin(t * 2.8 + i * 1.3)) * str;
        ctx.fillStyle = i % 2 === 0 ? `rgba(255, 232, 162, ${a.toFixed(3)})` : `rgba(195, 226, 255, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.8 + (i % 3) * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _pointInCone(px, py, flash) {
    const dx = px - flash.ox;
    const dy = py - flash.oy;
    const dist = Math.hypot(dx, dy);
    const maxLen = Math.hypot(flash.tx - flash.ox, flash.ty - flash.oy) * 1.4;
    if (dist > maxLen) return 0;
    const ang = Math.atan2(flash.ty - flash.oy, flash.tx - flash.ox);
    const pAng = Math.atan2(dy, dx);
    let diff = Math.abs(pAng - ang);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const sp = (flash.spread ?? 0.34) * 1.15;
    if (diff > sp) return 0;
    return (1 - diff / sp) * (1 - dist / maxLen);
  }

  /**
   * Soft Foreground Multiplane Parallax Framing (z = 1.32) — gives instant 3D camera depth!
   */
  drawMultiplaneForeground(ctx, camera, style = 'cozyRoom', darkness = 0) {
    if (!style || style === 'none') return;
    ctx.save();
    const pLeft = camera.project(80, 1060, 1.32);
    const pRight = camera.project(1840, 1060, 1.32);
    const dim = 1 - darkness * 0.55;

    if (style === 'cozyRoom' || style === 'bankRoom') {
      // Soft foreground knitted cushion & wood table edge drifting faster in parallax
      const g1 = ctx.createRadialGradient(pLeft.x, pLeft.y, 40, pLeft.x, pLeft.y, 340);
      g1.addColorStop(0, `rgba(${Math.round(58 * dim)}, ${Math.round(38 * dim)}, ${Math.round(28 * dim)}, 0.85)`);
      g1.addColorStop(0.7, `rgba(${Math.round(35 * dim)}, ${Math.round(24 * dim)}, ${Math.round(22 * dim)}, 0.45)`);
      g1.addColorStop(1, 'rgba(20, 15, 18, 0)');
      ctx.fillStyle = g1;
      ctx.beginPath();
      ctx.ellipse(pLeft.x, pLeft.y + 30, 360, 190, -0.18, 0, Math.PI * 2);
      ctx.fill();

      const g2 = ctx.createRadialGradient(pRight.x, pRight.y, 30, pRight.x, pRight.y, 320);
      g2.addColorStop(0, `rgba(${Math.round(48 * dim)}, ${Math.round(32 * dim)}, ${Math.round(26 * dim)}, 0.82)`);
      g2.addColorStop(1, 'rgba(20, 15, 18, 0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.ellipse(pRight.x, pRight.y + 40, 320, 180, 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'atticEaves') {
      // Wooden attic skylight frame corners receding smoothly as camera ascends
      const pTop = camera.project(960, 0, 1.28);
      ctx.fillStyle = 'rgba(22, 16, 26, 0.72)';
      ctx.fillRect(0, 0, 1920, Math.max(0, 56 + (pTop.y) * 0.3));
    }
    ctx.restore();
  }

  /**
   * Subtle Cinema Vignette & Warm/Cool Color Grade
   */
  drawCinemaFinish(ctx, vignette = 0.42, warmTint = 0) {
    ctx.save();
    if (warmTint !== 0) {
      ctx.fillStyle = warmTint > 0
        ? `rgba(255, 195, 110, ${(warmTint * 0.14).toFixed(3)})`
        : `rgba(80, 130, 215, ${(-warmTint * 0.16).toFixed(3)})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    const vg = ctx.createRadialGradient(this.w * 0.5, this.h * 0.48, this.h * 0.36, this.w * 0.5, this.h * 0.5, this.w * 0.66);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.75, `rgba(6, 10, 22, ${(vignette * 0.42).toFixed(3)})`);
    vg.addColorStop(1, `rgba(4, 7, 16, ${vignette.toFixed(3)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();
  }

  /**
   * Cinema-Grade Hard Subtitles (safe lower third, zero face overlap, crisp Noto Sans SC)
   */
  drawSubtitle(ctx, sub, globalT) {
    if (!sub || !sub.text) return;
    const fadeIn = Math.min(1, (globalT - sub.start) / 0.14);
    const fadeOut = Math.min(1, (sub.end - globalT) / 0.16);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    if (alpha <= 0.01) return;

    const speakerColors = {
      '小毛斗': '#FFD384',
      '钱虎虎': '#FF8B7B',
      '小小趴': '#A3E4B8',
      '王抱抱': '#FFBE6B',
      'puffin': '#8ED8E8',
      '波波哥': '#9ABCE8',
      '焙焙鸡': '#F2C0D8',
      '老外公': '#FFEAA8'
    };

    ctx.save();
    ctx.globalAlpha = alpha;
    const isGrandpa = sub.speaker === '老外公';
    const fontSize = isGrandpa ? 40 : 38;
    ctx.font = `${isGrandpa ? '500' : '600'} ${fontSize}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const label = sub.speaker ? `${sub.speaker}：` : '';
    const fullText = label + sub.text;
    const maxW = 1520;
    const lines = this._wrapText(ctx, fullText, maxW);
    const lineH = fontSize * 1.38;
    const boxH = lines.length * lineH + 26;
    let widest = 0;
    for (const ln of lines) widest = Math.max(widest, ctx.measureText(ln).width);
    const boxW = Math.min(1620, widest + 64);
    const boxX = (this.w - boxW) * 0.5;
    const boxY = 1032 - boxH;

    // Refined cinema frosted pill
    ctx.fillStyle = isGrandpa ? 'rgba(10, 18, 40, 0.66)' : 'rgba(8, 14, 28, 0.74)';
    ctx.strokeStyle = isGrandpa ? 'rgba(255, 224, 148, 0.45)' : 'rgba(255, 222, 160, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 16);
    ctx.fill();
    ctx.stroke();

    // Render centered text with speaker accent tint
    for (let i = 0; i < lines.length; i++) {
      const ly = boxY + 13 + lineH * (i + 0.5);
      const ln = lines[i];
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;

      if (i === 0 && label && ln.startsWith(label)) {
        const rest = ln.slice(label.length);
        const wTotal = ctx.measureText(ln).width;
        const wLabel = ctx.measureText(label).width;
        const startX = this.w * 0.5 - wTotal * 0.5;
        ctx.textAlign = 'left';
        ctx.fillStyle = speakerColors[sub.speaker] || '#FFE08A';
        ctx.fillText(label, startX, ly);
        ctx.fillStyle = isGrandpa ? '#FFF6DB' : '#FFFFFF';
        ctx.fillText(rest, startX + wLabel, ly);
        ctx.textAlign = 'center';
      } else {
        ctx.fillStyle = isGrandpa ? '#FFF6DB' : '#FFFFFF';
        ctx.fillText(ln, this.w * 0.5, ly);
      }
    }
    ctx.restore();
  }

  _wrapText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return [text];
    const lines = [];
    let cur = '';
    for (const ch of text) {
      if (ctx.measureText(cur + ch).width > maxW && cur.length > 0) {
        lines.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  /**
   * Animated Opening Title & End Credits Overlay
   */
  drawTitleCard(ctx, card, localT) {
    if (!card) return;
    const t = localT;
    const fadeIn = Math.min(1, Math.max(0, (t - (card.startT || 0)) / 0.8));
    const fadeOut = card.endT ? Math.min(1, Math.max(0, (card.endT - t) / 0.8)) : 1;
    const alpha = Math.min(fadeIn, fadeOut);
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    const yOff = (1 - fadeIn) * 26;

    if (card.type === 'opening') {
      // Soft golden aurora backdrop glow behind title
      const g = ctx.createRadialGradient(960, 420 + yOff, 30, 960, 420 + yOff, 580);
      g.addColorStop(0, 'rgba(255, 200, 105, 0.28)');
      g.addColorStop(1, 'rgba(255, 200, 105, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1920, 1080);

      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(10, 18, 42, 0.9)';
      ctx.shadowBlur = 24;

      // Series badge
      ctx.font = '500 28px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#FFD98E';
      ctx.fillText(card.kicker || '抱抱一家 · 星夜剧场 原创动画短片', 960, 330 + yOff);

      // Main movie title
      ctx.font = '700 84px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      const tg = ctx.createLinearGradient(0, 380 + yOff, 0, 475 + yOff);
      tg.addColorStop(0, '#FFFDF2');
      tg.addColorStop(0.55, '#FFE29E');
      tg.addColorStop(1, '#F5B558');
      ctx.fillStyle = tg;
      ctx.fillText(card.title || '停电夜的星光来电', 960, 438 + yOff);

      // Golden horizontal star divider
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(710, 488 + yOff);
      ctx.lineTo(1210, 488 + yOff);
      ctx.stroke();

      ctx.font = '400 30px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgba(235, 242, 255, 0.92)';
      ctx.fillText(card.subtitle || 'A Starlight Call in the Blackout Night', 960, 540 + yOff);
    } else if (card.type === 'ending') {
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(4, 10, 26, 0.95)';
      ctx.shadowBlur = 20;

      ctx.font = '700 66px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#FFE8B0';
      ctx.fillText(card.title || '停电夜的星光来电', 960, 380 + yOff);

      ctx.font = '400 32px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#E8F0FF';
      const lines = card.lines || [
        '一家人挤在一起，就不怕黑喽',
        '领衔主演：小毛斗 · 钱虎虎 · 小小趴 · 王抱抱 · puffin · 波波哥 · 焙焙鸡',
        '特别献声：云端的老外公',
        '《抱抱一家 · 星夜剧场与3D冒险》 V2 全新原创出品'
      ];
      lines.forEach((ln, idx) => {
        ctx.font = idx === 0
          ? '500 38px "Noto Sans SC", "Microsoft YaHei", sans-serif'
          : '400 26px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = idx === 0 ? '#FFD786' : 'rgba(220, 232, 252, 0.88)';
        ctx.fillText(ln, 960, 465 + idx * 54 + yOff);
      });
    }
    ctx.restore();
  }
}

window.Camera25D = Camera25D;
window.CinemaFX = CinemaFX;
