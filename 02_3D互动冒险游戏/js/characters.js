/* ==========================================================================
   characters.js — HD-2D 3D 受光毛绒角色系统 + 实时手电光锥 + Q弹步态与绒尘粒子
   ========================================================================== */
(function (global) {
  'use strict';

  const CHARACTER_META = {
    xiaomaodou: {
      id: 'xiaomaodou', name: '小毛斗', tag: '哥哥 · 调皮小狗',
      height: 1.56, width: 1.56, voice: 'xiaomaodou',
      startPos: [-0.8, 0, 5.2], color: '#e2b682'
    },
    wangbaobao: {
      id: 'wangbaobao', name: '王抱抱', tag: '爸爸 · 小太阳大狗',
      height: 1.94, width: 1.94, voice: 'wangbaobao',
      startPos: [-2.75, 0, 2.55], color: '#d49d64'
    },
    puffin: {
      id: 'puffin', name: 'puffin', tag: '妈妈 · 定海神针',
      height: 1.68, width: 1.68, voice: 'puffin',
      startPos: [1.3, 0, 2.55], color: '#58b4b5'
    },
    qianhuhu: {
      id: 'qianhuhu', name: '钱虎虎', tag: '姑姑（妹姑）· 钱虎银行',
      height: 1.54, width: 1.54, voice: 'qianhuhu',
      startPos: [9.15, 0, 2.65], color: '#e04a42'
    },
    xiaoxiaopa: {
      id: 'xiaoxiaopa', name: '小小趴', tag: '妹妹 · 爱学中医小乖宝',
      height: 1.24, width: 1.24, voice: 'xiaoxiaopa',
      startPos: [-9.25, 0, -1.65], color: '#f08a42'
    },
    boboge: {
      id: 'boboge', name: '波波哥', tag: '爷爷 · 温和大家长',
      height: 2.12, width: 2.12, voice: 'boboge',
      startPos: [-6.7, 0, -4.35], color: '#5a88bc'
    },
    beibeiji: {
      id: 'beibeiji', name: '焙焙鸡', tag: '奶奶 · 温柔细心',
      height: 1.98, width: 1.98, voice: 'beibeiji',
      startPos: [-8.6, 0, -4.45], color: '#9bcce8'
    }
  };

  function createCharacterSystem(scene) {
    const sys = {
      chars: {},
      playerId: 'xiaomaodou',
      flashlightOn: true,
      lanternOn: true,
      facingAngle: -Math.PI / 2, // 面向北 (-z)
      smoothFacingX: 1,
      dustPool: [],
      dustTimer: 0,
      flashlight: null,
      flashlightTarget: null,
      flashlightCone: null,
      lanternLight: null,
      lanternOrb: null,
      walkRipple: null,
      walkRippleTimer: 0
    };

    const glowTex = V2Textures.makeSoftGlowTexture('rgba(255,232,168,1)', 'rgba(255,190,105,0)');
    const shadowTex = V2Textures.makeSoftGlowTexture('rgba(10,12,24,0.58)', 'rgba(10,12,24,0)');

    // -------------------- 创建 7 位 HD-2D 3D 毛绒角色 --------------------
    Object.values(CHARACTER_META).forEach((meta, idx) => {
      const root = new THREE.Group();
      root.position.set(meta.startPos[0], meta.startPos[1], meta.startPos[2]);
      scene.add(root);

      const spriteRec = V2Assets.getCharacterSprite(meta.id, 'idle', V2PlushFallback.renderPlushSprite);
      const mat = new THREE.MeshStandardMaterial({
        map: spriteRec.texture,
        transparent: true,
        alphaTest: 0.35,
        roughness: 0.82,
        metalness: 0.02,
        emissive: 0x3b2f24,
        emissiveMap: spriteRec.texture,
        emissiveIntensity: 0.36,
        side: THREE.DoubleSide
      });

      // 1024x1024 正方精灵脚底基线 foot_baseline_y=0.9404 -> 下移 0.06*height 令双脚 100% 精准踩地！
      const planeGeo = new THREE.PlaneGeometry(meta.width, meta.height);
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.position.y = meta.height * 0.44;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);

      // 柔和贴地投影椭圆
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(meta.width * 0.58, meta.width * 0.34),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6 })
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.03;
      root.add(contactShadow);

      sys.chars[meta.id] = {
        meta,
        root,
        mesh,
        mat,
        contactShadow,
        pos: root.position,
        expr: 'idle',
        walkPhase: idx * 1.1,
        speed: 0,
        flipSign: 1,
        currentFlipX: 1,
        hopBoost: 0,
        targetPos: null,
        bubbleText: '',
        bubbleTimer: 0
      };
    });

    // -------------------- 玩家实时暖金小提灯 + 3D 聚光手电筒 --------------------
    // 暖金点光源（带实时柔和阴影！）
    const lanternLight = new THREE.PointLight(0xffbd66, 4.4, 10.5, 1.55);
    lanternLight.castShadow = true;
    lanternLight.shadow.mapSize.set(1024, 1024);
    lanternLight.shadow.bias = -0.001;
    scene.add(lanternLight);
    sys.lanternLight = lanternLight;

    // 玩家身旁微小漂浮提灯光晕
    const lanternOrb = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffd180, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    lanternOrb.scale.set(0.68, 0.68, 1);
    scene.add(lanternOrb);
    sys.lanternOrb = lanternOrb;

    // 3D 聚光手电筒（SpotLight 随角色朝向扫过黑暗角落，照出隐藏反光物品！）
    const spot = new THREE.SpotLight(0xfff0c4, 8.5, 11.5, Math.PI * 0.24, 0.58, 1.3);
    spot.castShadow = false; // 保证移动端双光源 60fps 丝滑流畅，点光源负责实时软阴影
    const spotTarget = new THREE.Object3D();
    scene.add(spot);
    scene.add(spotTarget);
    spot.target = spotTarget;
    sys.flashlight = spot;
    sys.flashlightTarget = spotTarget;

    // 手电筒柔和体积光锥网格
    const coneLen = 4.6;
    const coneGeo = new THREE.ConeGeometry(1.55, coneLen, 20, 1, true);
    coneGeo.translate(0, -coneLen * 0.5, 0);
    coneGeo.rotateX(Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    scene.add(coneMesh);
    sys.flashlightCone = coneMesh;

    // 点击地面寻路金色波纹圈
    const rippleMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.34, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffe08a, transparent: true, opacity: 0, side: THREE.DoubleSide
      })
    );
    rippleMesh.rotation.x = -Math.PI / 2;
    scene.add(rippleMesh);
    sys.walkRipple = rippleMesh;

    // -------------------- 方法：切换表情 / 触发蹦跳 / 绒毛微尘 --------------------
    sys.setExpression = function (charId, expr) {
      const ch = sys.chars[charId];
      if (!ch) return;
      const targetExpr = expr || 'idle';
      if (ch.expr === targetExpr) return;
      ch.expr = targetExpr;
      const rec = V2Assets.getCharacterSprite(charId, targetExpr, V2PlushFallback.renderPlushSprite);
      ch.mat.map = rec.texture;
      ch.mat.emissiveMap = rec.texture;
      ch.mat.needsUpdate = true;
      ch.hopBoost = 0.22;
    };

    sys.getPortraitDataUrl = function (charId, expr) {
      const rec = V2Assets.getCharacterSprite(charId, expr || 'idle', V2PlushFallback.renderPlushSprite);
      return rec.dataUrl;
    };

    sys.setBubble = function (charId, text, duration) {
      const ch = sys.chars[charId];
      if (!ch) return;
      ch.bubbleText = text || '';
      ch.bubbleTimer = duration || 3.5;
    };

    sys.bounce = function (charId, strength) {
      const ch = sys.chars[charId];
      if (ch) ch.hopBoost = Math.max(ch.hopBoost, strength || 0.35);
    };

    sys.moveCharTo = function (charId, x, y, z) {
      const ch = sys.chars[charId];
      if (!ch) return;
      ch.targetPos = new THREE.Vector3(x, y, z);
    };

    sys.teleportChar = function (charId, x, y, z) {
      const ch = sys.chars[charId];
      if (!ch) return;
      ch.targetPos = null;
      ch.pos.set(x, y, z);
    };

    sys.showWalkRipple = function (x, y, z) {
      sys.walkRipple.position.set(x, y + 0.05, z);
      sys.walkRippleTimer = 0.65;
    };

    function spawnFootDust(pos) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xffecc8, transparent: true, opacity: 0.45, depthWrite: false
      }));
      sp.position.set(pos.x + (Math.random() - 0.5) * 0.24, pos.y + 0.14, pos.z + (Math.random() - 0.5) * 0.24);
      sp.scale.set(0.24, 0.24, 1);
      scene.add(sp);
      sys.dustPool.push({
        sprite: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.5 + Math.random() * 0.3, (Math.random() - 0.5) * 0.45),
        life: 0, maxLife: 0.55
      });
    }

    // -------------------- 每帧更新角色物理、手电光锥与微尘 --------------------
    sys.update = function (dt, elapsed, camera, world, moveVec, isCutscene) {
      const player = sys.chars[sys.playerId];

      // 玩家移动处理
      if (!isCutscene && moveVec && (Math.abs(moveVec.x) > 0.01 || Math.abs(moveVec.z) > 0.01)) {
        const len = Math.hypot(moveVec.x, moveVec.z);
        const speed = 4.65 * Math.min(1, len);
        const vx = (moveVec.x / len) * speed;
        const vz = (moveVec.z / len) * speed;

        const prev = player.pos.clone();
        player.pos.x += vx * dt;
        player.pos.z += vz * dt;
        world.clampAndResolvePosition(player.pos, prev);

        player.speed = speed;
        if (Math.abs(vx) > 0.18) player.flipSign = vx > 0 ? 1 : -1;

        // 平滑旋转手电筒朝向
        const targetAngle = Math.atan2(vz, vx);
        let diff = targetAngle - sys.facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        sys.facingAngle += diff * Math.min(1, dt * 11);

        // 脚下绒毛微尘粒子
        sys.dustTimer -= dt;
        if (sys.dustTimer <= 0) {
          sys.dustTimer = 0.16;
          spawnFootDust(player.pos);
          if (global.V2Audio) global.V2Audio.playStep(player.pos.y > 0.3);
        }
      } else {
        player.speed *= Math.exp(-dt * 12);
      }

      // 所有角色动画更新（含 NPC 自动走位、呼吸起伏、面向玩家与 Squash & Stretch）
      Object.values(sys.chars).forEach((ch, idx) => {
        if (ch.targetPos) {
          const dist = ch.pos.distanceTo(ch.targetPos);
          if (dist > 0.08) {
            const step = Math.min(dist, dt * 3.8);
            const dir = ch.targetPos.clone().sub(ch.pos).normalize();
            ch.pos.addScaledVector(dir, step);
            ch.speed = 3.8;
            if (Math.abs(dir.x) > 0.08) ch.flipSign = dir.x > 0 ? 1 : -1;
          } else {
            ch.pos.copy(ch.targetPos);
            ch.targetPos = null;
            ch.speed = 0;
          }
        } else if (ch !== player) {
          ch.speed *= Math.exp(-dt * 10);
          // NPC 靠近玩家时温和转头注视玩家！
          const dPlayer = ch.pos.distanceTo(player.pos);
          if (dPlayer < 4.5 && Math.abs(player.pos.x - ch.pos.x) > 0.35) {
            ch.flipSign = player.pos.x > ch.pos.x ? 1 : -1;
          }
        }

        // Paper Mario 式丝滑左右翻转
        ch.currentFlipX += (ch.flipSign - ch.currentFlipX) * Math.min(1, dt * 13);
        const safeFlip = Math.abs(ch.currentFlipX) < 0.06 ? (ch.flipSign * 0.06) : ch.currentFlipX;

        // 弹跳步态 + 呼吸起伏 + 惊喜蹦跳
        let hopY = 0;
        let squashX = 1;
        let squashY = 1;
        let tiltZ = 0;
        if (ch.speed > 0.25) {
          ch.walkPhase += dt * 13.5;
          const s = Math.abs(Math.sin(ch.walkPhase));
          hopY = s * 0.22;
          squashX = 1 + (0.5 - s) * 0.14;
          squashY = 1 + (s - 0.5) * 0.15;
          tiltZ = Math.sin(ch.walkPhase) * 0.075;
        } else {
          // 柔和毛绒呼吸起伏
          const breath = Math.sin(elapsed * 2.4 + idx * 1.15);
          squashY = 1 + breath * 0.028;
          squashX = 1 - breath * 0.018;
        }

        if (ch.hopBoost > 0.01) {
          hopY += ch.hopBoost * 0.65;
          squashY += ch.hopBoost * 0.12;
          squashX -= ch.hopBoost * 0.08;
          ch.hopBoost *= Math.exp(-dt * 7.5);
        }

        // HD-2D 精灵面向相机水平 Y 轴（保持自然立式微缩立体感，绝不仰倒失真！）
        const camYaw = Math.atan2(camera.position.x - ch.pos.x, camera.position.z - ch.pos.z);
        ch.mesh.rotation.set(0, camYaw, tiltZ);
        ch.mesh.scale.set(safeFlip * squashX, squashY, 1);
        ch.mesh.position.y = ch.meta.height * 0.44 * squashY + hopY;

        // 贴地阴影随跳跃微缩放
        const shScale = Math.max(0.55, 1 - hopY * 0.6);
        ch.contactShadow.scale.set(shScale, shScale, 1);

        if (ch.bubbleTimer > 0) {
          ch.bubbleTimer -= dt;
          if (ch.bubbleTimer <= 0) ch.bubbleText = '';
        }
      });

      // 更新玩家实时暖灯 + 手电筒光锥 + 检测是否照亮铜算盘珠！
      const pPos = player.pos;
      const fx = Math.cos(sys.facingAngle);
      const fz = Math.sin(sys.facingAngle);
      // 提灯柔光微偏镜头南侧 (+z)，确保主角正面毛绒立绘始终温暖清晰、同时投出真实地面阴影！
      const lampX = pPos.x + fx * 0.32;
      const lampY = pPos.y + 1.42 + Math.sin(elapsed * 3.5) * 0.04;
      const lampZ = pPos.z + Math.max(0.42, fz * 0.35 + 0.35);

      sys.lanternLight.position.set(lampX, lampY + 0.18, lampZ);
      sys.lanternLight.intensity = sys.lanternOn ? (5.2 + Math.sin(elapsed * 6.5) * 0.2) : 0;
      sys.lanternOrb.position.set(pPos.x + fx * 0.42, pPos.y + 1.08, pPos.z + fz * 0.42);
      sys.lanternOrb.visible = sys.lanternOn;

      const flashActive = sys.flashlightOn;
      const coneStartX = pPos.x + fx * 0.55;
      const coneStartY = pPos.y + 0.92;
      const coneStartZ = pPos.z + fz * 0.55;
      sys.flashlight.position.set(coneStartX, coneStartY + 0.35, coneStartZ);
      sys.flashlightTarget.position.set(pPos.x + fx * 5.2, pPos.y + 0.15, pPos.z + fz * 5.2);
      sys.flashlight.intensity = flashActive ? 9.5 : 0;
      sys.flashlightCone.visible = flashActive;
      if (flashActive) {
        sys.flashlightCone.position.set(coneStartX, coneStartY, coneStartZ);
        sys.flashlightCone.lookAt(pPos.x + fx * 5.2, pPos.y + 0.2, pPos.z + fz * 5.2);
      }

      // 计算手电筒光锥照亮每一颗铜算盘珠的反光程度！
      if (world && world.beads) {
        for (const bead of world.beads) {
          if (bead.collected) continue;
          const dx = bead.pos.x - pPos.x;
          const dz = bead.pos.z - pPos.z;
          const dist = Math.hypot(dx, dz);
          let lit = 0;
          if (dist < 1.9) {
            lit = 0.85;
          } else if (flashActive && dist < 6.4) {
            const dot = (dx * fx + dz * fz) / (dist || 1);
            if (dot > 0.72) {
              lit = THREE.MathUtils.clamp((dot - 0.72) / 0.26, 0, 1) * (1 - dist / 6.8);
            }
          }
          bead.litAmount += (lit - bead.litAmount) * Math.min(1, dt * 8);
        }
      }

      // 地面点击波纹更新
      if (sys.walkRippleTimer > 0) {
        sys.walkRippleTimer -= dt;
        const t = 1 - sys.walkRippleTimer / 0.65;
        sys.walkRipple.scale.setScalar(0.5 + t * 1.4);
        sys.walkRipple.material.opacity = (1 - t) * 0.75;
      } else {
        sys.walkRipple.material.opacity = 0;
      }

      // 绒毛微尘粒子更新
      for (let i = sys.dustPool.length - 1; i >= 0; i--) {
        const d = sys.dustPool[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          scene.remove(d.sprite);
          d.sprite.material.dispose();
          sys.dustPool.splice(i, 1);
          continue;
        }
        d.sprite.position.addScaledVector(d.vel, dt);
        const p = d.life / d.maxLife;
        d.sprite.material.opacity = (1 - p) * 0.42;
        d.sprite.scale.setScalar(0.22 + p * 0.26);
      }
    };

    return sys;
  }

  global.V2Characters = {
    CHARACTER_META,
    createCharacterSystem
  };
})(window);
