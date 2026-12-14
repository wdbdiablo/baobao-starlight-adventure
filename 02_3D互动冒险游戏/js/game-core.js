/* ==========================================================================
   game-core.js — 《抱抱一家：停电夜的星光大冒险》实时 3D 冒险核心主循环
   统筹：WebGL2 渲染器、电影级动态运镜、4 大空间互动章节、蒸汽节奏环、
   桌面键鼠寻路 + iPhone 虚拟摇杆触控、绘本磨砂对话与 3D 摄影棚无缝流转。
   ========================================================================== */
(function (global) {
  'use strict';

  function bootGame() {
    const canvas = document.getElementById('game-canvas');
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091326);
    scene.fog = new THREE.FogExp2(0x091326, 0.0155);

    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.2, 130);
    camera.position.set(0.5, 9.2, 14.5);
    camera.lookAt(0, 1.2, 1.5);

    // 1. 构建 3D 微缩世界与 7 位 HD-2D 角色
    const world = V2WorldBuilder.buildWorld(scene);
    const charSys = V2Characters.createCharacterSystem(scene);
    const photoStudio = V2PhotoStudio.createPhotoStudio(renderer, scene, camera, world, charSys);
    // 静默预加载全部 14 张实绘动态表情差分，对话与摄影切换零延迟零闪烁！
    if (V2Assets && V2Assets.preloadAllSprites) {
      V2Assets.preloadAllSprites(V2PlushFallback.renderPlushSprite);
    }

    // 初始开屏前，先亮着一盏温馨客厅暖灯营造“停电前一刻”的真实剧场氛围
    world.setLampLit('living', true);

    // -------------------- 游戏状态 --------------------
    const state = {
      started: false,
      chapter: 1,
      ch1Beads: 0,
      ch2IntroSeen: false,
      ch2Done: false,
      ch3IntroSeen: false,
      ch3Pages: 0,
      ch3Done: false,
      ch4SkylightOpened: false,
      ch4Stars: 0,
      endingDone: false,
      photoUnlocked: false,

      // 对话系统
      dialogueQueue: [],
      dialogueIdx: 0,
      dialogueActive: false,
      dialogueCallback: null,
      typeTextFull: '',
      typeTextShown: '',
      typeTimer: 0,
      activeFocusTarget: null,
      skyPanActive: false,

      // 冲茶节奏环
      teaActive: false,
      teaStage: 0,
      teaRingRadius: 1.0,
      teaFeedbackTimer: 0,

      // 控制输入
      keys: {},
      joyVec: { x: 0, y: 0 },
      walkTarget: null,
      nearestInteractable: null,
      toastTimer: 0,

      // 平滑运镜
      camPos: camera.position.clone(),
      camLook: new THREE.Vector3(0, 1.2, 1.5)
    };

    // -------------------- DOM 引用 --------------------
    const ui = {
      titleOverlay: document.getElementById('title-overlay'),
      btnStart: document.getElementById('btn-start-game'),
      hudTop: document.getElementById('hud-top'),
      chapterBadge: document.getElementById('hud-chapter-badge'),
      objectiveText: document.getElementById('hud-objective-text'),
      progressPills: document.getElementById('hud-progress-pills'),
      lampCounter: document.getElementById('hud-lamp-count'),
      btnMute: document.getElementById('btn-mute'),
      btnFlashlight: document.getElementById('btn-flashlight'),
      btnChapterMenu: document.getElementById('btn-chapter-menu'),
      btnPhotoQuick: document.getElementById('btn-photo-quick'),
      chapterDrawer: document.getElementById('chapter-drawer'),
      toast: document.getElementById('game-toast'),
      portraitTip: document.getElementById('portrait-tip'),
      btnCloseTip: document.getElementById('btn-close-tip'),

      // 3D 悬浮交互气泡层
      worldPrompt: document.getElementById('world-prompt'),
      worldPromptLabel: document.getElementById('world-prompt-label'),
      npcBubblesLayer: document.getElementById('npc-bubbles-layer'),

      // 绘本磨砂对话面板
      dialoguePanel: document.getElementById('dialogue-panel'),
      dlgPortrait: document.getElementById('dlg-portrait'),
      dlgSpeaker: document.getElementById('dlg-speaker'),
      dlgTag: document.getElementById('dlg-tag'),
      dlgText: document.getElementById('dlg-text'),
      dlgNextHint: document.getElementById('dlg-next-hint'),

      // 第 3 章蒸汽火候节奏环弹窗
      teaOverlay: document.getElementById('tea-overlay'),
      teaStepTitle: document.getElementById('tea-step-title'),
      teaStepDesc: document.getElementById('tea-step-desc'),
      teaOuterRing: document.getElementById('tea-outer-ring'),
      teaStatus: document.getElementById('tea-status'),
      btnTeaTap: document.getElementById('btn-tea-tap'),
      btnTeaClose: document.getElementById('btn-tea-close'),

      // 移动端虚拟摇杆与大号互动键
      touchControls: document.getElementById('touch-controls'),
      joyZone: document.getElementById('joystick-zone'),
      joyKnob: document.getElementById('joystick-knob'),
      btnTouchAction: document.getElementById('btn-touch-action'),
      touchActionText: document.getElementById('touch-action-text'),

      // 3D 自由摄影棚面板 + iOS 长按保存预览弹窗
      photoBar: document.getElementById('photo-bar'),
      btnPhotoFormation: document.getElementById('btn-photo-formation'),
      btnPhotoExpr: document.getElementById('btn-photo-expr'),
      btnPhotoMeteors: document.getElementById('btn-photo-meteors'),
      btnPhotoZoomIn: document.getElementById('btn-photo-zoom-in'),
      btnPhotoZoomOut: document.getElementById('btn-photo-zoom-out'),
      btnPhotoSnap: document.getElementById('btn-photo-snap'),
      btnPhotoExit: document.getElementById('btn-photo-exit'),
      photoFormationLabel: document.getElementById('photo-formation-label'),

      photoModal: document.getElementById('photo-modal'),
      photoPreviewImg: document.getElementById('photo-preview-img'),
      btnPhotoDownload: document.getElementById('btn-photo-download'),
      btnPhotoModalClose: document.getElementById('btn-photo-modal-close')
    };

    // -------------------- 提示条与 HUD 刷新 --------------------
    function showToast(msg, duration) {
      ui.toast.textContent = msg;
      ui.toast.classList.add('visible');
      state.toastTimer = duration || 3.2;
    }

    function countLitLamps() {
      let c = 0;
      Object.values(world.lamps).forEach((l) => { if (l.lit) c++; });
      return c;
    }

    function syncTouchControlsVisibility() {
      const hide = !state.started || state.dialogueActive || state.teaActive || photoStudio.active;
      ui.touchControls.classList.toggle('touch-hidden', hide);
      if (ui.portraitTip) ui.portraitTip.classList.toggle('tip-hidden', hide);
    }

    function refreshHUD() {
      syncTouchControlsVisibility();
      const ch = V2StoryData.CHAPTERS[state.chapter];
      ui.chapterBadge.textContent = ch.title;
      ui.lampCounter.textContent = `暖灯 ${countLitLamps()}/4`;

      let obj = ch.subtitle;
      let progressHtml = '';
      if (state.chapter === 1) {
        obj = `提着 3D 手电筒在客厅寻找滚落的铜算盘珠（${state.ch1Beads}/4）`;
        progressHtml = `铜算盘珠 ${state.ch1Beads}/4`;
      } else if (state.chapter === 2) {
        const pCount = world.pushPillows.filter((p) => p.pushed).length;
        if (!state.ch2IntroSeen && pCount === 0 && !state.ch2Done) obj = '前往东边【钱虎银行】，和妹姑钱虎虎聊聊（或直接推开大抱枕）';
        else if (!state.ch2Done) obj = `推开挡路大抱枕（${pCount}/2）并旋转两面小铜镜，让月光照亮金库铜扣！`;
        else obj = '钱虎银行已亮灯！前往西边【本草书房】帮助小小趴';
        progressHtml = `大抱枕 ${pCount}/2 · 月光铜镜`;
      } else if (state.chapter === 3) {
        if (state.ch3Done) obj = '雨停啦！沿东边实木楼梯登上【星夜阁楼】推开天窗！';
        else if (state.ch3Pages >= 4) obj = '四页手账全集齐！靠近书房圆桌【暖陶壶】完成蒸汽火候冲茶！';
        else if (!state.ch3IntroSeen && state.ch3Pages === 0) obj = '前往西边【本草书房】，找小小趴与爷爷奶奶（或直接闻香拾取手账页）';
        else obj = `顺着彩色香气粒子找齐散落的本草手账页（${state.ch3Pages}/4）`;
        progressHtml = `手账页 ${state.ch3Pages}/4`;
      } else if (state.chapter === 4) {
        if (!state.ch4SkylightOpened) obj = '走上实木楼梯抵达阁楼，靠近并推开【阁楼大天窗】！';
        else if (state.ch4Stars < 8) obj = `在漫天银河下收集阁楼四周飘浮的星光记忆（${state.ch4Stars}/8）`;
        else obj = '全家大团圆！随时点击右上角进入【3D 自由摄影棚】拍下全家福！';
        progressHtml = `星光记忆 ${state.ch4Stars}/8`;
      }

      ui.objectiveText.textContent = obj;
      ui.progressPills.textContent = progressHtml;
      ui.btnPhotoQuick.classList.toggle('highlight', state.photoUnlocked);
    }

    // -------------------- 绘本磨砂对话系统 --------------------
    function startDialogue(lines, onComplete) {
      if (!lines || !lines.length) {
        if (onComplete) onComplete();
        return;
      }
      state.dialogueQueue = lines;
      state.dialogueIdx = 0;
      state.dialogueActive = true;
      state.dialogueCallback = onComplete || null;
      state.walkTarget = null;
      ui.dialoguePanel.classList.add('active');
      syncTouchControlsVisibility();
      showDialogueLine(0);
    }

    function showDialogueLine(idx) {
      const line = state.dialogueQueue[idx];
      if (!line) return;

      const meta = V2Characters.CHARACTER_META[line.speaker];
      if (meta) {
        ui.dlgSpeaker.textContent = meta.name;
        ui.dlgTag.textContent = meta.tag;
        ui.dlgSpeaker.style.color = meta.color;
        if (line.expr) charSys.setExpression(line.speaker, line.expr);
        charSys.bounce(line.speaker, 0.25);
        ui.dlgPortrait.src = charSys.getPortraitDataUrl(line.speaker, line.expr || 'idle');
        ui.dlgPortrait.style.display = 'block';
      } else if (line.speaker === 'laowaigong') {
        ui.dlgSpeaker.textContent = '老外公（云端画外音）';
        ui.dlgTag.textContent = '仅玩家可见 · 温柔星河';
        ui.dlgSpeaker.style.color = '#ffe599';
        ui.dlgPortrait.style.display = 'none';
      }

      state.typeTextFull = line.text;
      state.typeTextShown = '';
      state.typeTimer = 0;
      ui.dlgText.textContent = '';

      // 镜头聚焦与剧情动作触发
      state.skyPanActive = line.focus === 'sky_climax';
      state.activeFocusTarget = line.focus && charSys.chars[line.focus] ? charSys.chars[line.focus].pos : null;

      if (line.action === 'trigger_blackout') {
        world.lightning.flash = 1.6;
        world.setLampLit('living', false);
        charSys.lanternOn = true;
        charSys.flashlightOn = true;
        if (global.V2Audio) {
          global.V2Audio.playThunder();
          global.V2Audio.playSwitchClick();
        }
        showToast('⚡ 轰隆！全屋停电了——手电筒与小暖灯已自动开启！', 3.6);
      } else if (line.action === 'light_living') {
        world.setLampLit('living', true);
        if (global.V2Audio) global.V2Audio.playPuzzleSolve();
      } else if (line.action === 'light_bank') {
        world.setLampLit('bank', true);
        if (global.V2Audio) global.V2Audio.playPuzzleSolve();
      } else if (line.action === 'light_study') {
        world.setLampLit('study', true);
        world.rain.targetOpacity = 0;
        if (global.V2Audio) {
          global.V2Audio.playPuzzleSolve();
          global.V2Audio.setRainLevel(0);
        }
        showToast('✨ 窗外雨停了！快沿东边楼梯上阁楼看星空吧！', 4.0);
      } else if (line.action === 'open_skylight') {
        world.skylight.targetOpen = 1;
        world.setLampLit('attic', true);
        world.rain.targetOpacity = 0;
        // 推开天窗迎来漫天银河与 4/4 暖灯后，自动收起手电光锥让大团圆星夜画面更纯净！
        charSys.flashlightOn = false;
        ui.btnFlashlight.textContent = '🔦 手电关';
        world.triggerMeteorShower(6);
        if (global.V2Audio) {
          global.V2Audio.setChapter(4);
          global.V2Audio.setRainLevel(0);
          global.V2Audio.playSkylightOpen();
        }
        // 全家欢聚阁楼拼布毯！
        charSys.teleportChar('wangbaobao', -1.8, 3.2, -4.6);
        charSys.teleportChar('puffin', -0.9, 3.2, -4.8);
        charSys.teleportChar('boboge', 1.2, 3.2, -4.9);
        charSys.teleportChar('beibeiji', 2.1, 3.2, -4.7);
        charSys.teleportChar('qianhuhu', -2.1, 3.2, -3.5);
        charSys.teleportChar('xiaoxiaopa', 1.8, 3.2, -3.4);
        world.starOrbs.forEach((o) => { o.group.visible = true; });
      } else if (line.action === 'sky_pan') {
        world.triggerMeteorShower(12);
        if (global.V2Audio) global.V2Audio.playWindChime();
      } else if (line.action === 'unlock_photo_studio') {
        state.photoUnlocked = true;
        refreshHUD();
      }
    }

    function advanceDialogue() {
      if (!state.dialogueActive) return;
      if (state.typeTextShown.length < state.typeTextFull.length) {
        state.typeTextShown = state.typeTextFull;
        ui.dlgText.textContent = state.typeTextFull;
        return;
      }
      state.dialogueIdx++;
      if (state.dialogueIdx < state.dialogueQueue.length) {
        showDialogueLine(state.dialogueIdx);
      } else {
        state.dialogueActive = false;
        state.activeFocusTarget = null;
        state.skyPanActive = false;
        ui.dialoguePanel.classList.remove('active');
        const cb = state.dialogueCallback;
        state.dialogueCallback = null;
        if (cb) cb();
        refreshHUD();
      }
    }

    ui.dialoguePanel.addEventListener('click', (e) => {
      e.stopPropagation();
      advanceDialogue();
    });

    // -------------------- 第 3 章：蒸汽火候节奏环玩法 --------------------
    function openTeaMiniGame() {
      state.teaActive = true;
      state.teaStage = 0;
      state.teaRingRadius = 1.0;
      state.walkTarget = null;
      ui.teaOverlay.classList.add('active');
      syncTouchControlsVisibility();
      updateTeaUI();
      if (global.V2Audio) global.V2Audio.playSwitchClick();
    }

    function updateTeaUI() {
      const ing = V2StoryData.TEA_INGREDIENTS[state.teaStage];
      if (!ing) return;
      ui.teaStepTitle.textContent = `投入第 ${state.teaStage + 1}/4 味温和食材：${ing.name}`;
      ui.teaStepDesc.textContent = ing.desc;
      ui.teaOuterRing.style.borderColor = ing.color;
      ui.teaOuterRing.style.boxShadow = `0 0 22px ${ing.color}88`;
      ui.teaStatus.textContent = '等待外圈收缩进金色暖环时，点击下方按钮或按空格！';
    }

    function handleTeaTap() {
      if (!state.teaActive) return;
      // 宽容愉悦的黄金判定区间（0.34 ~ 0.62，正中心 0.48）
      const r = state.teaRingRadius;
      const dist = Math.abs(r - 0.48);
      if (dist <= 0.16) {
        const perfect = dist <= 0.08;
        if (global.V2Audio) global.V2Audio.playTeaHit(perfect);
        // 触发暖陶壶 3D 蒸汽喷涌！
        world.steamParticles.forEach((sp) => { sp.boost = 1.6; });
        const ing = V2StoryData.TEA_INGREDIENTS[state.teaStage];
        ui.teaStatus.textContent = perfect
          ? `✦ 火候绝佳！${ing.name}清香融进热汤里啦！`
          : `✓ 恰到好处！${ing.name}顺利入壶！`;
        state.teaStage++;
        state.teaRingRadius = 1.0;
        if (state.teaStage >= V2StoryData.TEA_INGREDIENTS.length) {
          state.teaActive = false;
          ui.teaOverlay.classList.remove('active');
          syncTouchControlsVisibility();
          completeChapter3();
        } else {
          setTimeout(() => { if (state.teaActive) updateTeaUI(); }, 340);
        }
      } else {
        if (global.V2Audio) global.V2Audio.playTeaMiss();
        ui.teaStatus.textContent = r > 0.62 ? '稍早了一点点，等光圈再缩进金环里再按哦！' : '稍晚了一点点，再来一次，小小趴陪着你！';
        state.teaRingRadius = 1.0;
      }
    }

    ui.btnTeaTap.addEventListener('click', (e) => { e.stopPropagation(); handleTeaTap(); });
    ui.btnTeaClose.addEventListener('click', (e) => {
      e.stopPropagation();
      state.teaActive = false;
      ui.teaOverlay.classList.remove('active');
      syncTouchControlsVisibility();
    });

    // -------------------- 章节完成过渡 --------------------
    function completeChapter1() {
      state.chapter = 2;
      if (global.V2Audio) global.V2Audio.setChapter(2);
      startDialogue(V2StoryData.SCRIPTS.ch1_complete, () => {
        charSys.setExpression('wangbaobao', 'lantern');
        charSys.setExpression('puffin', 'happy');
        charSys.setBubble('qianhuhu', '来帮帮我呀！', 6);
      });
    }

    function completeChapter2() {
      if (state.ch2Done) return;
      state.ch2Done = true;
      world.bankSolved = true;
      world.goldTokenMesh.visible = true;
      state.chapter = 3;
      if (global.V2Audio) global.V2Audio.setChapter(3);
      startDialogue(V2StoryData.SCRIPTS.ch2_complete, () => {
        charSys.setBubble('xiaoxiaopa', '哥哥来书房！', 6);
      });
    }

    function completeChapter3() {
      if (state.ch3Done) return;
      state.ch3Done = true;
      state.chapter = 4;
      startDialogue(V2StoryData.SCRIPTS.ch3_complete, () => {
        showToast('✨ 沿着东边楼梯走上二楼阁楼，推开天窗迎接银河！', 4.5);
      });
    }

    function completeChapter4Ending() {
      if (state.endingDone) return;
      state.endingDone = true;
      startDialogue(V2StoryData.SCRIPTS.ch4_ending, () => {
        showToast('🎉 全章节圆满通关！点击右上角「3D摄影棚」随时拍全家福！', 5.0);
      });
    }

    // -------------------- 空间互动目标扫描器（任务物件严格优先于闲聊 NPC） --------------------
    function findNearestInteractable() {
      const p = charSys.chars[charSys.playerId].pos;
      let best = null;
      let bestScore = Infinity;

      // priorityBonus 越小越优先：任务互动 0，剧情关键 NPC 0.4，日常闲聊 NPC 2.5
      function consider(item, pos, maxRange, priorityPenalty) {
        if (Math.abs(pos.y - p.y) > 1.65) return;
        const d = Math.hypot(pos.x - p.x, pos.z - p.z);
        const score = d + (priorityPenalty || 0);
        if (d < maxRange && score < bestScore) {
          bestScore = score;
          best = item;
        }
      }

      // 1) 铜算盘珠（第 1 章）
      world.beads.forEach((b) => {
        if (b.collected) return;
        consider({
          type: 'bead', ref: b, pos: b.pos,
          label: '拾取反光铜算盘珠'
        }, b.pos, 2.0, 0);
      });

      // 2) 钱虎银行可推动大抱枕 & 2 面小铜镜
      if (state.chapter >= 2) {
        world.pushPillows.forEach((pp) => {
          if (pp.pushed) return;
          consider({
            type: 'push_pillow', ref: pp, pos: pp.pos,
            label: `推开 ${pp.name}`
          }, pp.pos, 2.05, 0);
        });
        world.mirrors.forEach((m) => {
          consider({
            type: 'mirror', ref: m, pos: new THREE.Vector3(m.pos.x, 1.1, m.pos.z),
            label: `旋转 ${m.name}`
          }, m.pos, 2.15, 0);
        });
      }

      // 3) 本草手账页 & 暖陶壶冲茶（第 3 章）
      if (state.chapter >= 3 && !state.ch3Done) {
        world.herbPages.forEach((hp) => {
          if (hp.collected) return;
          consider({
            type: 'herb_page', ref: hp, pos: hp.pos,
            label: `拾取 ${hp.name}`
          }, hp.pos, 2.0, 0);
        });
        if (state.ch3Pages >= 4) {
          consider({
            type: 'teapot', pos: world.teapotPos,
            label: '暖陶壶 · 蒸汽火候冲茶'
          }, world.teapotPos, 2.45, 0);
        }
      }

      // 4) 阁楼推天窗 & 8 颗星光记忆球（第 4 章）
      if (state.chapter >= 4 && !state.ch4SkylightOpened && p.y > 2.2) {
        consider({
          type: 'skylight', pos: new THREE.Vector3(0.15, 4.4, -6.2),
          label: '推开阁楼星夜大天窗'
        }, new THREE.Vector3(0.15, 3.2, -5.5), 3.6, 0);
      }
      if (state.ch4SkylightOpened) {
        world.starOrbs.forEach((orb) => {
          if (orb.collected || !orb.group.visible) return;
          consider({
            type: 'star_orb', ref: orb, pos: orb.pos,
            label: `触碰星光记忆 (${state.ch4Stars + 1}/8)`
          }, orb.pos, 2.15, 0);
        });
      }

      // 5) 6 位 NPC 家人对话（若当前有待触发章节导语则较高优先，否则低于所有任务物件）
      Object.values(charSys.chars).forEach((ch) => {
        if (ch.meta.id === charSys.playerId) return;
        const isQuestIntroNpc =
          (ch.meta.id === 'qianhuhu' && state.chapter === 2 && !state.ch2IntroSeen) ||
          ((ch.meta.id === 'xiaoxiaopa' || ch.meta.id === 'boboge' || ch.meta.id === 'beibeiji') && state.chapter === 3 && !state.ch3IntroSeen);
        consider({
          type: 'npc', ref: ch, pos: new THREE.Vector3(ch.pos.x, ch.pos.y + ch.meta.height, ch.pos.z),
          label: `和 ${ch.meta.name} 对话`
        }, ch.pos, 2.2, isQuestIntroNpc ? 0.45 : 3.2);
      });

      return best;
    }

    function executeInteraction(target) {
      if (!target || state.dialogueActive || state.teaActive || photoStudio.active) return;

      if (target.type === 'bead') {
        const b = target.ref;
        b.collected = true;
        b.group.visible = false;
        const lineMsg = (V2StoryData.SCRIPTS.bead_found_lines && V2StoryData.SCRIPTS.bead_found_lines[state.ch1Beads]) || `找到了${b.hint}！`;
        state.ch1Beads++;
        charSys.bounce(charSys.playerId, 0.35);
        if (global.V2Audio) global.V2Audio.playCollect();
        showToast(`✦ ${lineMsg}（${state.ch1Beads}/4）`, 3.4);
        refreshHUD();
        if (state.ch1Beads >= 4 && state.chapter === 1) {
          setTimeout(completeChapter1, 450);
        }
      } else if (target.type === 'push_pillow') {
        const pp = target.ref;
        pp.pushed = true;
        pp.targetPos.copy(pp.clearedPos);
        pp.wobble = 1.1;
        charSys.bounce(charSys.playerId, 0.25);
        if (global.V2Audio) global.V2Audio.playBoing();
        showToast(`软乎乎地推开了「${pp.name}」，月光通路清出来啦！`);
        refreshHUD();
      } else if (target.type === 'mirror') {
        const m = target.ref;
        m.currentIndex = (m.currentIndex + 1) % m.angles.length;
        if (global.V2Audio) global.V2Audio.playMirrorTurn();
        const aligned = m.currentIndex === m.correctIndex;
        showToast(aligned ? `✦ ${m.name} 咔哒卡准角度，月光反射出去啦！` : `转动了 ${m.name}，再看看月光方向吧！`);
        // 立刻检测月光是否已打中金库铜扣！
        setTimeout(() => {
          if (!state.ch2Done && world.updateMoonlightPuzzle(0.016)) {
            completeChapter2();
          }
        }, 280);
      } else if (target.type === 'herb_page') {
        const hp = target.ref;
        hp.collected = true;
        hp.group.visible = false;
        hp.motes.forEach((m) => { m.sprite.visible = false; });
        const pLine = (V2StoryData.SCRIPTS.page_found_lines && V2StoryData.SCRIPTS.page_found_lines[state.ch3Pages]) || `拾回「${hp.name}」`;
        state.ch3Pages++;
        charSys.bounce(charSys.playerId, 0.35);
        if (global.V2Audio) global.V2Audio.playCollect();
        showToast(`🌿 ${pLine}（${state.ch3Pages}/4）`, 3.6);
        refreshHUD();
        if (state.ch3Pages >= 4) {
          setTimeout(() => startDialogue(V2StoryData.SCRIPTS.ch3_ready_tea), 380);
        }
      } else if (target.type === 'teapot') {
        openTeaMiniGame();
      } else if (target.type === 'skylight') {
        state.ch4SkylightOpened = true;
        startDialogue(V2StoryData.SCRIPTS.ch4_skylight_open);
      } else if (target.type === 'star_orb') {
        const orb = target.ref;
        orb.collected = true;
        orb.group.visible = false;
        const mem = V2StoryData.STAR_MEMORIES[state.ch4Stars];
        state.ch4Stars++;
        if (global.V2Audio) global.V2Audio.playCollect();
        refreshHUD();
        startDialogue([{
          speaker: mem.speaker,
          expr: mem.speaker === 'laowaigong' ? 'cloud' : 'happy',
          text: `【${mem.title}】${mem.text}`
        }], () => {
          if (state.ch4Stars >= 8) {
            setTimeout(completeChapter4Ending, 350);
          }
        });
      } else if (target.type === 'npc') {
        const id = target.ref.meta.id;
        if (id === 'qianhuhu' && state.chapter === 2 && !state.ch2IntroSeen) {
          state.ch2IntroSeen = true;
          startDialogue(V2StoryData.SCRIPTS.ch2_intro);
        } else if ((id === 'xiaoxiaopa' || id === 'boboge' || id === 'beibeiji') && state.chapter === 3 && !state.ch3IntroSeen) {
          state.ch3IntroSeen = true;
          startDialogue(V2StoryData.SCRIPTS.ch3_intro);
        } else {
          const lines = V2StoryData.SCRIPTS.npc_chats[id];
          if (lines) startDialogue(lines);
        }
      }
    }

    // -------------------- 章节直达快捷菜单（方便重温与实机验收） --------------------
    function jumpToChapter(chNum) {
      ui.chapterDrawer.classList.remove('open');
      if (photoStudio.active) exitPhotoStudio();
      state.started = true;
      ui.titleOverlay.classList.add('hidden');
      ui.hudTop.classList.add('visible');
      state.dialogueActive = false;
      ui.dialoguePanel.classList.remove('active');
      state.teaActive = false;
      ui.teaOverlay.classList.remove('active');

      if (chNum === 1) {
        state.chapter = 1;
        world.setLampLit('living', false);
        world.setLampLit('bank', false);
        world.setLampLit('study', false);
        world.setLampLit('attic', false);
        world.rain.targetOpacity = 0.72;
        world.skylight.targetOpen = 0;
        charSys.teleportChar('xiaomaodou', -0.8, 0, 5.2);
        if (global.V2Audio) { global.V2Audio.setChapter(1); global.V2Audio.setRainLevel(0.16); }
        showToast('已切换至：第一章 · 雨夜客厅手电寻踪');
      } else if (chNum === 2) {
        state.chapter = 2;
        state.ch1Beads = 4;
        world.beads.forEach((b) => { b.collected = true; b.group.visible = false; });
        world.setLampLit('living', true);
        world.rain.targetOpacity = 0.65;
        charSys.teleportChar('xiaomaodou', 6.8, 0, 4.2);
        if (global.V2Audio) { global.V2Audio.setChapter(2); global.V2Audio.setRainLevel(0.14); }
        showToast('已切换至：第二章 · 钱虎银行月光金库');
      } else if (chNum === 3) {
        state.chapter = 3;
        state.ch1Beads = 4;
        state.ch2Done = true;
        world.beads.forEach((b) => { b.collected = true; b.group.visible = false; });
        world.setLampLit('living', true);
        world.setLampLit('bank', true);
        world.rain.targetOpacity = 0.45;
        charSys.teleportChar('xiaomaodou', -7.2, 0, 0.8);
        if (global.V2Audio) { global.V2Audio.setChapter(3); global.V2Audio.setRainLevel(0.1); }
        showToast('已切换至：第三章 · 本草窗台闻香冲茶');
      } else if (chNum === 4) {
        state.chapter = 4;
        state.ch1Beads = 4;
        state.ch2Done = true;
        state.ch3Done = true;
        state.ch3Pages = 4;
        world.beads.forEach((b) => { b.collected = true; b.group.visible = false; });
        world.herbPages.forEach((hp) => { hp.collected = true; hp.group.visible = false; hp.motes.forEach((m) => m.sprite.visible = false); });
        world.setLampLit('living', true);
        world.setLampLit('bank', true);
        world.setLampLit('study', true);
        world.rain.targetOpacity = 0;
        charSys.teleportChar('xiaomaodou', 0.2, 3.2, -4.4);
        if (global.V2Audio) { global.V2Audio.setChapter(4); global.V2Audio.setRainLevel(0); }
        showToast('已登上二楼星夜阁楼，靠近大天窗即可推开银河！');
      }
      refreshHUD();
    }

    // -------------------- 3D 自由摄影棚切换与 1920x1080 导出弹窗 --------------------
    function enterPhotoStudio() {
      ui.chapterDrawer.classList.remove('open');
      state.started = true;
      ui.titleOverlay.classList.add('hidden');
      ui.hudTop.classList.add('visible');
      state.dialogueActive = false;
      ui.dialoguePanel.classList.remove('active');
      state.photoUnlocked = true;
      photoStudio.enter();
      ui.photoBar.classList.add('active');
      ui.touchControls.classList.add('photo-hidden');
      ui.photoFormationLabel.textContent = V2PhotoStudio.FORMATIONS[photoStudio.formationIdx].name;
      showToast('📷 3D 自由摄影模式：拖动旋转镜头 · 滚轮/双指缩放 · 点击拍照存 1080p 全家福！', 4.5);
      refreshHUD();
    }

    function exitPhotoStudio() {
      photoStudio.exit();
      ui.photoBar.classList.remove('active');
      ui.touchControls.classList.remove('photo-hidden');
      refreshHUD();
    }

    let lastCapturedDataUrl = '';
    ui.btnPhotoSnap.addEventListener('click', () => {
      const dataUrl = photoStudio.captureHighResPNG();
      lastCapturedDataUrl = dataUrl;
      ui.photoPreviewImg.src = dataUrl;
      ui.photoModal.classList.add('active');

      // 桌面端自动触发一次下载，移动端则引导长按预览图直接存相册（也可点下载按钮）
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (!isIOS) {
        triggerDownloadPNG(dataUrl);
      }
    });

    function triggerDownloadPNG(dataUrl) {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `抱抱一家_停电夜星光全家福_1920x1080.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    ui.btnPhotoDownload.addEventListener('click', () => {
      if (lastCapturedDataUrl) triggerDownloadPNG(lastCapturedDataUrl);
    });
    ui.btnPhotoModalClose.addEventListener('click', () => {
      ui.photoModal.classList.remove('active');
    });

    ui.btnPhotoFormation.addEventListener('click', () => {
      ui.photoFormationLabel.textContent = photoStudio.nextFormation();
    });
    ui.btnPhotoExpr.addEventListener('click', () => {
      const name = photoStudio.nextExpressions();
      showToast(`切换全员表情：${name}`, 2.0);
    });
    ui.btnPhotoMeteors.addEventListener('click', () => {
      photoStudio.triggerMeteors();
      showToast('🌠 银河流星雨划过阁楼夜空！', 2.4);
    });
    ui.btnPhotoZoomIn.addEventListener('click', () => photoStudio.zoomBy(-1.4));
    ui.btnPhotoZoomOut.addEventListener('click', () => photoStudio.zoomBy(1.4));
    ui.btnPhotoExit.addEventListener('click', exitPhotoStudio);

    // -------------------- 顶部按钮绑定 --------------------
    ui.btnStart.addEventListener('click', () => {
      if (global.V2Audio) global.V2Audio.unlock();
      state.started = true;
      ui.titleOverlay.classList.add('hidden');
      ui.hudTop.classList.add('visible');
      refreshHUD();
      setTimeout(() => {
        startDialogue(V2StoryData.SCRIPTS.opening_blackout);
      }, 360);
    });
    syncTouchControlsVisibility();

    ui.btnMute.addEventListener('click', () => {
      if (global.V2Audio) {
        global.V2Audio.unlock();
        const m = global.V2Audio.toggleMute();
        ui.btnMute.textContent = m ? '🔇 静音' : '🔊 音效';
      }
    });

    ui.btnFlashlight.addEventListener('click', () => {
      charSys.flashlightOn = !charSys.flashlightOn;
      if (global.V2Audio) global.V2Audio.playSwitchClick();
      ui.btnFlashlight.textContent = charSys.flashlightOn ? '🔦 手电开' : '🔦 手电关';
    });

    ui.btnChapterMenu.addEventListener('click', () => {
      ui.chapterDrawer.classList.toggle('open');
    });

    ui.btnPhotoQuick.addEventListener('click', () => {
      if (global.V2Audio) global.V2Audio.unlock();
      if (photoStudio.active) exitPhotoStudio();
      else enterPhotoStudio();
    });

    document.querySelectorAll('[data-jump-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (global.V2Audio) global.V2Audio.unlock();
        jumpToChapter(parseInt(btn.getAttribute('data-jump-ch'), 10));
      });
    });

    if (ui.btnCloseTip) {
      ui.btnCloseTip.addEventListener('click', () => {
        ui.portraitTip.style.display = 'none';
      });
    }

    // -------------------- 桌面键盘 + 点击地面寻路 + 点击物体互动 --------------------
    window.addEventListener('keydown', (e) => {
      state.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (state.started) e.preventDefault();
      }
      if (!state.started) return;
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
        if (state.teaActive) { handleTeaTap(); return; }
        if (state.dialogueActive) { advanceDialogue(); return; }
        const target = findNearestInteractable();
        if (target) executeInteraction(target);
      } else if (e.code === 'KeyF') {
        ui.btnFlashlight.click();
      }
    });
    window.addEventListener('keyup', (e) => { state.keys[e.code] = false; });

    // Raycaster：点击 3D 地板寻路（Mac 触控板 / iPad 极度舒适！）
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    canvas.addEventListener('pointerdown', (e) => {
      if (!state.started || state.dialogueActive || state.teaActive || photoStudio.active) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (global.V2Audio) global.V2Audio.unlock();

      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const walkables = [];
      world.group.traverse((obj) => {
        if (obj.isMesh && obj.name === 'walkableFloor') walkables.push(obj);
      });
      const hits = raycaster.intersectObjects(walkables, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        state.walkTarget = new THREE.Vector3(pt.x, pt.y, pt.z);
        charSys.showWalkRipple(pt.x, pt.y, pt.z);
      }
    });

    // 鼠标微动引导手电筒光束（桌面端代入感拉满！）
    canvas.addEventListener('pointermove', (e) => {
      if (!state.started || state.dialogueActive || photoStudio.active || e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const planeY = charSys.chars[charSys.playerId].pos.y;
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, hit)) {
        const p = charSys.chars[charSys.playerId].pos;
        if (Math.hypot(hit.x - p.x, hit.z - p.z) > 0.4 && !state.walkTarget) {
          charSys.facingAngle = Math.atan2(hit.z - p.z, hit.x - p.x);
        }
      }
    });

    // 3D 悬浮互动气泡也可直接点击！
    ui.worldPrompt.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.nearestInteractable) executeInteraction(state.nearestInteractable);
    });

    // -------------------- iPhone / iPad Safari 丝滑虚拟摇杆 + 大号互动键 --------------------
    let joyPointerId = null;
    let joyOrigin = { x: 0, y: 0 };
    const joyMaxR = 42;

    function updateJoystick(clientX, clientY) {
      const dx = clientX - joyOrigin.x;
      const dy = clientY - joyOrigin.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, joyMaxR);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      ui.joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      state.joyVec.x = kx / joyMaxR;
      state.joyVec.y = ky / joyMaxR;
      state.walkTarget = null;
    }

    ui.joyZone.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (global.V2Audio) global.V2Audio.unlock();
      joyPointerId = e.pointerId;
      ui.joyZone.setPointerCapture(e.pointerId);
      const r = ui.joyZone.getBoundingClientRect();
      joyOrigin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      updateJoystick(e.clientX, e.clientY);
    });
    ui.joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      e.stopPropagation();
      updateJoystick(e.clientX, e.clientY);
    });
    function releaseJoystick(e) {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null;
      ui.joyKnob.style.transform = 'translate(0px, 0px)';
      state.joyVec.x = 0;
      state.joyVec.y = 0;
    }
    ui.joyZone.addEventListener('pointerup', releaseJoystick);
    ui.joyZone.addEventListener('pointercancel', releaseJoystick);

    ui.btnTouchAction.addEventListener('click', (e) => {
      e.stopPropagation();
      if (global.V2Audio) global.V2Audio.unlock();
      if (state.teaActive) { handleTeaTap(); return; }
      if (state.dialogueActive) { advanceDialogue(); return; }
      const target = findNearestInteractable();
      if (target) executeInteraction(target);
      else showToast('靠近发光物品、铜镜、大抱枕或家人再按互动键哦！', 2.0);
    });

    // -------------------- 窗口尺寸自适应 --------------------
    function onResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', onResize);

    // -------------------- 3D 世界坐标投影到屏幕 HUD --------------------
    const projVec = new THREE.Vector3();
    function projectToScreen(pos) {
      projVec.copy(pos).project(camera);
      if (projVec.z > 1) return null;
      return {
        x: (projVec.x * 0.5 + 0.5) * window.innerWidth,
        y: (-projVec.y * 0.5 + 0.5) * window.innerHeight
      };
    }

    // -------------------- 主渲染循环 --------------------
    const clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // 1) 汇总玩家移动输入（键盘 + 虚拟摇杆 + 点击地面寻路）
      const moveVec = { x: 0, z: 0 };
      if (state.started && !state.dialogueActive && !state.teaActive && !photoStudio.active) {
        if (state.keys.KeyW || state.keys.ArrowUp) moveVec.z -= 1;
        if (state.keys.KeyS || state.keys.ArrowDown) moveVec.z += 1;
        if (state.keys.KeyA || state.keys.ArrowLeft) moveVec.x -= 1;
        if (state.keys.KeyD || state.keys.ArrowRight) moveVec.x += 1;
        if (Math.abs(state.joyVec.x) > 0.08 || Math.abs(state.joyVec.y) > 0.08) {
          moveVec.x += state.joyVec.x;
          moveVec.z += state.joyVec.y;
        }

        if (Math.abs(moveVec.x) > 0.05 || Math.abs(moveVec.z) > 0.05) {
          state.walkTarget = null;
        } else if (state.walkTarget) {
          const p = charSys.chars[charSys.playerId].pos;
          const dx = state.walkTarget.x - p.x;
          const dz = state.walkTarget.z - p.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.28) {
            state.walkTarget = null;
          } else {
            moveVec.x = dx / dist;
            moveVec.z = dz / dist;
          }
        }
      }

      // 2) 更新世界、月光谜题与角色物理
      const playerPos = charSys.chars[charSys.playerId].pos;
      world.update(dt, elapsed, playerPos);
      const bankHit = world.updateMoonlightPuzzle(dt);
      if (bankHit && state.chapter === 2 && !state.ch2Done && !state.dialogueActive) {
        completeChapter2();
      }
      charSys.update(dt, elapsed, camera, world, moveVec, state.dialogueActive || state.teaActive || photoStudio.active);

      // 推动大抱枕的贴近自动触发感（走到跟前用力顶也能轻轻推开，超自然！）
      if (state.started && state.chapter >= 2 && !state.dialogueActive && !photoStudio.active) {
        for (const pp of world.pushPillows) {
          if (pp.pushed) continue;
          if (playerPos.y < 0.5 && Math.hypot(playerPos.x - pp.pos.x, playerPos.z - pp.pos.z) < 1.08) {
            executeInteraction({ type: 'push_pillow', ref: pp });
          }
        }
      }

      // 3) 电影感 3D 相机导演
      if (photoStudio.active) {
        photoStudio.updateCamera(dt);
      } else if (!state.started) {
        // 标题开屏：微缩家园缓慢呼吸巡礼镜头
        const sway = Math.sin(elapsed * 0.28) * 2.2;
        camera.position.set(sway, 8.6 + Math.sin(elapsed * 0.4) * 0.3, 14.8);
        camera.lookAt(0, 1.8, -0.5);
        state.camPos.copy(camera.position);
        state.camLook.set(0, 1.8, -0.5);
      } else {
        const desiredPos = new THREE.Vector3();
        const desiredLook = new THREE.Vector3();

        if (state.skyPanActive) {
          // 老外公云端温柔低语：镜头优雅仰望穿透阁楼天窗直入璀璨银河与云海！
          desiredPos.set(0.15 + Math.sin(elapsed * 0.35) * 0.8, 5.2, -2.1);
          desiredLook.set(0.15, 11.5, -18.0);
        } else if (state.dialogueActive && state.activeFocusTarget) {
          // 对话特写推镜（HD-2D 电影感中景）
          const fp = state.activeFocusTarget;
          desiredPos.set(fp.x + 1.2, fp.y + 3.2, fp.z + 5.6);
          desiredLook.set(fp.x, fp.y + 1.1, fp.z);
        } else {
          // 自由探索丝滑阻尼跟随（上阁楼自动抬升视野展露星河！）
          const isNarrow = window.innerWidth < 640;
          const distZ = isNarrow ? 11.2 : 9.4;
          const distY = isNarrow ? 7.2 : 6.2;
          const onAttic = playerPos.y > 1.8;
          desiredPos.set(
            THREE.MathUtils.clamp(playerPos.x * 0.88, -8.5, 8.5),
            playerPos.y + (onAttic ? 4.4 : distY),
            playerPos.z + (onAttic ? 7.8 : distZ)
          );
          desiredLook.set(
            playerPos.x * 0.92,
            playerPos.y + (onAttic ? 1.85 : 0.9),
            playerPos.z - (onAttic ? 1.6 : 0.8)
          );
        }

        state.camPos.lerp(desiredPos, Math.min(1, dt * 4.2));
        state.camLook.lerp(desiredLook, Math.min(1, dt * 5.2));
        camera.position.copy(state.camPos);
        camera.lookAt(state.camLook);
      }

      // 4) 对话逐字机 + 动物森友会语音拟声
      if (state.dialogueActive && state.typeTextShown.length < state.typeTextFull.length) {
        state.typeTimer += dt;
        const charsPerSec = 32;
        const nextLen = Math.min(state.typeTextFull.length, Math.floor(state.typeTimer * charsPerSec));
        if (nextLen > state.typeTextShown.length) {
          state.typeTextShown = state.typeTextFull.slice(0, nextLen);
          ui.dlgText.textContent = state.typeTextShown;
          const line = state.dialogueQueue[state.dialogueIdx];
          if (line && global.V2Audio) global.V2Audio.playVoiceBlip(line.speaker);
        }
      }

      // 5) 第 3 章蒸汽火候节奏环动态收缩
      if (state.teaActive) {
        const ing = V2StoryData.TEA_INGREDIENTS[state.teaStage] || { speed: 1.1 };
        state.teaRingRadius -= dt * 0.52 * ing.speed;
        if (state.teaRingRadius < 0.16) state.teaRingRadius = 1.0;
        const pct = Math.round(state.teaRingRadius * 100);
        ui.teaOuterRing.style.width = pct + '%';
        ui.teaOuterRing.style.height = pct + '%';
      }

      // 6) 扫描最近可互动物体 & 投影 3D 悬浮交互气泡
      if (state.started && !state.dialogueActive && !state.teaActive && !photoStudio.active) {
        state.nearestInteractable = findNearestInteractable();
        if (state.nearestInteractable) {
          const sp = projectToScreen(state.nearestInteractable.pos.clone().add(new THREE.Vector3(0, 0.55, 0)));
          if (sp) {
            ui.worldPrompt.classList.add('visible');
            ui.worldPromptLabel.textContent = state.nearestInteractable.label;
            const halfW = Math.max(90, (ui.worldPrompt.offsetWidth || 180) * 0.5 + 10);
            ui.worldPrompt.style.left = `${THREE.MathUtils.clamp(sp.x, halfW, window.innerWidth - halfW)}px`;
            ui.worldPrompt.style.top = `${THREE.MathUtils.clamp(sp.y, 92, window.innerHeight - 148)}px`;
          }
          ui.btnTouchAction.classList.add('ready');
          ui.touchActionText.textContent = state.nearestInteractable.label.slice(0, 4);
        } else {
          ui.worldPrompt.classList.remove('visible');
          ui.btnTouchAction.classList.remove('ready');
          ui.touchActionText.textContent = '互动';
        }
      } else {
        ui.worldPrompt.classList.remove('visible');
      }

      // 7) 浮层 Toast 淡出
      if (state.toastTimer > 0) {
        state.toastTimer -= dt;
        if (state.toastTimer <= 0) ui.toast.classList.remove('visible');
      }

      renderer.render(scene, camera);
    }

    animate();

    // 暴露调试/测试钩子方便 QA 验证实机状态
    global.__V2Game = {
      state,
      world,
      charSys,
      photoStudio,
      jumpToChapter,
      enterPhotoStudio,
      exitPhotoStudio,
      completeChapter1,
      completeChapter2,
      completeChapter3,
      completeChapter4Ending
    };
  }

  window.addEventListener('DOMContentLoaded', bootGame);
})(window);
