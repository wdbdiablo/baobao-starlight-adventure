/**
 * True 2.5D Living Plush Puppet Rig & Physical Acting Engine
 * Mesh-strip organic bending, audio-RMS driven speech bounce, locomotion physics,
 * dynamic directional contact shadows & hand-drawn comic micro-emotes.
 */

const Ease = {
  linear: t => t,
  inOutQuad: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inCubic: t => t * t * t,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: t => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
  outBounce: t => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  }
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Evaluate keyframe track at local scene time t.
 * Each keyframe: { t, x, y, scale, z, flip, pose, action, emote, opacity, ease }
 */
function sampleTrack(keyframes, t) {
  if (!keyframes || keyframes.length === 0) return null;
  if (t <= keyframes[0].t) {
    const k = keyframes[0];
    return {
      ...k,
      scale: k.scale ?? 1.0,
      z: k.z ?? 1.0,
      opacity: k.opacity ?? 1.0,
      rot: k.rot ?? 0,
      vx: 0, vy: 0, speed: 0,
      poseChangedAgo: 99,
      actionT: Math.max(0, t - k.t)
    };
  }
  const last = keyframes[keyframes.length - 1];
  if (t >= last.t) {
    return {
      ...last,
      scale: last.scale ?? 1.0,
      z: last.z ?? 1.0,
      opacity: last.opacity ?? 1.0,
      rot: last.rot ?? 0,
      vx: 0, vy: 0, speed: 0,
      poseChangedAgo: t - last.t,
      actionT: t - last.t
    };
  }

  let idx = 0;
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (t >= keyframes[i].t && t <= keyframes[i + 1].t) {
      idx = i;
      break;
    }
  }
  const k0 = keyframes[idx];
  const k1 = keyframes[idx + 1];
  const dt = Math.max(0.0001, k1.t - k0.t);
  const rawU = clamp((t - k0.t) / dt, 0, 1);
  const easeFn = Ease[k1.ease || k0.ease || 'inOutCubic'] || Ease.inOutCubic;
  const u = easeFn(rawU);

  const x = lerp(k0.x, k1.x, u);
  const y = lerp(k0.y, k1.y, u);
  const scale = lerp(k0.scale ?? 1, k1.scale ?? 1, u);
  const z = lerp(k0.z ?? 1.0, k1.z ?? 1.0, u);
  const opacity = lerp(k0.opacity ?? 1.0, k1.opacity ?? 1.0, u);
  const rot = lerp(k0.rot ?? 0, k1.rot ?? 0, u);

  // Instantaneous velocity estimate for dynamic lean & hop cadence
  const du = 0.01;
  const u2 = easeFn(clamp(rawU + du, 0, 1));
  const vx = ((lerp(k0.x, k1.x, u2) - x) / (du * dt));
  const vy = ((lerp(k0.y, k1.y, u2) - y) / (du * dt));
  const speed = Math.hypot(vx, vy);

  // Determine how recently pose changed for stop-motion squash pop
  let lastPoseT = keyframes[0].t;
  let curPose = k0.pose;
  for (let i = 1; i <= idx; i++) {
    if (keyframes[i].pose && keyframes[i].pose !== keyframes[i - 1].pose) {
      lastPoseT = keyframes[i].t;
    }
  }
  let actionStartT = k0.t;
  for (let i = idx; i >= 1; i--) {
    if ((keyframes[i].action || 'idle') !== (keyframes[i - 1].action || 'idle')) {
      actionStartT = keyframes[i].t;
      break;
    }
  }

  return {
    x, y, scale, z, opacity, rot,
    flip: k0.flip ?? false,
    pose: curPose,
    action: k0.action || 'idle',
    emote: k0.emote || null,
    vx, vy, speed,
    poseChangedAgo: t - lastPoseT,
    actionT: t - actionStartT,
    segProgress: rawU
  };
}

/**
 * Render a living 2.5D plush actor using horizontal mesh-strip organic deformation.
 */
function drawLivingActor(ctx, opts) {
  const {
    id, img, state, globalTime, rms = 0, rmsDelta = 0,
    camera, lighting, dustParticles
  } = opts;
  if (!img || !state || state.opacity <= 0.005) return;

  // Deterministic character seed for organic breathing desync
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed += id.charCodeAt(i) * (i + 1) * 0.37;

  const t = globalTime;
  const action = state.action || 'idle';
  const at = state.actionT || 0;

  // 1. Base organic breathing (volume-preserving)
  let scaleX = 1.0;
  let scaleY = 1.0 + 0.017 * Math.sin(t * 2.5 + seed);
  scaleX = 1.0 / Math.sqrt(scaleY);

  let offsetX = 0;
  let offsetY = 0; // negative = jumping UP into air
  let bendAngle = 0.018 * Math.sin(t * 1.45 + seed * 1.7); // top-body organic curve
  let headBobY = 0;
  let extraRot = state.rot || 0;

  // 2. Locomotion & Dramatic Action Physics
  if (action === 'hopWalk') {
    const cadence = Math.max(5.5, Math.min(11.5, 6.2 + state.speed * 0.014));
    const phase = t * cadence + seed;
    const hop = Math.abs(Math.sin(phase));
    const hopArc = Math.pow(hop, 0.78);
    offsetY -= hopArc * (26 + Math.min(24, state.speed * 0.06));
    // Anticipatory squash near ground, vertical stretch mid-air
    const stretch = lerp(-0.085, 0.075, hopArc);
    scaleY *= (1 + stretch);
    scaleX *= (1 / Math.sqrt(1 + stretch));
    // Forward eager lean in travel direction
    const dir = state.vx >= 0 ? 1 : -1;
    bendAngle += dir * clamp(Math.abs(state.vx) * 0.00055, 0.03, 0.14);
    extraRot += Math.sin(phase) * 0.045;
  } else if (action === 'miniWalk') {
    // Tiny careful tip-toe steps (e.g. 小小趴 carefully holding hot herbal tea!)
    const phase = t * 10.5 + seed;
    const step = Math.abs(Math.sin(phase));
    offsetY -= step * 11;
    scaleY *= (1 + (step - 0.4) * 0.04);
    scaleX *= (1 / Math.sqrt(1 + (step - 0.4) * 0.04));
    bendAngle += Math.sin(phase) * 0.035;
  } else if (action === 'dash') {
    const dir = state.vx >= 0 ? 1 : -1;
    const spd = clamp(state.speed / 450, 0.3, 1.3);
    offsetY -= Math.abs(Math.sin(t * 14)) * 18 * spd;
    bendAngle += dir * 0.20 * spd;
    scaleX *= (1 + 0.08 * spd);
    scaleY *= (1 - 0.05 * spd);
  } else if (action === 'patAction') {
    // Quick playful forward lunge + crisp bounce-back
    const u = clamp(at / 0.55, 0, 1);
    const lunge = Math.sin(u * Math.PI) * Math.exp(-u * 0.7);
    const dir = state.flip ? -1 : 1;
    offsetX += dir * lunge * 54;
    offsetY -= Math.sin(u * Math.PI) * 20;
    bendAngle += dir * lunge * 0.22;
    scaleX *= (1 + lunge * 0.09);
    scaleY *= (1 - lunge * 0.07);
  } else if (action === 'tumbleSit') {
    // Knocked back onto bottom with 2 realistic plush bounces, then drooping
    const u = clamp(at / 1.15, 0, 1);
    let bounce = 0;
    if (u < 0.42) {
      const k = u / 0.42;
      bounce = Math.sin(k * Math.PI) * 68;
      extraRot -= Math.sin(k * Math.PI) * 0.26;
    } else if (u < 0.74) {
      const k = (u - 0.42) / 0.32;
      bounce = Math.sin(k * Math.PI) * 28;
      extraRot -= Math.sin(k * Math.PI) * 0.11;
    } else if (u < 0.92) {
      const k = (u - 0.74) / 0.18;
      bounce = Math.sin(k * Math.PI) * 9;
    }
    offsetY -= bounce;
    // Plop squash upon landing
    const impact = (Math.abs(u - 0.42) < 0.08 || Math.abs(u - 0.74) < 0.07) ? 1 : 0;
    const squat = u > 0.72 ? 0.09 : impact * 0.14;
    scaleY *= (1 - squat);
    scaleX *= (1 + squat * 0.85);
    bendAngle -= 0.06 * smoothstep01(0.5, 1.0, u);
  } else if (action === 'crying') {
    // Curled inward + rapid gentle plush sniffle shiver
    const shiver = Math.sin(t * 27 + seed) * 2.8;
    const sob = Math.max(0, Math.sin(t * 4.8 + seed));
    offsetX += shiver;
    scaleY *= (0.92 - sob * 0.045);
    scaleX *= (1.07 + sob * 0.035);
    bendAngle += -0.065 + Math.sin(t * 9.5) * 0.03;
  } else if (action === 'phoneAct') {
    // Cozy secret whispering to Grandpa with nervous-hopeful little tremble + earnest leans
    const tremble = Math.sin(t * 17 + seed) * 1.4;
    offsetX += tremble;
    bendAngle += 0.055 * Math.sin(t * 2.8 + seed) + rms * 0.09;
    scaleY *= (0.985 + rms * 0.05);
  } else if (action === 'proud') {
    // Confident puffed-chest strut (钱虎虎 showing off ribbon/bank!)
    const strut = Math.sin(t * 5.2 + seed);
    offsetY -= Math.max(0, strut) * 10;
    scaleY *= (1.045 + Math.max(0, strut) * 0.035);
    scaleX *= (0.975 - Math.max(0, strut) * 0.02);
    bendAngle += -0.045 + Math.sin(t * 2.6) * 0.04;
  } else if (action === 'sheepish') {
    // Timid little shrink + flustered side-sway (王抱抱 halted by puffin!)
    scaleY *= 0.935;
    scaleX *= 1.055;
    bendAngle += Math.sin(t * 6.5) * 0.055 - 0.04;
    offsetX += Math.sin(t * 14) * 1.6;
  } else if (action === 'command') {
    // Crisp decisive stance with wing point (puffin!)
    const u = clamp(at / 0.35, 0, 1);
    const snap = Ease.outBack(u);
    scaleY *= lerp(0.92, 1.04, snap);
    scaleX *= lerp(1.07, 0.98, snap);
    bendAngle += 0.07 * snap;
  } else if (action === 'cheer') {
    // Joyful celebratory bounce!
    const b = Math.abs(Math.sin(t * 7.8 + seed));
    offsetY -= b * 36;
    scaleY *= (0.94 + b * 0.14);
    scaleX *= (1.05 - b * 0.08);
    bendAngle += Math.sin(t * 7.8 + seed) * 0.08;
  } else if (action === 'stargaze') {
    // Cozy warm sway huddled under blankets looking up at the Milky Way
    bendAngle += -0.05 + Math.sin(t * 1.3 + seed) * 0.035;
    scaleY *= (1 + 0.02 * Math.sin(t * 1.9 + seed));
  }

  // 3. REAL-TIME VOICE RMS SPEECH ANIMATION (The secret to living actors!)
  const speechActive = rms > 0.035;
  if (speechActive) {
    const energy = clamp(rms * 1.35, 0, 1.0);
    const punch = clamp(rmsDelta * 2.4, 0, 0.9);
    const talkBounce = energy * 15 + punch * 11;
    offsetY -= talkBounce;
    headBobY -= energy * 14 + punch * 9;
    const sY = 1 + energy * 0.095 + punch * 0.065;
    scaleY *= sY;
    scaleX *= (1 / Math.sqrt(sY));
    // Expressive upper-body rhythmic emphasis nod following voice syllables
    bendAngle += Math.sin(t * 13.5 + seed) * (energy * 0.085) + punch * 0.045;
  }

  // 4. Snappy Stop-Motion Pop when swapping poses
  if (state.poseChangedAgo >= 0 && state.poseChangedAgo < 0.24) {
    const p = state.poseChangedAgo / 0.24;
    const pop = Math.sin(p * Math.PI) * (1 - p);
    scaleY *= (1 + pop * 0.14);
    scaleX *= (1 - pop * 0.09);
    offsetY -= pop * 16;
  }

  // 5. Project world position through 2.5D Multiplane Camera
  const proj = camera.project(state.x + offsetX, state.y, state.z);
  const drawScale = state.scale * proj.scale;
  const baseH = (img.naturalHeight || img.height) * drawScale;
  const baseW = (img.naturalWidth || img.width) * drawScale;

  const footX = proj.x;
  const footY = proj.y;
  const airLift = -offsetY * proj.scale; // positive when jumped up

  // 6. Dynamic Directional Ground Contact Shadow
  ctx.save();
  const jumpShadowShrink = clamp(1 - airLift / 220, 0.38, 1.0);
  const shadowRx = Math.max(24, baseW * 0.34 * jumpShadowShrink);
  const shadowRy = Math.max(9, shadowRx * 0.26);
  const lightShiftX = lighting && lighting.keyLightX != null
    ? clamp((footX - lighting.keyLightX) * 0.055, -36, 36)
    : 0;
  const shadowAlpha = (0.36 * jumpShadowShrink * state.opacity) *
    (lighting ? clamp(1 - (lighting.blackout || 0) * 0.55, 0.2, 1) : 1);

  const shGrad = ctx.createRadialGradient(
    footX + lightShiftX, footY + 4, shadowRx * 0.12,
    footX + lightShiftX, footY + 4, shadowRx
  );
  shGrad.addColorStop(0, `rgba(10, 14, 28, ${shadowAlpha.toFixed(3)})`);
  shGrad.addColorStop(0.65, `rgba(10, 14, 28, ${(shadowAlpha * 0.45).toFixed(3)})`);
  shGrad.addColorStop(1, 'rgba(10, 14, 28, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(footX + lightShiftX, footY + 4, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 7. Draw Articulated Mesh-Strip Plush Sprite (14 smooth horizontal strips for soft plush bend!)
  ctx.save();
  ctx.globalAlpha = clamp(state.opacity, 0, 1);

  // Subtle rim lift when speaking or illuminated by warm lantern/flashlight
  if (speechActive && (!lighting || (lighting.blackout || 0) < 0.85)) {
    ctx.shadowColor = 'rgba(255, 214, 138, 0.38)';
    ctx.shadowBlur = 18 * clamp(rms * 1.4, 0.2, 1.0);
  }

  ctx.translate(footX, footY - airLift);
  ctx.rotate(extraRot);
  const flipSign = state.flip ? -1 : 1;
  ctx.scale(flipSign * scaleX, scaleY);

  const strips = 14;
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const dstW = baseW;
  const dstH = baseH;
  const footBaseline = state.footBaselineY ?? 0.94;

  // Overlap strips by 1.5px to eliminate hairline seams under high-DPI scaling
  const overlapSrc = (srcH / strips) * 0.08;
  const overlapDst = (dstH / strips) * 0.08;

  for (let i = 0; i < strips; i++) {
    // v = 0 at top of head, v = 1 at bottom feet
    const v0 = i / strips;
    const v1 = (i + 1) / strips;
    const vm = (v0 + v1) * 0.5;
    const hFromFoot = Math.max(0, 1.0 - vm / footBaseline); // 0 at foot -> 1 at head

    // Quadratic plush flexibility curve (feet stay grounded, head bends gracefully!)
    const bendX = Math.sin(bendAngle) * Math.pow(hFromFoot, 1.75) * dstH * 0.42 * flipSign;
    // Extra head/ear speech bob in upper half
    const upperBob = headBobY * Math.pow(hFromFoot, 2.0) * proj.scale;
    // Subtle plush cheek puff when speaking
    const cheekPuff = speechActive && vm > 0.15 && vm < 0.55
      ? 1 + Math.sin(((vm - 0.15) / 0.4) * Math.PI) * rms * 0.045
      : 1.0;

    const sy = Math.max(0, v0 * srcH - (i > 0 ? overlapSrc : 0));
    const sh = Math.min(srcH - sy, (v1 - v0) * srcH + (i > 0 ? overlapSrc : 0) + (i < strips - 1 ? overlapSrc : 0));
    const dy = -dstH * footBaseline + v0 * dstH - (i > 0 ? overlapDst : 0) + upperBob;
    const dh = (v1 - v0) * dstH + (i > 0 ? overlapDst : 0) + (i < strips - 1 ? overlapDst : 0);
    const swStrip = dstW * cheekPuff;

    ctx.drawImage(
      img,
      0, sy, srcW, sh,
      -swStrip * 0.5 + bendX, dy, swStrip, dh
    );
  }
  ctx.restore();

  // 8. Hand-Drawn Plush Comic Micro-Emotes (positioned cleanly above head, never covering face or pendant!)
  if (state.emote) {
    drawComicEmote(ctx, state.emote, footX + (state.flip ? -baseW * 0.34 : baseW * 0.34), footY - airLift - baseH * 0.88, t, proj.scale);
  }

  // Return actor screen bounding info for lighting/flashlight interaction
  return {
    id, footX, footY, airLift,
    centerX: footX,
    centerY: footY - airLift - baseH * 0.48,
    width: baseW,
    height: baseH,
    speechActive
  };
}

function smoothstep01(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Hand-crafted warm painterly comic emotes (zero cheap emojis, crisp vector canvas art)
 */
function drawComicEmote(ctx, type, x, y, t, scale) {
  ctx.save();
  const s = clamp(scale, 0.55, 1.45);
  const bob = Math.sin(t * 7.2) * 6 * s;
  ctx.translate(x, y + bob);
  ctx.scale(s, s);

  if (type === 'exclaim') {
    const pulse = 1 + 0.12 * Math.sin(t * 14);
    ctx.scale(pulse, pulse);
    ctx.rotate(0.14);
    ctx.fillStyle = '#FFE07A';
    ctx.strokeStyle = '#6A3214';
    ctx.lineWidth = 4;
    // Exclamation bar
    ctx.beginPath();
    ctx.roundRect(-8, -46, 16, 36, 8);
    ctx.fill(); ctx.stroke();
    // Dot
    ctx.beginPath();
    ctx.arc(0, 6, 8.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (type === 'question') {
    ctx.rotate(Math.sin(t * 4) * 0.12);
    ctx.font = 'bold 54px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#2B3A62';
    ctx.fillStyle = '#FFE599';
    ctx.strokeText('?', 0, 6);
    ctx.fillText('?', 0, 6);
  } else if (type === 'tears') {
    // Twin lively comic teardrops popping outward
    for (let i = 0; i < 2; i++) {
      const phase = (t * 2.4 + i * 0.5) % 1.0;
      const side = i === 0 ? -1 : 1;
      const tx = side * (16 + phase * 38);
      const ty = 22 - Math.sin(phase * Math.PI) * 32 + phase * phase * 42;
      const alpha = Math.sin(phase * Math.PI);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(tx, ty);
      ctx.rotate(side * 0.5);
      ctx.fillStyle = '#92D8FF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.bezierCurveTo(8, 0, 8, 10, 0, 10);
      ctx.bezierCurveTo(-8, 10, -8, 0, 0, -11);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  } else if (type === 'sweat') {
    // Classic timid comic sweatdrop (for sheepish 王抱抱)
    const drop = (t * 1.4) % 1.0;
    ctx.translate(6, -12 + drop * 26);
    ctx.globalAlpha = 1 - drop * 0.4;
    ctx.fillStyle = '#A8E2FF';
    ctx.strokeStyle = '#385C8A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.bezierCurveTo(12, -2, 12, 14, 0, 14);
    ctx.bezierCurveTo(-12, 14, -12, -2, 0, -18);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-3.5, 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'sparkle') {
    // Proud four-point warm golden twinkles (for 钱虎虎's ribbon/bank pride!)
    for (let i = 0; i < 3; i++) {
      const p = 0.5 + 0.5 * Math.sin(t * 6 + i * 2.1);
      const ox = (i - 1) * 26;
      const oy = (i % 2 === 0 ? -18 : -34);
      const r = (9 + p * 8);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.fillStyle = i === 1 ? '#FFF4C2' : '#FFD166';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? r : r * 0.28;
        const ang = (k * Math.PI) / 4;
        if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (type === 'heart') {
    // Warm floating cozy hearts
    for (let i = 0; i < 2; i++) {
      const p = (t * 0.8 + i * 0.5) % 1.0;
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.92;
      ctx.translate((i === 0 ? -12 : 14) + Math.sin(p * 6) * 8, -p * 48);
      const hs = 0.7 + p * 0.45;
      ctx.scale(hs, hs);
      ctx.fillStyle = '#FF9A8B';
      ctx.strokeStyle = '#FFF0E6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-14, -4, -14, -18, 0, -9);
      ctx.bezierCurveTo(14, -18, 14, -4, 0, 8);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  } else if (type === 'music') {
    for (let i = 0; i < 2; i++) {
      const p = (t * 0.9 + i * 0.5) % 1.0;
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI);
      ctx.translate(i * 22 + Math.sin(p * 5) * 8, -p * 44);
      ctx.fillStyle = '#FFD678';
      ctx.strokeStyle = '#4A2B12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(-4, 6, 7, 5, -0.35, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2, 4); ctx.lineTo(2, -18); ctx.lineTo(14, -14);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

window.RigAnimator = {
  Ease,
  lerp,
  clamp,
  sampleTrack,
  drawLivingActor
};
