/* ==========================================================================
   plush-fallback.js — 高精致度正典程序化 HD-2D 毛绒精灵渲染器
   严格遵守 7 位家人原照/设定特征（绝不发光水滴、无怒眉 puffin、紧凑圆颊小毛斗、
   红黑虎纹+两虎牙钱虎虎、橙褐眼圈+窄黑颈线小小趴、V0.3羊绒衫爷爷奶奶）。
   在 @v2-art-lead 新精灵到达前即可呈现出极佳的微缩毛绒立体光影！
   ========================================================================== */
(function (global) {
  'use strict';

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 给毛绒形状添加柔和体积阴影与微细绒边
  function fillPlushOval(ctx, cx, cy, rx, ry, colLight, colMid, colDark, outline) {
    const g = ctx.createRadialGradient(cx - rx * 0.28, cy - ry * 0.32, rx * 0.1, cx, cy, Math.max(rx, ry) * 1.12);
    g.addColorStop(0, colLight);
    g.addColorStop(0.58, colMid);
    g.addColorStop(1, colDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 4.5;
      ctx.stroke();
    }
  }

  function addPlushHighlight(ctx, cx, cy, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 250, 238, ${alpha || 0.22})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCuteEye(ctx, x, y, r, mode) {
    ctx.save();
    if (mode === 'happy') {
      ctx.strokeStyle = '#251a14';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + 4, r * 1.05, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else if (mode === 'cry') {
      ctx.fillStyle = '#231914';
      ctx.beginPath();
      ctx.arc(x, y, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      // 泪汪汪大高光 + 晶莹泪珠
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(155, 220, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(x + r * 0.4, y + r * 1.05, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1f1612';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - r * 0.32, y - r * 0.34, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(x + r * 0.26, y + r * 0.26, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBlush(ctx, x, y, rx, ry, color) {
    ctx.save();
    ctx.fillStyle = color || 'rgba(240, 126, 118, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** 1. 小毛斗 — 紧凑饱满圆颊浅棕小狗，偏竖黑鼻，闭嘴无舌，红绳透明无光水滴 */
  function drawXiaomaodou(ctx, expr) {
    const cx = 256;
    // 脚丫
    fillPlushOval(ctx, cx - 54, 578, 36, 26, '#d9b58a', '#c39767', '#9b7146', '#6b4929');
    fillPlushOval(ctx, cx + 54, 578, 36, 26, '#d9b58a', '#c39767', '#9b7146', '#6b4929');
    // 软绒小身体（圆润修长小狗玩偶）
    fillPlushOval(ctx, cx, 466, 98, 124, '#e3c399', '#cba070', '#a67b4f', '#6b4929');
    // 肚皮浅绒
    fillPlushOval(ctx, cx, 476, 62, 76, '#f2dec0', '#e5cca6', '#d6b68a');

    // 小垂耳（紧贴头两侧）
    ctx.save();
    ctx.translate(cx - 102, 274); ctx.rotate(0.24);
    fillPlushOval(ctx, 0, 0, 38, 86, '#cba070', '#b48757', '#8b6138', '#6b4929');
    ctx.restore();
    ctx.save();
    ctx.translate(cx + 102, 274); ctx.rotate(-0.24);
    fillPlushOval(ctx, 0, 0, 38, 86, '#cba070', '#b48757', '#8b6138', '#6b4929');
    ctx.restore();

    // 紧凑饱满圆颊头部（绝不拉长！）
    fillPlushOval(ctx, cx, 250, 116, 102, '#e8caa2', '#d2a778', '#ad8154', '#6b4929');
    // 饱满双颊毛绒
    fillPlushOval(ctx, cx - 56, 286, 52, 42, '#ebd1ad', '#d7ae80', '#bb9063');
    fillPlushOval(ctx, cx + 56, 286, 52, 42, '#ebd1ad', '#d7ae80', '#bb9063');
    // 柔和口鼻部
    fillPlushOval(ctx, cx, 284, 54, 40, '#f3dfc2', '#e4c9a1', '#ccaa7d');

    // 偏竖大黑鼻（正典核心辨识）
    fillPlushOval(ctx, cx, 268, 22, 26, '#483b36', '#211917', '#100c0b');
    addPlushHighlight(ctx, cx - 6, 260, 7, 5, 0.45);

    // 闭嘴无舌（严守无舌铁律！）
    ctx.strokeStyle = '#3b281c';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, 294); ctx.lineTo(cx, 307);
    if (expr === 'cry') {
      ctx.moveTo(cx - 18, 315);
      ctx.quadraticCurveTo(cx, 304, cx + 18, 315);
    } else {
      ctx.moveTo(cx - 19, 305);
      ctx.quadraticCurveTo(cx - 9, 316, cx, 307);
      ctx.quadraticCurveTo(cx + 9, 316, cx + 19, 305);
    }
    ctx.stroke();

    // 眼睛
    const eyeMode = expr === 'happy' ? 'happy' : (expr === 'cry' ? 'cry' : 'normal');
    drawCuteEye(ctx, cx - 44, 238, 15, eyeMode);
    drawCuteEye(ctx, cx + 44, 238, 15, eyeMode);
    drawBlush(ctx, cx - 68, 276, 18, 11);
    drawBlush(ctx, cx + 68, 276, 18, 11);

    // 颈间红绳
    ctx.strokeStyle = '#c83434';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(cx, 336, 62, 0.34, Math.PI - 0.34);
    ctx.stroke();

    if (expr === 'calling') {
      // 举起透明水滴吊坠演戏打电话：胸前完全空白，红绳拉向举起的爪子，水滴纯净透明无任何发光！
      fillPlushOval(ctx, cx - 86, 442, 30, 56, '#dfbd92', '#c89b6a', '#a3784c', '#6b4929');
      // 举起的右爪
      ctx.save();
      ctx.translate(cx + 88, 368); ctx.rotate(-0.55);
      fillPlushOval(ctx, 0, 0, 28, 56, '#dfbd92', '#c89b6a', '#a3784c', '#6b4929');
      ctx.restore();
      // 红绳拉向爪尖
      ctx.strokeStyle = '#c83434';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 42, 376);
      ctx.quadraticCurveTo(cx + 84, 372, cx + 108, 332);
      ctx.stroke();
      // 纯净透明玻璃水滴（绝不发光！）
      drawPlainWaterDrop(ctx, cx + 114, 324, 15);
    } else {
      // 双手自然垂抱 + 胸前唯一透明无光水滴吊坠
      fillPlushOval(ctx, cx - 90, 446, 28, 58, '#dfbd92', '#c89b6a', '#a3784c', '#6b4929');
      fillPlushOval(ctx, cx + 90, 446, 28, 58, '#dfbd92', '#c89b6a', '#a3784c', '#6b4929');
      // 红绳垂至胸前水滴
      ctx.strokeStyle = '#c83434';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx, 397); ctx.lineTo(cx, 412);
      ctx.stroke();
      drawPlainWaterDrop(ctx, cx, 428, 16);
    }
  }

  /** 纯净透明无光水滴吊坠（绝不画外发光、绝不画魔法光环！） */
  function drawPlainWaterDrop(ctx, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.35);
    ctx.bezierCurveTo(x + r * 1.05, y - r * 0.1, x + r * 0.95, y + r * 1.05, x, y + r * 1.05);
    ctx.bezierCurveTo(x - r * 0.95, y + r * 1.05, x - r * 1.05, y - r * 0.1, x, y - r * 1.35);
    ctx.closePath();
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, 'rgba(235, 245, 252, 0.72)');
    g.addColorStop(0.55, 'rgba(205, 224, 238, 0.42)');
    g.addColorStop(1, 'rgba(182, 206, 222, 0.65)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(116, 138, 156, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // 细微玻璃反光点
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.28, y + r * 0.05, r * 0.18, r * 0.36, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** 2. 王抱抱 — 浅棕卷毛宽厚大狗，垂耳，偏横大黑鼻，宽长砖红垂舌，小太阳笑容 */
  function drawWangbaobao(ctx, expr) {
    const cx = 256;
    // 厚实双脚
    fillPlushOval(ctx, cx - 72, 578, 46, 30, '#cfa273', '#b88555', '#8c5e35', '#5d3c1e');
    fillPlushOval(ctx, cx + 72, 578, 46, 30, '#cfa273', '#b88555', '#8c5e35', '#5d3c1e');
    // 宽厚温暖大身子
    fillPlushOval(ctx, cx, 444, 138, 148, '#d9ad7c', '#c1905e', '#996a3f', '#5d3c1e');
    fillPlushOval(ctx, cx, 456, 86, 94, '#ebd0ab', '#dcba8e', '#c79e6e');
    // 卷毛质感圆簇（头顶与肩部）
    const curls = [[-72, 144, 34], [-28, 126, 38], [26, 126, 38], [72, 144, 34], [-108, 186, 32], [108, 186, 32]];
    for (const [ox, oy, r] of curls) {
      fillPlushOval(ctx, cx + ox, oy, r, r * 0.9, '#dfb688', '#c69564', '#9e6f44', '#6d4725');
    }
    // 大垂耳
    ctx.save(); ctx.translate(cx - 126, 256); ctx.rotate(0.18);
    fillPlushOval(ctx, 0, 0, 44, 98, '#c79563', '#ad7b4a', '#865930', '#5d3c1e');
    ctx.restore();
    ctx.save(); ctx.translate(cx + 126, 256); ctx.rotate(-0.18);
    fillPlushOval(ctx, 0, 0, 44, 98, '#c79563', '#ad7b4a', '#865930', '#5d3c1e');
    ctx.restore();

    // 宽厚大狗头
    fillPlushOval(ctx, cx, 236, 128, 108, '#e1b88a', '#c99867', '#a27246', '#5d3c1e');
    // 宽口鼻区
    fillPlushOval(ctx, cx, 272, 84, 52, '#f0d8b6', '#e0be92', '#c8a072');
    // 宽长砖红垂舌（王抱抱标志！）
    roundRect(ctx, cx - 22, 294, 44, 58, 22);
    const tg = ctx.createLinearGradient(cx, 294, cx, 352);
    tg.addColorStop(0, '#d8665a');
    tg.addColorStop(1, '#b6473d');
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = '#752b25';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(117,43,37,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx, 298); ctx.lineTo(cx, 336); ctx.stroke();

    // 偏横大黑鼻
    fillPlushOval(ctx, cx, 254, 38, 24, '#443934', '#1d1614', '#0e0a09');
    addPlushHighlight(ctx, cx - 10, 248, 12, 5, 0.4);

    // 笑嘴弧
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(cx - 34, 292);
    ctx.quadraticCurveTo(cx, 308, cx + 34, 292);
    ctx.stroke();

    // 小太阳温暖眼睛
    const em = expr === 'happy' || expr === 'lantern' ? 'happy' : 'normal';
    drawCuteEye(ctx, cx - 50, 212, 16, em);
    drawCuteEye(ctx, cx + 50, 212, 16, em);
    drawBlush(ctx, cx - 80, 252, 22, 12);
    drawBlush(ctx, cx + 80, 252, 22, 12);

    if (expr === 'sheepish') {
      // 心虚小汗滴
      ctx.fillStyle = '#9dd8ff';
      ctx.beginPath();
      ctx.moveTo(cx + 88, 172);
      ctx.quadraticCurveTo(cx + 100, 198, cx + 88, 206);
      ctx.quadraticCurveTo(cx + 76, 198, cx + 88, 172);
      ctx.fill();
    }

    // 双臂
    fillPlushOval(ctx, cx - 122, 430, 36, 74, '#d9ad7c', '#c1905e', '#996a3f', '#5d3c1e');
    fillPlushOval(ctx, cx + 122, 430, 36, 74, '#d9ad7c', '#c1905e', '#996a3f', '#5d3c1e');
  }

  /** 3. puffin — 黑白海鹦，蓝绿眼圈温柔柔和（绝无怒眉！），红/黄/浅灰三色大嘴，长黑翅，橙三瓣脚 */
  function drawPuffin(ctx, expr) {
    const cx = 256;
    // 橙色三瓣脚
    for (const side of [-1, 1]) {
      const fx = cx + side * 52;
      ctx.fillStyle = '#ee7b2e';
      ctx.strokeStyle = '#994211';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx, 548);
      ctx.lineTo(fx - 34, 594);
      ctx.quadraticCurveTo(fx - 12, 602, fx, 592);
      ctx.quadraticCurveTo(fx + 12, 602, fx + 34, 594);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // 长黑翅膀（command 时一翅干脆抬起指挥）
    ctx.save();
    ctx.translate(cx - 112, 412); ctx.rotate(0.22);
    fillPlushOval(ctx, 0, 0, 36, 118, '#3f444f', '#242830', '#14171c', '#0c0e12');
    ctx.restore();
    ctx.save();
    if (expr === 'command') {
      ctx.translate(cx + 126, 368); ctx.rotate(-0.88);
    } else {
      ctx.translate(cx + 112, 412); ctx.rotate(-0.22);
    }
    fillPlushOval(ctx, 0, 0, 36, 118, '#3f444f', '#242830', '#14171c', '#0c0e12');
    ctx.restore();

    // 圆胖黑背身体 + 纯白圆润肚皮
    fillPlushOval(ctx, cx, 424, 118, 146, '#3b404c', '#22262e', '#14171c', '#0e1014');
    fillPlushOval(ctx, cx, 444, 90, 120, '#ffffff', '#f4f2ec', '#dfd9ce');

    // 黑顶头部 + 干净白色脸盘
    fillPlushOval(ctx, cx, 232, 108, 102, '#3c424f', '#21252e', '#14171c', '#0e1014');
    fillPlushOval(ctx, cx, 254, 92, 80, '#ffffff', '#f7f5f0', '#e2ddd4');

    // 蓝绿眼圈（柔和圆润，绝对无怒眉！）
    fillPlushOval(ctx, cx - 48, 224, 28, 24, '#79c7c4', '#4ea7a8', '#337d82');
    fillPlushOval(ctx, cx + 48, 224, 28, 24, '#79c7c4', '#4ea7a8', '#337d82');
    drawCuteEye(ctx, cx - 48, 224, 13.5, expr === 'happy' ? 'happy' : 'normal');
    drawCuteEye(ctx, cx + 48, 224, 13.5, expr === 'happy' ? 'happy' : 'normal');

    // 红 / 黄 / 浅灰三色大嘴（puffin 标志核心！）
    // 浅灰嘴根侧片
    fillPlushOval(ctx, cx, 266, 46, 36, '#d6dce0', '#b7c0c7', '#8f99a1', '#4f575e');
    // 明黄中带
    ctx.fillStyle = '#f6cc46';
    ctx.beginPath();
    ctx.moveTo(cx - 24, 244);
    ctx.quadraticCurveTo(cx, 234, cx + 24, 244);
    ctx.lineTo(cx + 18, 304);
    ctx.quadraticCurveTo(cx, 314, cx - 18, 304);
    ctx.closePath();
    ctx.fill();
    // 鲜红前端嘴尖
    ctx.fillStyle = '#e54d38';
    ctx.strokeStyle = '#8b2419';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 14, 250);
    ctx.quadraticCurveTo(cx, 244, cx + 14, 250);
    ctx.quadraticCurveTo(cx + 22, 290, cx, 316);
    ctx.quadraticCurveTo(cx - 22, 290, cx - 14, 250);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  /** 4. 钱虎虎 — 中国红短绒小老虎，黑王字+两黄额点，奶黄胖颊，两颗小虎牙，红黑尖尾，金软圆牌 */
  function drawQianhuhu(ctx, expr) {
    const cx = 256;
    // 红黑条纹尖尾
    ctx.save();
    ctx.strokeStyle = '#c82628';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 80, 520);
    ctx.bezierCurveTo(cx + 165, 505, cx + 178, 425, cx + 142, 392);
    ctx.stroke();
    ctx.strokeStyle = '#201818';
    ctx.lineWidth = 8;
    ctx.setLineDash([10, 14]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 圆润小脚
    fillPlushOval(ctx, cx - 50, 578, 36, 26, '#dc3c38', '#c42424', '#921618', '#5c0f12');
    fillPlushOval(ctx, cx + 50, 578, 36, 26, '#dc3c38', '#c42424', '#921618', '#5c0f12');
    // 中国红短绒身子 + 奶黄圆肚
    fillPlushOval(ctx, cx, 464, 102, 120, '#e3433d', '#c92525', '#9a181a', '#5c0f12');
    fillPlushOval(ctx, cx, 474, 66, 76, '#fff0c8', '#f5dca4', '#e0bf7e');

    // 圆小虎耳（内黄）
    fillPlushOval(ctx, cx - 82, 166, 36, 34, '#e0403a', '#c72424', '#941719', '#5c0f12');
    fillPlushOval(ctx, cx - 82, 168, 18, 17, '#fce2a0', '#f0ca76', '#d8ae58');
    fillPlushOval(ctx, cx + 82, 166, 36, 34, '#e0403a', '#c72424', '#941719', '#5c0f12');
    fillPlushOval(ctx, cx + 82, 168, 18, 17, '#fce2a0', '#f0ca76', '#d8ae58');

    // 圆虎头
    fillPlushOval(ctx, cx, 252, 114, 102, '#e64740', '#cd2727', '#9b181a', '#5c0f12');
    // 两侧黑色虎斑纹
    ctx.strokeStyle = '#221818';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + s * 106, 232); ctx.lineTo(cx + s * 82, 240); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + s * 108, 258); ctx.lineTo(cx + s * 84, 260); ctx.stroke();
    }
    // 额头黑“王”字
    ctx.strokeStyle = '#1f1616';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(cx - 24, 178); ctx.lineTo(cx + 24, 178);
    ctx.moveTo(cx - 18, 194); ctx.lineTo(cx + 18, 194);
    ctx.moveTo(cx - 24, 210); ctx.lineTo(cx + 24, 210);
    ctx.moveTo(cx, 178); ctx.lineTo(cx, 210);
    ctx.stroke();
    // 两颗标志黄色额点
    ctx.fillStyle = '#ffd966';
    ctx.beginPath(); ctx.arc(cx - 38, 198, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 38, 198, 9, 0, Math.PI * 2); ctx.fill();

    // 奶黄胖颊
    fillPlushOval(ctx, cx - 34, 294, 42, 32, '#fff2cf', '#f7dfa8', '#e3c382');
    fillPlushOval(ctx, cx + 34, 294, 42, 32, '#fff2cf', '#f7dfa8', '#e3c382');
    // 粉黑小虎鼻
    fillPlushOval(ctx, cx, 276, 16, 12, '#4c2c2c', '#261717', '#140c0c');
    // 笑嘴 + 两颗萌萌小虎牙！
    ctx.strokeStyle = '#331818';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 26, 298);
    ctx.quadraticCurveTo(cx, 314, cx + 26, 298);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(cx - 18, 302); ctx.lineTo(cx - 11, 316); ctx.lineTo(cx - 4, 304); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 18, 302); ctx.lineTo(cx + 11, 316); ctx.lineTo(cx + 4, 304); ctx.closePath(); ctx.fill();

    drawCuteEye(ctx, cx - 44, 246, 14.5, expr === 'happy' || expr === 'ribbon' ? 'happy' : 'normal');
    drawCuteEye(ctx, cx + 44, 246, 14.5, expr === 'happy' || expr === 'ribbon' ? 'happy' : 'normal');
    drawBlush(ctx, cx - 68, 278, 16, 10, 'rgba(255, 190, 120, 0.45)');
    drawBlush(ctx, cx + 68, 278, 16, 10, 'rgba(255, 190, 120, 0.45)');

    // 胸前洋气金色软圆牌
    fillPlushOval(ctx, cx, 404, 28, 28, '#fff1a8', '#f0be4a', '#be8422', '#7e5010');
    ctx.fillStyle = '#7e5010';
    ctx.font = 'bold 24px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('虎', cx, 405);

    // ribbon 表情：右爪腕侧系一朵洋气金丝带蝴蝶结（绝不遮挡额头黑王字与两黄额点！）
    if (expr === 'ribbon') {
      ctx.fillStyle = '#ffd562';
      ctx.strokeStyle = '#a46c15';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx + 82, 412, 20, 11, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx + 114, 418, 20, 11, 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 98, 415, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // 双爪
    fillPlushOval(ctx, cx - 92, 444, 28, 52, '#e3433d', '#c92525', '#9a181a', '#5c0f12');
    fillPlushOval(ctx, cx + 92, 444, 28, 52, '#e3433d', '#c92525', '#9a181a', '#5c0f12');
  }

  /** 5. 小小趴 — 娇小圆润，黑白软绒，橙褐眼圈，橙嘴+双细黄倒U弧线+宽深灰嘴根，窄黑颈线，小橙脚 */
  function drawXiaoxiaopa(ctx, expr) {
    const cx = 256;
    // 小小圆润橙脚（整体比大人更娇小，画在偏下基线）
    fillPlushOval(ctx, cx - 36, 586, 24, 15, '#ff9c48', '#ee7a24', '#b8500d', '#7c3206');
    fillPlushOval(ctx, cx + 36, 586, 24, 15, '#ff9c48', '#ee7a24', '#b8500d', '#7c3206');
    // 小黑圆翅
    ctx.save(); ctx.translate(cx - 88, 466); ctx.rotate(0.28);
    fillPlushOval(ctx, 0, 0, 26, 66, '#3a3e48', '#22262e', '#13161b', '#0b0d10');
    ctx.restore();
    ctx.save(); ctx.translate(cx + 88, 466); ctx.rotate(-0.28);
    fillPlushOval(ctx, 0, 0, 26, 66, '#3a3e48', '#22262e', '#13161b', '#0b0d10');
    ctx.restore();

    // 圆滚滚黑白身子
    fillPlushOval(ctx, cx, 476, 94, 108, '#393e48', '#22252e', '#14171c', '#0d0f13');
    fillPlushOval(ctx, cx, 492, 74, 88, '#ffffff', '#f6f3ed', '#e1dcd2');

    // 窄黑颈线（小小趴标志特征！）
    ctx.strokeStyle = '#1b1e25';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, 386, 62, 0.42, Math.PI - 0.42);
    ctx.stroke();

    // 娇小圆润白脸黑帽头
    fillPlushOval(ctx, cx, 326, 92, 86, '#383d47', '#21252e', '#14171c', '#0d0f13');
    fillPlushOval(ctx, cx, 342, 80, 68, '#ffffff', '#f7f4ee', '#e4dfd5');

    // 橙褐眼圈（区分于妈妈 puffin 的蓝绿眼圈！）
    fillPlushOval(ctx, cx - 38, 324, 24, 20, '#e89652', '#cc7230', '#964c1a');
    fillPlushOval(ctx, cx + 38, 324, 24, 20, '#e89652', '#cc7230', '#964c1a');
    drawCuteEye(ctx, cx - 38, 324, 12, expr === 'happy' || expr === 'tea' ? 'happy' : 'normal');
    drawCuteEye(ctx, cx + 38, 324, 12, expr === 'happy' || expr === 'tea' ? 'happy' : 'normal');

    // 宽深灰嘴根 + 橙嘴面 + 双细黄倒U弧线
    fillPlushOval(ctx, cx, 354, 34, 24, '#6d737c', '#4d535c', '#333840', '#23272e');
    fillPlushOval(ctx, cx, 358, 22, 19, '#ff983c', '#eb741c', '#b94e0a', '#7c3206');
    ctx.strokeStyle = '#ffe568';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, 360, 14, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, 368, 11, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    if (expr === 'tea') {
      // 捧着一杯桂花陈皮热茶（带淡淡温热白气）
      roundRect(ctx, cx - 34, 464, 68, 50, 14);
      ctx.fillStyle = '#e7c69d';
      ctx.fill();
      ctx.strokeStyle = '#8b5e36';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#d4862a';
      ctx.fillRect(cx - 26, 470, 52, 8);
      ctx.strokeStyle = 'rgba(255,250,238,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 10, 456); ctx.quadraticCurveTo(cx - 18, 440, cx - 8, 428);
      ctx.moveTo(cx + 10, 456); ctx.quadraticCurveTo(cx + 18, 440, cx + 8, 428);
      ctx.stroke();
    }
  }

  /** 6. 波波哥爷爷 — V0.3 毛绒布偶，偏分短发、浓眉、抿嘴笑、深浅蓝拼色圆领羊绒衫 */
  function drawBoboge(ctx, expr) {
    const cx = 256;
    // 深蓝布偶裤腿与小鞋
    fillPlushOval(ctx, cx - 44, 576, 34, 24, '#43536b', '#2c394d', '#1c2533', '#121822');
    fillPlushOval(ctx, cx + 44, 576, 34, 24, '#43536b', '#2c394d', '#1c2533', '#121822');
    // 深浅蓝拼色圆领羊绒衫（V0.3 正典服装！）
    fillPlushOval(ctx, cx, 450, 112, 134, '#365682', '#264268', '#1a2f4d', '#112036');
    // 胸上浅雾蓝拼色块
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, 450, 110, 132, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#7fa9cf';
    ctx.fillRect(cx - 120, 316, 240, 108);
    // 羊绒针织罗纹圆领
    ctx.strokeStyle = '#254065';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(cx, 338, 44, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.restore();

    // 手臂
    fillPlushOval(ctx, cx - 106, 442, 30, 66, '#7ba4ca', '#395b88', '#223b5d', '#122036');
    fillPlushOval(ctx, cx + 106, 442, 30, 66, '#7ba4ca', '#395b88', '#223b5d', '#122036');
    fillPlushOval(ctx, cx - 106, 498, 22, 20, '#fce0c4', '#efc8a4', '#d4a67d');
    fillPlushOval(ctx, cx + 106, 498, 22, 20, '#fce0c4', '#efc8a4', '#d4a67d');

    // 圆润布偶头（暖肤布料质感）
    fillPlushOval(ctx, cx, 238, 104, 98, '#fde4cb', '#f0cca8', '#d4a87f', '#8e623f');
    // 偏分短发（绒布短发）
    ctx.fillStyle = '#322b28';
    ctx.strokeStyle = '#1b1715';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, 212, 104, Math.PI * 1.04, Math.PI * 1.96);
    ctx.quadraticCurveTo(cx + 42, 198, cx - 18, 174);
    ctx.quadraticCurveTo(cx - 64, 198, cx - 102, 212);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 慈祥浓眉
    ctx.strokeStyle = '#2e2623';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 64, 214); ctx.quadraticCurveTo(cx - 42, 204, cx - 22, 212); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 22, 212); ctx.quadraticCurveTo(cx + 42, 204, cx + 64, 214); ctx.stroke();

    drawCuteEye(ctx, cx - 42, 240, 12.5, expr === 'happy' ? 'happy' : 'normal');
    drawCuteEye(ctx, cx + 42, 240, 12.5, expr === 'happy' ? 'happy' : 'normal');
    drawBlush(ctx, cx - 64, 266, 17, 10);
    drawBlush(ctx, cx + 64, 266, 17, 10);
    // 温和抿嘴笑
    ctx.strokeStyle = '#5c3926';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 282);
    ctx.quadraticCurveTo(cx, 296, cx + 22, 282);
    ctx.stroke();
  }

  /** 7. 焙焙鸡奶奶 — V0.3 毛绒布偶，贴脸短发、细金框眼镜、弯眼笑、冰蓝半高领羊绒衫 */
  function drawBeibeiji(ctx, expr) {
    const cx = 256;
    fillPlushOval(ctx, cx - 40, 578, 32, 22, '#627386', '#48596c', '#313d4c', '#1e2630');
    fillPlushOval(ctx, cx + 40, 578, 32, 22, '#627386', '#48596c', '#313d4c', '#1e2630');

    // 冰蓝半高领羊绒衫（V0.3 正典服装！）
    fillPlushOval(ctx, cx, 456, 102, 126, '#c8e5f5', '#a2cde6', '#7ba9c6', '#4d738d');
    // 半高领
    roundRect(ctx, cx - 42, 322, 84, 42, 16);
    ctx.fillStyle = '#b4daee';
    ctx.fill();
    ctx.strokeStyle = '#5b839e';
    ctx.lineWidth = 4;
    ctx.stroke();

    // 手臂
    fillPlushOval(ctx, cx - 98, 448, 28, 62, '#c8e5f5', '#a2cde6', '#7ba9c6', '#4d738d');
    fillPlushOval(ctx, cx + 98, 448, 28, 62, '#c8e5f5', '#a2cde6', '#7ba9c6', '#4d738d');
    fillPlushOval(ctx, cx - 98, 502, 20, 18, '#fde3cc', '#efc8a6', '#d4a680');
    fillPlushOval(ctx, cx + 98, 502, 20, 18, '#fde3cc', '#efc8a6', '#d4a680');

    // 贴脸温柔短发（底层）
    fillPlushOval(ctx, cx, 232, 114, 106, '#483b36', '#332926', '#211a18', '#15100f');
    // 圆润温暖面庞
    fillPlushOval(ctx, cx, 244, 94, 90, '#fee6d0', '#f1cea9', '#d6aa82', '#8f6441');
    // 刘海与贴脸短发弧
    ctx.fillStyle = '#3a2f2b';
    ctx.beginPath();
    ctx.arc(cx, 214, 98, Math.PI * 1.08, Math.PI * 1.92);
    ctx.quadraticCurveTo(cx + 30, 198, cx - 28, 192);
    ctx.quadraticCurveTo(cx - 72, 208, cx - 94, 218);
    ctx.closePath();
    ctx.fill();

    // 弯眼笑（温柔慈祥）
    drawCuteEye(ctx, cx - 38, 244, 13, 'happy');
    drawCuteEye(ctx, cx + 38, 244, 13, 'happy');

    // 细金框眼镜（焙焙鸡标志！）
    ctx.strokeStyle = '#d4a648';
    ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.arc(cx - 38, 246, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 38, 246, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 12, 246); ctx.lineTo(cx + 12, 246); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath(); ctx.arc(cx - 38, 246, 24, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 38, 246, 24, 0, Math.PI * 2); ctx.fill();

    drawBlush(ctx, cx - 58, 272, 15, 9);
    drawBlush(ctx, cx + 58, 272, 15, 9);
    // 慈爱微笑
    ctx.strokeStyle = '#683f2c';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 20, 286);
    ctx.quadraticCurveTo(cx, 302, cx + 20, 286);
    ctx.stroke();
  }

  function renderPlushSprite(charId, expr) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 640;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);

    switch (charId) {
      case 'xiaomaodou': drawXiaomaodou(ctx, expr); break;
      case 'wangbaobao': drawWangbaobao(ctx, expr); break;
      case 'puffin': drawPuffin(ctx, expr); break;
      case 'qianhuhu': drawQianhuhu(ctx, expr); break;
      case 'xiaoxiaopa': drawXiaoxiaopa(ctx, expr); break;
      case 'boboge': drawBoboge(ctx, expr); break;
      case 'beibeiji': drawBeibeiji(ctx, expr); break;
      default: drawXiaomaodou(ctx, expr); break;
    }
    return c;
  }

  global.V2PlushFallback = {
    renderPlushSprite
  };
})(window);
