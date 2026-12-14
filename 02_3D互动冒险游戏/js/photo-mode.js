/* ==========================================================================
   photo-mode.js — 真实 3D 轨道环绕相机摄影棚 + 队形/表情/流星雨 + 1920x1080 PNG 导出
   全面适配 Mac 鼠标拖拽/滚轮缩放一键下载 + iPhone/iPad 单指旋转/双指缩放/长按相册保存弹窗！
   ========================================================================== */
(function (global) {
  'use strict';

  const FORMATIONS = [
    {
      name: '天窗星夜围炉',
      target: new THREE.Vector3(0.1, 4.45, -4.6),
      radius: 6.4, polar: 1.38, azimuth: 0.04,
      slots: {
        boboge:     [-2.25, 3.2, -5.25],
        beibeiji:   [-1.12, 3.2, -5.35],
        wangbaobao: [0.12, 3.2, -5.4],
        puffin:     [1.35, 3.2, -5.3],
        qianhuhu:   [2.42, 3.2, -5.05],
        xiaomaodou: [-0.88, 3.2, -3.65],
        xiaoxiaopa: [1.05, 3.2, -3.65]
      }
    },
    {
      name: '银河仰望全景阵',
      target: new THREE.Vector3(0.1, 4.85, -5.1),
      radius: 5.8, polar: 1.48, azimuth: -0.12,
      slots: {
        wangbaobao: [-2.35, 3.2, -5.0],
        puffin:     [-1.25, 3.2, -5.1],
        boboge:     [-0.05, 3.2, -5.25],
        beibeiji:   [1.15, 3.2, -5.2],
        qianhuhu:   [2.25, 3.2, -4.95],
        xiaomaodou: [-0.75, 3.2, -3.55],
        xiaoxiaopa: [0.85, 3.2, -3.55]
      }
    },
    {
      name: '微缩暖屋全家夜',
      target: new THREE.Vector3(0.0, 2.2, 0.2),
      radius: 17.5, polar: 1.08, azimuth: 0.24,
      slots: {
        wangbaobao: [-2.4, 0, 2.6],
        puffin:     [1.1, 0, 2.6],
        xiaomaodou: [-0.7, 0, 4.7],
        qianhuhu:   [9.1, 0, 2.8],
        xiaoxiaopa: [-9.0, 0, -1.2],
        boboge:     [-6.7, 0, -4.2],
        beibeiji:   [-8.5, 0, -4.2]
      }
    },
    {
      name: '天窗亲密挤一团',
      target: new THREE.Vector3(0.1, 4.35, -4.5),
      radius: 5.5, polar: 1.42, azimuth: 0.14,
      slots: {
        boboge:     [-1.8, 3.2, -4.95],
        beibeiji:   [-0.85, 3.2, -5.0],
        wangbaobao: [0.15, 3.2, -5.05],
        puffin:     [1.15, 3.2, -4.95],
        qianhuhu:   [-1.7, 3.2, -3.55],
        xiaomaodou: [0.05, 3.2, -3.45],
        xiaoxiaopa: [1.55, 3.2, -3.55]
      }
    }
  ];

  const EXPRESSION_PRESETS = [
    {
      name: '全员星夜笑脸',
      map: {
        xiaomaodou: 'happy', wangbaobao: 'happy', puffin: 'happy',
        qianhuhu: 'ribbon', xiaoxiaopa: 'tea', boboge: 'happy', beibeiji: 'happy'
      }
    },
    {
      name: '暖灯大冒险高光',
      map: {
        xiaomaodou: 'calling', wangbaobao: 'lantern', puffin: 'command',
        qianhuhu: 'ribbon', xiaoxiaopa: 'tea', boboge: 'happy', beibeiji: 'happy'
      }
    },
    {
      name: '自然乖巧摆拍',
      map: {
        xiaomaodou: 'idle', wangbaobao: 'idle', puffin: 'idle',
        qianhuhu: 'idle', xiaoxiaopa: 'idle', boboge: 'idle', beibeiji: 'idle'
      }
    }
  ];

  function createPhotoStudio(renderer, scene, camera, world, charSys) {
    const studio = {
      active: false,
      formationIdx: 0,
      exprIdx: 0,
      azimuth: 0.08,
      polar: 1.25,
      radius: 6.4,
      targetAzimuth: 0.08,
      targetPolar: 1.25,
      targetRadius: 6.4,
      target: new THREE.Vector3(0.15, 4.15, -4.1),
      smoothTarget: new THREE.Vector3(0.15, 4.15, -4.1),
      dragging: false,
      lastPointer: { x: 0, y: 0 },
      pinchDist: 0,
      savedPositions: {},
      domCanvas: renderer.domElement
    };

    studio.enter = function () {
      if (studio.active) return;
      studio.active = true;
      // 备份当前站位，退出摄影棚后无缝还原探索位置
      studio.savedPositions = {};
      Object.keys(charSys.chars).forEach((id) => {
        studio.savedPositions[id] = charSys.chars[id].pos.clone();
      });
      // 确保四盏灯全亮、天窗全开、雨停见银河！
      world.setLampLit('living', true);
      world.setLampLit('bank', true);
      world.setLampLit('study', true);
      world.setLampLit('attic', true);
      world.skylight.targetOpen = 1;
      world.skylight.openProgress = 1;
      world.rain.targetOpacity = 0;
      charSys.flashlightOn = false;
      charSys.lanternOn = false;

      studio.applyFormation(0, true);
      studio.applyExpressions(0);
      if (global.V2Audio) {
        global.V2Audio.setChapter(4);
        global.V2Audio.setRainLevel(0);
        global.V2Audio.playWindChime();
      }
    };

    studio.exit = function () {
      if (!studio.active) return;
      studio.active = false;
      Object.keys(studio.savedPositions).forEach((id) => {
        const p = studio.savedPositions[id];
        charSys.teleportChar(id, p.x, p.y, p.z);
      });
      charSys.flashlightOn = true;
      charSys.lanternOn = true;
    };

    studio.applyFormation = function (idx, instant) {
      studio.formationIdx = (idx + FORMATIONS.length) % FORMATIONS.length;
      const f = FORMATIONS[studio.formationIdx];
      studio.target.copy(f.target);
      studio.targetAzimuth = f.azimuth;
      studio.targetPolar = f.polar;
      studio.targetRadius = f.radius;
      if (instant) {
        studio.azimuth = f.azimuth;
        studio.polar = f.polar;
        studio.radius = f.radius;
        studio.smoothTarget.copy(f.target);
      }
      Object.keys(f.slots).forEach((id) => {
        const s = f.slots[id];
        if (instant) charSys.teleportChar(id, s[0], s[1], s[2]);
        else charSys.moveCharTo(id, s[0], s[1], s[2]);
        charSys.bounce(id, 0.25);
      });
      return f.name;
    };

    studio.nextFormation = function () {
      return studio.applyFormation(studio.formationIdx + 1);
    };

    studio.applyExpressions = function (idx) {
      studio.exprIdx = (idx + EXPRESSION_PRESETS.length) % EXPRESSION_PRESETS.length;
      const p = EXPRESSION_PRESETS[studio.exprIdx];
      Object.keys(p.map).forEach((id) => {
        charSys.setExpression(id, p.map[id]);
      });
      return p.name;
    };

    studio.nextExpressions = function () {
      return studio.applyExpressions(studio.exprIdx + 1);
    };

    studio.zoomBy = function (delta) {
      studio.targetRadius = THREE.MathUtils.clamp(studio.targetRadius + delta, 3.6, 22);
    };

    studio.triggerMeteors = function () {
      world.triggerMeteorShower(16);
      if (global.V2Audio) global.V2Audio.playWindChime();
    };

    /**
     * 拍摄并导出真正的 1920×1080 高清全家福 PNG！
     * 兼容 Mac 桌面一键下载 + iPhone/iPad Safari 预览弹窗长按保存相册！
     */
    studio.captureHighResPNG = function () {
      if (global.V2Audio) global.V2Audio.playShutter();

      const prevW = renderer.domElement.clientWidth || window.innerWidth;
      const prevH = renderer.domElement.clientHeight || window.innerHeight;
      const prevPR = renderer.getPixelRatio();
      const prevAspect = camera.aspect;

      // 离屏瞬间切至 1920×1080 渲染 1 帧极清画面
      renderer.setPixelRatio(1);
      renderer.setSize(1920, 1080, false);
      camera.aspect = 1920 / 1080;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);

      // 合成纪念明信片角标（不遮挡主体）
      const out = document.createElement('canvas');
      out.width = 1920;
      out.height = 1080;
      const ctx = out.getContext('2d');
      ctx.drawImage(renderer.domElement, 0, 0, 1920, 1080);

      // 还原屏幕尺寸
      renderer.setPixelRatio(prevPR);
      renderer.setSize(prevW, prevH, false);
      camera.aspect = prevAspect;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);

      // 细腻暗角与底部烫金纪念题签
      const vig = ctx.createRadialGradient(960, 540, 480, 960, 540, 1120);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(7,12,26,0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, 1920, 1080);

      ctx.strokeStyle = 'rgba(247, 211, 134, 0.42)';
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 28, 1864, 1024);

      // 左下角雅致水标
      ctx.fillStyle = 'rgba(13, 24, 46, 0.56)';
      ctx.beginPath();
      ctx.roundRect(54, 962, 540, 68, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(247, 211, 134, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fde4a6';
      ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦ 抱抱一家 · 停电夜的星光大冒险', 78, 996);

      ctx.fillStyle = 'rgba(255, 244, 218, 0.85)';
      ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(FORMATIONS[studio.formationIdx].name + ' · 3D星夜纪念照', 1862, 996);

      return out.toDataURL('image/png');
    };

    // 绑定桌面鼠标拖拽/滚轮 & 移动端单指旋转/双指缩放事件
    function bindControls() {
      const el = studio.domCanvas;

      el.addEventListener('pointerdown', (e) => {
        if (!studio.active) return;
        studio.dragging = true;
        studio.lastPointer.x = e.clientX;
        studio.lastPointer.y = e.clientY;
      });
      window.addEventListener('pointermove', (e) => {
        if (!studio.active || !studio.dragging) return;
        const dx = e.clientX - studio.lastPointer.x;
        const dy = e.clientY - studio.lastPointer.y;
        studio.lastPointer.x = e.clientX;
        studio.lastPointer.y = e.clientY;
        studio.targetAzimuth -= dx * 0.0075;
        studio.targetPolar = THREE.MathUtils.clamp(studio.targetPolar - dy * 0.006, 0.58, 1.56);
      });
      window.addEventListener('pointerup', () => { studio.dragging = false; });

      el.addEventListener('wheel', (e) => {
        if (!studio.active) return;
        e.preventDefault();
        studio.zoomBy(e.deltaY * 0.008);
      }, { passive: false });

      // 双指捏合缩放（iPhone / iPad Safari 丝滑支持）
      el.addEventListener('touchstart', (e) => {
        if (!studio.active) return;
        if (e.touches.length === 2) {
          studio.dragging = false;
          studio.pinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      }, { passive: true });
      el.addEventListener('touchmove', (e) => {
        if (!studio.active) return;
        if (e.touches.length === 2) {
          e.preventDefault();
          const d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          if (studio.pinchDist > 0) {
            studio.zoomBy((studio.pinchDist - d) * 0.032);
          }
          studio.pinchDist = d;
        }
      }, { passive: false });
    }
    bindControls();

    studio.updateCamera = function (dt) {
      if (!studio.active) return;
      studio.azimuth += (studio.targetAzimuth - studio.azimuth) * Math.min(1, dt * 8);
      studio.polar += (studio.targetPolar - studio.polar) * Math.min(1, dt * 8);
      studio.radius += (studio.targetRadius - studio.radius) * Math.min(1, dt * 8);
      studio.smoothTarget.lerp(studio.target, Math.min(1, dt * 6));

      const sinP = Math.sin(studio.polar);
      const cx = studio.smoothTarget.x + studio.radius * sinP * Math.sin(studio.azimuth);
      const cy = studio.smoothTarget.y + studio.radius * Math.cos(studio.polar);
      const cz = studio.smoothTarget.z + studio.radius * sinP * Math.cos(studio.azimuth);

      camera.position.set(cx, Math.max(0.8, cy), cz);
      camera.lookAt(studio.smoothTarget);
    };

    return studio;
  }

  global.V2PhotoStudio = {
    createPhotoStudio,
    FORMATIONS,
    EXPRESSION_PRESETS
  };
})(window);
