/* ==========================================================================
   world-builder.js — 连通可漫游 3D 微缩手作家园大地图 + 实时光影/雨幕/银河引擎
   包含：雨夜客厅、钱虎银行（推抱枕+双铜镜月光折射）、本草窗台与羊绒书房、
   实木可攀登楼梯、阁楼星夜天窗与 2500+ 颗 3D 旋转银河星海。
   ========================================================================== */
(function (global) {
  'use strict';

  function buildWorld(scene) {
    const world = {
      group: new THREE.Group(),
      walkableZones: [],
      colliders: [],
      bouncyPillows: [],
      pushPillows: [],
      mirrors: [],
      beads: [],
      herbPages: [],
      starOrbs: [],
      lamps: {},
      lights: {},
      moonlightSegments: [],
      skylight: { openProgress: 0, targetOpen: 0, leftPane: null, rightPane: null },
      rain: { active: true, opacity: 0.72, targetOpacity: 0.72, mesh: null, velocities: null },
      lightning: { timer: 4.5, flash: 0, light: null },
      galaxy: { group: null, starMat: null, cloudGroup: null, meteors: [] },
      aromaParticles: [],
      steamParticles: [],
      dustParticles: null,
      bankSolved: false,
      goldTokenMesh: null,
      teapotPos: new THREE.Vector3(-7.6, 0.62, -1.2),
      skylightTriggerPos: new THREE.Vector3(0.2, 3.2, -5.6),
      atticCenter: new THREE.Vector3(0.2, 3.2, -4.2)
    };
    scene.add(world.group);

    // -------------------- 1. 通用手作 PBR 材质库 --------------------
    const walnut = V2Textures.getWalnutFloor(5, 4);
    const walnutMat = new THREE.MeshStandardMaterial({
      map: walnut.map, bumpMap: walnut.bumpMap, bumpScale: 0.025,
      normalMap: walnut.normalMap || null,
      roughnessMap: walnut.roughnessMap || null,
      roughness: 0.72, metalness: 0.04
    });
    const atticTimber = V2Textures.getAtticTimber(3, 2);
    const atticWoodMat = new THREE.MeshStandardMaterial({
      map: atticTimber.map, bumpMap: atticTimber.bumpMap, bumpScale: 0.03,
      normalMap: atticTimber.normalMap || null,
      roughness: 0.74, metalness: 0.03
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x4e301d, roughness: 0.62, metalness: 0.05
    });
    const warmWoodMat = new THREE.MeshStandardMaterial({
      color: 0x7c4e2e, roughness: 0.58, metalness: 0.04
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6b852, roughness: 0.28, metalness: 0.82
    });
    const rugTex = V2Textures.getWovenRug();
    const rugMat = new THREE.MeshStandardMaterial({
      map: rugTex.map, bumpMap: rugTex.bumpMap, bumpScale: 0.04,
      normalMap: rugTex.normalMap || null, roughness: 0.94
    });
    const sofaKnit = V2Textures.getChunkyKnit('knitSofa', '#e6d8c3', 3, 2);
    const sofaMat = new THREE.MeshStandardMaterial({
      map: sofaKnit.map, bumpMap: sofaKnit.bumpMap, bumpScale: 0.045,
      normalMap: sofaKnit.normalMap || null, roughness: 0.92
    });
    const velvetTex = V2Textures.getRedVelvet();
    const velvetMat = new THREE.MeshStandardMaterial({
      map: velvetTex.map, normalMap: velvetTex.normalMap || null,
      roughness: 0.86, metalness: 0.06
    });
    const wallTex = V2Textures.getWallpaper(6, 2);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex.map, normalMap: wallTex.normalMap || null, roughness: 0.9
    });
    const brickMat = new THREE.MeshStandardMaterial({
      map: V2Textures.getBrick().map, roughness: 0.92
    });
    const quiltMat = new THREE.MeshStandardMaterial({
      map: V2Textures.getPatchworkQuilt().map, roughness: 0.93
    });
    const glowTex = V2Textures.makeSoftGlowTexture('rgba(255,236,184,1)', 'rgba(255,190,105,0)');

    // -------------------- 2. 戏剧级全局与环境光照 --------------------
    const hemiLight = new THREE.HemisphereLight(0x3a588a, 0x1a1524, 0.45);
    scene.add(hemiLight);

    // 窗外冷月主方向光（投射清晰软阴影）
    const moonDir = new THREE.DirectionalLight(0x7ca6e8, 0.55);
    moonDir.position.set(14, 18, 9);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(2048, 2048);
    moonDir.shadow.camera.near = 2;
    moonDir.shadow.camera.far = 48;
    const d = 15;
    moonDir.shadow.camera.left = -d;
    moonDir.shadow.camera.right = d;
    moonDir.shadow.camera.top = d;
    moonDir.shadow.camera.bottom = -d;
    moonDir.shadow.bias = -0.0005;
    scene.add(moonDir);

    // 窗外闪电瞬时光
    const lightningLight = new THREE.DirectionalLight(0xcde2ff, 0);
    lightningLight.position.set(-14, 12, -10);
    scene.add(lightningLight);
    world.lightning.light = lightningLight;

    // 阁楼星光补光（天窗打开后点亮！）
    const skylightFlood = new THREE.SpotLight(0x98c4ff, 0, 22, Math.PI * 0.42, 0.65, 1.2);
    skylightFlood.position.set(0.2, 9.5, -5.8);
    skylightFlood.target.position.set(0.2, 3.2, -3.8);
    scene.add(skylightFlood);
    scene.add(skylightFlood.target);

    world.lights = {
      hemi: hemiLight,
      moonDir,
      skylightFlood
    };

    // -------------------- 3. 微缩底座与房间主建筑结构 --------------------
    // 底座舞台托盘
    const baseTray = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.6, 15.2), darkWoodMat);
    baseTray.position.set(0, -0.32, 0.1);
    baseTray.receiveShadow = true;
    world.group.add(baseTray);

    // 金边装饰腰线
    const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(23.36, 0.09, 15.36), brassMat);
    brassTrim.position.set(0, -0.06, 0.1);
    world.group.add(brassTrim);

    // 一层完整核桃木地板
    const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.08, 14.6), walnutMat);
    mainFloor.position.set(0, -0.04, 0.1);
    mainFloor.receiveShadow = true;
    mainFloor.name = 'walkableFloor';
    world.group.add(mainFloor);

    // 北墙（后背景墙）——在阁楼大天窗处真实镂空（x: -2.65..+2.85, y: 4.35..7.55），推开天窗直望 3D 浩瀚银河！
    const backWallLeft = new THREE.Mesh(new THREE.BoxGeometry(8.65, 7.6, 0.3), wallMat);
    backWallLeft.position.set(-6.975, 3.8, -7.2);
    backWallLeft.receiveShadow = true;
    world.group.add(backWallLeft);

    const backWallRight = new THREE.Mesh(new THREE.BoxGeometry(8.45, 7.6, 0.3), wallMat);
    backWallRight.position.set(7.075, 3.8, -7.2);
    backWallRight.receiveShadow = true;
    world.group.add(backWallRight);

    const backWallCenterLow = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.35, 0.3), wallMat);
    backWallCenterLow.position.set(0.1, 2.175, -7.2);
    backWallCenterLow.receiveShadow = true;
    world.group.add(backWallCenterLow);

    const wainscotNorth = new THREE.Mesh(new THREE.BoxGeometry(22.6, 1.25, 0.36), darkWoodMat);
    wainscotNorth.position.set(0, 0.62, -7.15);
    wainscotNorth.receiveShadow = true;
    world.group.add(wainscotNorth);

    // 西墙（本草窗台大玻璃窗，镂空窗框看窗外雨夜！）
    const westWallLow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.35, 14.6), darkWoodMat);
    westWallLow.position.set(-11.2, 0.68, 0.1);
    westWallLow.receiveShadow = true;
    world.group.add(westWallLow);

    const westWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 14.6), wallMat);
    westWallTop.position.set(-11.2, 6.9, 0.1);
    world.group.add(westWallTop);

    const westWallNorthPillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.2, 3.4), wallMat);
    westWallNorthPillar.position.set(-11.2, 3.8, -5.5);
    world.group.add(westWallNorthPillar);

    const westWallSouthPillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.2, 4.4), wallMat);
    westWallSouthPillar.position.set(-11.2, 3.8, 5.1);
    world.group.add(westWallSouthPillar);

    // 西窗木格棂 + 冰蓝玻璃反光
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x6c96c9, transparent: true, opacity: 0.22,
      roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide
    });
    const westGlass = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 4.8), glassMat);
    westGlass.rotation.y = Math.PI / 2;
    westGlass.position.set(-11.15, 3.7, -0.5);
    world.group.add(westGlass);
    for (let gz = -2.8; gz <= 2.2; gz += 1.6) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.9, 0.1), darkWoodMat);
      mullion.position.set(-11.1, 3.75, gz);
      world.group.add(mullion);
    }
    const westCross = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 6.8), darkWoodMat);
    westCross.position.set(-11.1, 3.75, -0.5);
    world.group.add(westCross);

    // 东墙（钱虎银行月光窗）
    const eastWallLow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 14.6), darkWoodMat);
    eastWallLow.position.set(11.2, 0.45, 0.1);
    world.group.add(eastWallLow);
    const eastWallNorth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.8, 10.6), wallMat);
    eastWallNorth.position.set(11.2, 4.2, -1.9);
    eastWallNorth.receiveShadow = true;
    world.group.add(eastWallNorth);
    const eastWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 4.2), wallMat);
    eastWallTop.position.set(11.2, 6.5, 5.3);
    world.group.add(eastWallTop);
    // 东月光窗棂
    const eastGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.5), glassMat);
    eastGlass.rotation.y = -Math.PI / 2;
    eastGlass.position.set(11.15, 3.15, 5.2);
    world.group.add(eastGlass);
    const eastWindowGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: V2Textures.makeSoftGlowTexture('rgba(165,208,255,0.85)', 'rgba(110,165,255,0)'),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    eastWindowGlow.position.set(11.0, 2.1, 5.2);
    eastWindowGlow.scale.set(3.4, 3.8, 1);
    world.group.add(eastWindowGlow);

    // =========================================================================
    // 区域 1：雨夜客厅 (x: -4.6..+4.0, z: +0.4..+6.8)
    // =========================================================================
    // 编织圆地毯
    const livingRug = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.3, 0.04, 48), rugMat);
    livingRug.position.set(-0.7, 0.02, 3.7);
    livingRug.receiveShadow = true;
    livingRug.name = 'walkableFloor';
    world.group.add(livingRug);

    // 3D 蓬松针织大沙发
    const sofaGroup = new THREE.Group();
    sofaGroup.position.set(-0.8, 0, 1.15);
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.62, 1.38), sofaMat);
    sofaBase.position.y = 0.42; sofaBase.castShadow = true; sofaBase.receiveShadow = true;
    sofaGroup.add(sofaBase);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.05, 0.42), sofaMat);
    sofaBack.position.set(0, 0.92, -0.5); sofaBack.castShadow = true; sofaBack.receiveShadow = true;
    sofaGroup.add(sofaBack);
    for (const sx of [-1.85, 1.85]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 1.4), sofaMat);
      arm.position.set(sx, 0.56, 0); arm.castShadow = true; arm.receiveShadow = true;
      sofaGroup.add(arm);
    }
    // 4 只核桃木圆沙发脚
    for (const lx of [-1.6, 1.6]) {
      for (const lz of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.22, 10), darkWoodMat);
        leg.position.set(lx, 0.11, lz);
        sofaGroup.add(leg);
      }
    }
    world.group.add(sofaGroup);
    world.colliders.push({ x: -0.8, z: 1.15, hw: 2.1, hd: 0.78, floor: 0 });

    // 可被撞得 Q 弹晃动的 3D 针织抱枕（沙发上 3 只 + 地毯边 1 只大懒人抱枕）
    const pillowColors = [
      ['knitAmber', '#dfad64'],
      ['knitRose', '#c96f68'],
      ['knitSlate', '#6c87a8'],
      ['knitCream2', '#e9d8be']
    ];
    const bouncySpecs = [
      { pos: [-1.8, 0.92, 1.15], r: 0.36, color: pillowColors[0], onFloor: false },
      { pos: [-0.8, 0.94, 1.05], r: 0.38, color: pillowColors[1], onFloor: false },
      { pos: [0.25, 0.92, 1.15], r: 0.36, color: pillowColors[2], onFloor: false },
      { pos: [-3.9, 0.32, 4.9], r: 0.52, color: pillowColors[3], onFloor: true }
    ];
    for (const spec of bouncySpecs) {
      const kt = V2Textures.getChunkyKnit(spec.color[0], spec.color[1], 2, 2);
      const pMat = new THREE.MeshStandardMaterial({
        map: kt.map, bumpMap: kt.bumpMap, bumpScale: 0.04, roughness: 0.92
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(spec.r, 20, 16), pMat);
      mesh.scale.set(1.15, 0.72, 0.95);
      mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      mesh.castShadow = true; mesh.receiveShadow = true;
      world.group.add(mesh);
      world.bouncyPillows.push({
        mesh, baseScale: mesh.scale.clone(), basePos: mesh.position.clone(),
        wobble: 0, wobbleVel: 0, onFloor: spec.onFloor, radius: spec.r * 1.15
      });
    }

    // 核桃木矮茶几 + 翻倒的小木算盘
    const tableGroup = new THREE.Group();
    tableGroup.position.set(-0.75, 0, 3.85);
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.15), warmWoodMat);
    tableTop.position.y = 0.54; tableTop.castShadow = true; tableTop.receiveShadow = true;
    tableGroup.add(tableTop);
    for (const tx of [-0.82, 0.82]) {
      for (const tz of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.52, 10), darkWoodMat);
        leg.position.set(tx, 0.26, tz); leg.castShadow = true;
        tableGroup.add(leg);
      }
    }
    // 翻倒的迷你算盘架
    const abacus = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.36), darkWoodMat);
    abacus.position.set(0.28, 0.65, 0.1);
    abacus.rotation.set(0.14, 0.38, -0.1);
    tableGroup.add(abacus);
    world.group.add(tableGroup);
    world.colliders.push({ x: -0.75, z: 3.85, hw: 1.12, hd: 0.65, floor: 0 });

    // 客厅落地暖灯（Lamp #1）
    world.lamps.living = createFloorLamp(world.group, -3.55, 0, 1.35, 0xffb85c, glowTex);
    world.colliders.push({ x: -3.55, z: 1.35, hw: 0.38, hd: 0.38, floor: 0 });

    // 4 颗反光滚落铜算盘珠（第 1 章 3D 手电寻踪收集物）
    const beadCoords = [
      { id: 'bead_0', x: -2.35, z: 2.08, hint: '沙发边滚落的铜算盘珠' },
      { id: 'bead_1', x: 0.65, z: 4.55, hint: '茶几角反光的铜算盘珠' },
      { id: 'bead_2', x: -3.95, z: 5.75, hint: '抱枕旁发亮的铜算盘珠' },
      { id: 'bead_3', x: 2.15, z: 2.05, hint: '过道边滚动的铜算盘珠' }
    ];
    beadCoords.forEach((b, idx) => {
      const g = new THREE.Group();
      g.position.set(b.x, 0.13, b.z);
      const beadMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 18, 14),
        new THREE.MeshStandardMaterial({
          color: 0xe9a949, roughness: 0.22, metalness: 0.85,
          emissive: 0x6b3a08, emissiveIntensity: 0.25
        })
      );
      beadMesh.scale.set(1.15, 0.72, 1.15);
      beadMesh.castShadow = true;
      g.add(beadMesh);

      const glint = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xffe49c, transparent: true, opacity: 0.18,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      glint.scale.set(0.75, 0.75, 1);
      glint.position.y = 0.08;
      g.add(glint);

      world.group.add(g);
      world.beads.push({
        id: b.id, index: idx, hint: b.hint, group: g, mesh: beadMesh, glint,
        pos: new THREE.Vector3(b.x, 0.13, b.z), collected: false, litAmount: 0
      });
    });

    // =========================================================================
    // 区域 2：钱虎银行（东区 x: +4.6..+10.8, z: +0.4..+6.8）
    // =========================================================================
    // 深红金边银行地毯
    const bankRug = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.03, 5.8), velvetMat);
    bankRug.position.set(7.7, 0.015, 3.6);
    bankRug.receiveShadow = true;
    bankRug.name = 'walkableFloor';
    world.group.add(bankRug);

    // 实木红绒钱虎银行柜台（位于 x=7.5, z=1.35）
    const bankGroup = new THREE.Group();
    bankGroup.position.set(7.5, 0, 1.35);
    const counterBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.05), darkWoodMat);
    counterBody.position.y = 0.525; counterBody.castShadow = true; counterBody.receiveShadow = true;
    bankGroup.add(counterBody);
    // 前面红绒镶板
    const counterFront = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.82, 0.08), velvetMat);
    counterFront.position.set(0, 0.52, 0.52);
    bankGroup.add(counterFront);
    // 顶部大理石/暖木台面
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 1.22), warmWoodMat);
    counterTop.position.y = 1.08; counterTop.castShadow = true; counterTop.receiveShadow = true;
    bankGroup.add(counterTop);
    // 烫金「钱虎银行」立体招牌
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.82, 0.12),
      new THREE.MeshStandardMaterial({ map: V2Textures.makeBankSignTexture(), roughness: 0.42, metalness: 0.2 })
    );
    signBoard.position.set(0, 2.25, -0.35);
    signBoard.castShadow = true;
    bankGroup.add(signBoard);
    for (const px of [-1.15, 1.15]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 10), brassMat);
      post.position.set(px, 1.72, -0.35);
      bankGroup.add(post);
    }
    // 金库铜锁扣（月光折射最终目标！）
    const vaultClasp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffd166, roughness: 0.2, metalness: 0.9,
        emissive: 0x5c3c05, emissiveIntensity: 0.2
      })
    );
    vaultClasp.position.set(0, 1.05, 0.58);
    bankGroup.add(vaultClasp);
    world.vaultClasp = vaultClasp;
    world.vaultClaspWorldPos = new THREE.Vector3(7.5, 1.05, 1.93);

    // 柜台下方软垫 + 藏在垫下的「金色软圆牌」（找到后显形闪耀！）
    const bankCushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.22, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xe6c796, roughness: 0.92 })
    );
    bankCushion.position.set(0, 0.11, 0.85);
    bankCushion.receiveShadow = true;
    bankGroup.add(bankCushion);

    const goldToken = new THREE.Group();
    goldToken.position.set(7.5, 0.38, 2.25);
    const tokenCoin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.07, 24),
      new THREE.MeshStandardMaterial({
        color: 0xffd858, roughness: 0.2, metalness: 0.85,
        emissive: 0xc27b10, emissiveIntensity: 0.55
      })
    );
    tokenCoin.rotation.x = Math.PI / 2;
    goldToken.add(tokenCoin);
    const tokenGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffe07d, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    tokenGlow.scale.set(1.2, 1.2, 1);
    goldToken.add(tokenGlow);
    goldToken.visible = false;
    world.group.add(goldToken);
    world.goldTokenMesh = goldToken;

    world.group.add(bankGroup);
    world.colliders.push({ x: 7.5, z: 1.35, hw: 1.85, hd: 0.72, floor: 0 });

    // 钱虎银行金丝带暖灯（Lamp #2）
    world.lamps.bank = createBankLamp(world.group, 9.75, 0, 1.45, 0xffaa5e, glowTex);
    world.colliders.push({ x: 9.75, z: 1.45, hw: 0.36, hd: 0.36, floor: 0 });

    // 2 只可推动的 3D 针织大抱枕（挡在月光路径上！）
    // Pillow 0: 挡在 Mirror A (9.4, 5.2) 与 Mirror B (5.4, 5.2) 之间的 (7.4, 5.2)，推动后滑向 (7.4, 6.25)
    // Pillow 1: 挡在 Mirror B (5.4, 5.2) 与 Vault Clasp (7.5, 1.93) 之间的 (6.45, 3.6)，推动后滑向 (4.95, 3.5)
    const pushSpecs = [
      {
        id: 'push_pillow_0', name: '薄荷粗针大抱枕',
        start: new THREE.Vector3(7.4, 0.52, 5.2),
        cleared: new THREE.Vector3(7.4, 0.52, 6.32),
        colorKey: 'knitMint', hex: '#94bba8'
      },
      {
        id: 'push_pillow_1', name: '焦糖暖绒大抱枕',
        start: new THREE.Vector3(6.45, 0.52, 3.55),
        cleared: new THREE.Vector3(4.95, 0.52, 3.55),
        colorKey: 'knitOchre', hex: '#d49a5d'
      }
    ];
    pushSpecs.forEach((ps) => {
      const kt = V2Textures.getChunkyKnit(ps.colorKey, ps.hex, 2, 2);
      const mat = new THREE.MeshStandardMaterial({
        map: kt.map, bumpMap: kt.bumpMap, bumpScale: 0.05, roughness: 0.9
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 22, 18), mat);
      mesh.scale.set(1.12, 0.82, 1.05);
      mesh.position.copy(ps.start);
      mesh.castShadow = true; mesh.receiveShadow = true;
      world.group.add(mesh);

      // 地面柔和引导轨道点
      const destRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.44, 24),
        new THREE.MeshBasicMaterial({ color: 0xf7d27d, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
      );
      destRing.rotation.x = -Math.PI / 2;
      destRing.position.set(ps.cleared.x, 0.04, ps.cleared.z);
      world.group.add(destRing);

      world.pushPillows.push({
        id: ps.id, name: ps.name, mesh, destRing,
        pos: ps.start.clone(), targetPos: ps.start.clone(),
        startPos: ps.start.clone(), clearedPos: ps.cleared.clone(),
        pushed: false, wobble: 0
      });
    });

    // 2 面可互动旋转的 3D 黄铜小铜镜（Mirror A 与 Mirror B）
    // 旋转角（弧度，控制折射出射光方向）：
    // Mirror A 在 (9.4, 5.2)，正确方向指向 Mirror B (5.4, 5.2)，即方向角 Math.PI (-x)
    // Mirror B 在 (5.4, 5.2)，正确方向指向 Vault Clasp (7.5, 1.93)，方向向量 (+2.1, -3.27) => atan2(-3.27, 2.1) ≈ -1.00 rad
    const mirrorSpecs = [
      {
        id: 'mirror_a', name: '东窗小铜镜 A',
        pos: new THREE.Vector3(9.4, 0, 5.2),
        angles: [-2.35, -1.57, Math.PI, 2.35], // index 2 = Math.PI (直指西侧镜B!)
        correctIndex: 2,
        currentIndex: 0
      },
      {
        id: 'mirror_b', name: '柜台小铜镜 B',
        pos: new THREE.Vector3(5.4, 0, 5.2),
        angles: [0.2, -0.4, Math.atan2(1.93 - 5.2, 7.5 - 5.4), -1.85], // index 2 = 精准直射金库铜扣!
        correctIndex: 2,
        currentIndex: 0
      }
    ];
    mirrorSpecs.forEach((ms) => {
      const mGroup = new THREE.Group();
      mGroup.position.copy(ms.pos);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.14, 16), darkWoodMat);
      stand.position.y = 0.07; stand.castShadow = true;
      mGroup.add(stand);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.85, 12), brassMat);
      stem.position.y = 0.52; stem.castShadow = true;
      mGroup.add(stem);

      const headGroup = new THREE.Group();
      headGroup.position.y = 1.05;
      const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 24), brassMat);
      frame.rotation.z = Math.PI / 2;
      frame.castShadow = true;
      headGroup.add(frame);
      const glassFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.35, 24),
        new THREE.MeshStandardMaterial({
          color: 0xdbeeff, roughness: 0.08, metalness: 0.95,
          emissive: 0x3b608f, emissiveIntensity: 0.35
        })
      );
      glassFace.rotation.y = Math.PI / 2;
      glassFace.position.x = 0.045;
      headGroup.add(glassFace);
      mGroup.add(headGroup);

      world.group.add(mGroup);
      world.colliders.push({ x: ms.pos.x, z: ms.pos.z, hw: 0.42, hd: 0.42, floor: 0 });
      world.mirrors.push({
        id: ms.id, name: ms.name, group: mGroup, head: headGroup,
        pos: ms.pos.clone(), beamY: 1.05,
        angles: ms.angles, correctIndex: ms.correctIndex,
        currentIndex: ms.currentIndex, currentYaw: ms.angles[ms.currentIndex]
      });
    });

    // 3 段真实体积月光光束（东窗→镜A、镜A→镜B/抱枕、镜B→铜扣/抱枕）
    for (let i = 0; i < 3; i++) {
      const beam = createVolumetricBeam(0xa8d4ff);
      world.group.add(beam);
      world.moonlightSegments.push(beam);
    }

    // =========================================================================
    // 区域 3：本草窗台与爷爷奶奶羊绒书房（西区 x: -10.8..-4.8, z: -6.5..+4.2）
    // =========================================================================
    const studyRug = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.03, 6.2),
      new THREE.MeshStandardMaterial({ color: 0x5c7264, roughness: 0.94 })
    );
    studyRug.position.set(-7.8, 0.015, -1.4);
    studyRug.receiveShadow = true;
    studyRug.name = 'walkableFloor';
    world.group.add(studyRug);

    // 本草长木窗台（沿西窗内侧）+ 4 只半透明玻璃草药罐
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.92, 6.4), warmWoodMat);
    sill.position.set(-10.55, 0.46, -0.5);
    sill.castShadow = true; sill.receiveShadow = true;
    world.group.add(sill);
    world.colliders.push({ x: -10.55, z: -0.5, hw: 0.55, hd: 3.3, floor: 0 });

    const jarSpecs = [
      { z: -2.5, col: 0xe68b38, label: '陈皮' },
      { z: -1.15, col: 0xf4cf58, label: '桂花' },
      { z: 0.2, col: 0xc23c42, label: '红枣' },
      { z: 1.55, col: 0x59b884, label: '薄荷' }
    ];
    jarSpecs.forEach((js) => {
      const jg = new THREE.Group();
      jg.position.set(-10.48, 0.92, js.z);
      // 罐内干草本内容物
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.2, 0.34, 14),
        new THREE.MeshStandardMaterial({ color: js.col, roughness: 0.78, emissive: js.col, emissiveIntensity: 0.14 })
      );
      fill.position.y = 0.2;
      jg.add(fill);
      // 半透明玻璃罐体
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.25, 0.54, 16),
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff, transparent: true, opacity: 0.36, roughness: 0.12, metalness: 0.05
        })
      );
      glass.position.y = 0.28;
      jg.add(glass);
      // 软木塞盖
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.12, 12), warmWoodMat);
      cork.position.y = 0.58;
      jg.add(cork);
      world.group.add(jg);
    });

    // 爷爷奶奶书房壁炉（北墙西段 x = -8.4, z = -6.5）—— Lamp #3
    const fpGroup = new THREE.Group();
    fpGroup.position.set(-8.4, 0, -6.55);
    const fpBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.35, 0.95), brickMat);
    fpBody.position.y = 1.18; fpBody.castShadow = true; fpBody.receiveShadow = true;
    fpGroup.add(fpBody);
    const fpMantle = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 1.15), darkWoodMat);
    fpMantle.position.y = 2.4; fpMantle.castShadow = true;
    fpGroup.add(fpMantle);
    const fpOpening = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 1.15, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x1a1312, roughness: 0.95 })
    );
    fpOpening.position.set(0, 0.58, 0.4);
    fpGroup.add(fpOpening);
    // 柴火余烬（点亮前微暗，点亮后熊熊暖金炉火！）
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0x3b2214, emissive: 0xff6e24, emissiveIntensity: 0.08, roughness: 0.85
    });
    const embers = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), emberMat);
    embers.scale.set(1.5, 0.68, 0.8);
    embers.position.set(0, 0.24, 0.38);
    fpGroup.add(embers);
    const fireLight = new THREE.PointLight(0xff8e3c, 0, 12, 1.5);
    fireLight.position.set(0, 0.85, 0.95);
    fpGroup.add(fireLight);
    const fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xff9a44, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    fireGlow.position.set(0, 0.65, 0.65);
    fireGlow.scale.set(2.2, 1.9, 1);
    fpGroup.add(fireGlow);
    world.group.add(fpGroup);
    world.colliders.push({ x: -8.4, z: -6.5, hw: 1.45, hd: 0.65, floor: 0 });
    world.lamps.study = {
      lit: false, targetIntensity: 0, light: fireLight,
      emissiveMat: emberMat, glow: fireGlow, maxIntensity: 6.2, flicker: true
    };

    // 羊绒书房大木书柜（x = -5.5, z = -6.55）
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(-5.5, 0, -6.55);
    const shelfBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.8, 0.72), darkWoodMat);
    shelfBody.position.y = 1.4; shelfBody.castShadow = true; shelfBody.receiveShadow = true;
    shelfGroup.add(shelfBody);
    const bookColors = [0xa8433c, 0x436a8f, 0xd49b46, 0x527d63, 0x7b5680, 0xc76d42];
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 7; b++) {
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.46 + ((b * 7 + row) % 3) * 0.06, 0.45),
          new THREE.MeshStandardMaterial({ color: bookColors[(b + row * 2) % bookColors.length], roughness: 0.82 })
        );
        bk.position.set(-0.78 + b * 0.26, 0.65 + row * 0.76, 0.18);
        shelfGroup.add(bk);
      }
    }
    world.group.add(shelfGroup);
    world.colliders.push({ x: -5.5, z: -6.55, hw: 1.15, hd: 0.48, floor: 0 });

    // 暖陶冲茶小圆桌 + 暖陶壶与蒸汽粒子（位于 -7.6, 0, -1.2）
    const teaTable = new THREE.Group();
    teaTable.position.set(-7.6, 0, -1.2);
    const ttTop = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 24), warmWoodMat);
    ttTop.position.y = 0.62; ttTop.castShadow = true; ttTop.receiveShadow = true;
    teaTable.add(ttTop);
    const ttLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.6, 12), darkWoodMat);
    ttLeg.position.y = 0.3;
    teaTable.add(ttLeg);
    // 暖陶壶
    const potMat = new THREE.MeshStandardMaterial({ color: 0xb65d3b, roughness: 0.56, metalness: 0.08 });
    const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), potMat);
    potBody.scale.set(1.1, 0.85, 1.1);
    potBody.position.set(0, 0.84, 0);
    potBody.castShadow = true;
    teaTable.add(potBody);
    const potLid = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), potMat);
    potLid.position.set(0, 1.08, 0);
    teaTable.add(potLid);
    // 4 只小瓷杯
    for (let c = 0; c < 4; c++) {
      const a = c * Math.PI * 0.5 + 0.4;
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.065, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.35 })
      );
      cup.position.set(Math.cos(a) * 0.46, 0.73, Math.sin(a) * 0.46);
      teaTable.add(cup);
    }
    world.group.add(teaTable);
    world.colliders.push({ x: -7.6, z: -1.2, hw: 0.92, hd: 0.92, floor: 0 });

    // 蒸汽粒子（围绕暖陶壶缓慢升腾）
    for (let s = 0; s < 14; s++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xfff5e4, transparent: true, opacity: 0.28, depthWrite: false
      }));
      sp.position.set(-7.6, 1.1 + s * 0.14, -1.2);
      sp.scale.set(0.32, 0.32, 1);
      world.group.add(sp);
      world.steamParticles.push({ sprite: sp, phase: (s / 14) * Math.PI * 2, boost: 0 });
    }

    // 4 页飘散的本草手账页（第 3 章闻香寻页）
    const herbSpecs = [
      { id: 'herb_0', name: '陈皮顺气页', x: -9.55, z: 1.6, col: 0xffa64d },
      { id: 'herb_1', name: '桂花甜香页', x: -9.65, z: -3.2, col: 0xffe066 },
      { id: 'herb_2', name: '红枣温润页', x: -6.1, z: -4.9, col: 0xff6b78 },
      { id: 'herb_3', name: '薄荷清朗页', x: -5.5, z: 0.45, col: 0x6ee7b7 }
    ];
    herbSpecs.forEach((hs, idx) => {
      const g = new THREE.Group();
      g.position.set(hs.x, 0.52, hs.z);
      const pageMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.6),
        new THREE.MeshStandardMaterial({
          color: 0xfff3d8, roughness: 0.72, side: THREE.DoubleSide,
          emissive: hs.col, emissiveIntensity: 0.28
        })
      );
      pageMesh.rotation.set(-0.35, idx * 0.6, 0.18);
      g.add(pageMesh);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: hs.col, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.scale.set(1.15, 1.15, 1);
      g.add(halo);
      world.group.add(g);

      // 飘浮香气轨迹粒子
      const motes = [];
      for (let m = 0; m < 6; m++) {
        const ms = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex, color: hs.col, transparent: true, opacity: 0.45,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        ms.scale.set(0.24, 0.24, 1);
        world.group.add(ms);
        motes.push({ sprite: ms, offset: (m / 6) * Math.PI * 2 });
      }
      world.herbPages.push({
        id: hs.id, index: idx, name: hs.name, color: hs.col,
        group: g, pageMesh, halo, motes,
        pos: new THREE.Vector3(hs.x, 0.52, hs.z), collected: false
      });
    });

    // =========================================================================
    // 区域 4：实木可攀登楼梯 + 阁楼星夜天窗平台 (y = 3.2)
    // =========================================================================
    // 楼梯区域：x in [3.95, 5.65], z 从 +0.2 (y=0) 向上延伸至 -4.6 (y=3.2)
    const numSteps = 14;
    const stairStartZ = 0.2;
    const stairEndZ = -4.6;
    const atticY = 3.2;
    for (let i = 0; i < numSteps; i++) {
      const t = (i + 0.5) / numSteps;
      const sy = t * atticY;
      const sz = stairStartZ + t * (stairEndZ - stairStartZ);
      const stepDepth = Math.abs(stairEndZ - stairStartZ) / numSteps + 0.08;
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.22, stepDepth), warmWoodMat);
      step.position.set(4.8, sy - 0.1, sz);
      step.castShadow = true; step.receiveShadow = true;
      step.name = 'walkableFloor';
      world.group.add(step);

      // 阶梯中央小地毯条
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, stepDepth + 0.02), velvetMat);
      runner.position.set(4.8, sy + 0.02, sz);
      runner.receiveShadow = true;
      world.group.add(runner);
    }
    // 楼梯两侧实木扶手
    for (const rx of [4.0, 5.6]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 5.85), darkWoodMat);
      rail.position.set(rx, atticY * 0.5 + 0.72, (stairStartZ + stairEndZ) * 0.5);
      rail.rotation.x = Math.atan2(atticY, Math.abs(stairEndZ - stairStartZ));
      rail.castShadow = true;
      world.group.add(rail);
    }

    // 楼梯顶部过渡平台 (x: 3.95..5.65, z: -4.6..-6.9, y = 3.2)
    const stairLanding = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 2.35), walnutMat);
    stairLanding.position.set(4.8, atticY - 0.12, -5.78);
    stairLanding.castShadow = true; stairLanding.receiveShadow = true;
    stairLanding.name = 'walkableFloor';
    world.group.add(stairLanding);

    // 阁楼大平台 (x: -4.0..+4.0, z: -7.0..-1.6, y = 3.2)
    const atticDeck = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.24, 5.4), atticWoodMat);
    atticDeck.position.set(0.0, atticY - 0.12, -4.3);
    atticDeck.castShadow = true; atticDeck.receiveShadow = true;
    atticDeck.name = 'walkableFloor';
    world.group.add(atticDeck);

    // 阁楼承重立柱（下方做温馨木拱门装饰）
    for (const px of [-3.8, 0.0, 3.85]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, atticY, 0.28), darkWoodMat);
      pillar.position.set(px, atticY * 0.5, -1.72);
      pillar.castShadow = true;
      world.group.add(pillar);
    }
    // 阁楼南边矮护栏（不挡视野）
    const atticFrontRail = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.1, 0.12), darkWoodMat);
    atticFrontRail.position.set(0.0, atticY + 0.58, -1.66);
    world.group.add(atticFrontRail);
    for (let bx = -3.6; bx <= 3.6; bx += 0.9) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.58, 8), darkWoodMat);
      post.position.set(bx, atticY + 0.29, -1.66);
      world.group.add(post);
    }

    // 阁楼中央大拼布毯（大团圆与摄影舞台！）
    const atticQuilt = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 3.4), quiltMat);
    atticQuilt.position.set(0.1, atticY + 0.025, -4.2);
    atticQuilt.receiveShadow = true;
    atticQuilt.name = 'walkableFloor';
    world.group.add(atticQuilt);

    // 阁楼星夜小露营暖灯（Lamp #4，精致比例展示暖金玻璃灯芯！）
    world.lamps.attic = createCampingLantern(world.group, 0.1, atticY, -2.72, 0xffcc70, glowTex);

    // 阁楼可推开的 3D 双扇木天窗（正对北墙真实镂空窗洞，窗外即 2600+ 颗立体闪烁银河！）
    const skylightFrame = new THREE.Group();
    skylightFrame.position.set(0.1, atticY + 2.75, -7.05);
    skylightFrame.rotation.x = 0.08;
    // 外框
    const frameThick = 0.18;
    const frameW = 5.4, frameH = 3.1;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.3, frameThick, 0.26), darkWoodMat);
    topBar.position.y = frameH / 2; skylightFrame.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.3, frameThick, 0.26), darkWoodMat);
    botBar.position.y = -frameH / 2; skylightFrame.add(botBar);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameThick, frameH, 0.26), darkWoodMat);
    leftBar.position.x = -frameW / 2; skylightFrame.add(leftBar);
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameThick, frameH, 0.26), darkWoodMat);
    rightBar.position.x = frameW / 2; skylightFrame.add(rightBar);

    // 左/右可旋转铰链天窗扇（全镂空透明，开窗直望漫天星河！）
    const leftPivot = new THREE.Group();
    leftPivot.position.set(-frameW / 2 + 0.09, 0, 0.04);
    const leftPane = createSkylightSash(frameW / 2 - 0.12, frameH - 0.18, darkWoodMat, glassMat);
    leftPane.position.x = (frameW / 2 - 0.12) / 2;
    leftPivot.add(leftPane);
    skylightFrame.add(leftPivot);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(frameW / 2 - 0.09, 0, 0.04);
    const rightPane = createSkylightSash(frameW / 2 - 0.12, frameH - 0.18, darkWoodMat, glassMat);
    rightPane.position.x = -(frameW / 2 - 0.12) / 2;
    rightPivot.add(rightPane);
    skylightFrame.add(rightPivot);

    world.group.add(skylightFrame);
    world.skylight.leftPane = leftPivot;
    world.skylight.rightPane = rightPivot;

    // 8 颗第 4 章星光记忆球（最初隐藏，推开阁楼天窗后优雅浮现于阁楼与天窗边缘！）
    const starOrbCoords = [
      [-2.8, atticY + 0.95, -5.3],
      [-1.4, atticY + 1.15, -5.8],
      [0.15, atticY + 1.25, -5.9],
      [1.7, atticY + 1.15, -5.6],
      [3.1, atticY + 0.95, -4.9],
      [-2.5, atticY + 0.85, -2.7],
      [2.4, atticY + 0.85, -2.7],
      [0.15, atticY + 0.95, -2.3]
    ];
    starOrbCoords.forEach((sc, idx) => {
      const og = new THREE.Group();
      og.position.set(sc[0], sc[1], sc[2]);
      og.visible = false;
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 1),
        new THREE.MeshStandardMaterial({
          color: 0xfff3ba, emissive: 0xffc857, emissiveIntensity: 0.95, roughness: 0.15
        })
      );
      og.add(core);
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xffe494, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      aura.scale.set(1.05, 1.05, 1);
      og.add(aura);
      world.group.add(og);
      world.starOrbs.push({
        index: idx, group: og, core, aura,
        baseY: sc[1], pos: new THREE.Vector3(sc[0], sc[1], sc[2]),
        collected: false
      });
    });

    // =========================================================================
    // 5. 浩瀚 3D 银河星海（2500+ 颗立体闪烁繁星 + 柔和云海 + 真实流星）
    // =========================================================================
    buildGalaxyAndCloudSea(scene, world, glowTex);

    // =========================================================================
    // 6. 窗外实时 3D 暴雨雨幕 + 室内悬浮暖尘粒子
    // =========================================================================
    buildRainAndDust(scene, world, glowTex);

    // =========================================================================
    // 7. 空间可行走高度查询与碰撞检测
    // =========================================================================
    world.getFloorHeight = function (x, z, currentY) {
      // 楼梯坡道 (x: 3.85..5.75, z: -4.7..+0.35)
      if (x >= 3.85 && x <= 5.75 && z <= 0.35 && z >= -4.75) {
        const t = THREE.MathUtils.clamp((0.2 - z) / (0.2 - (-4.6)), 0, 1);
        return t * atticY;
      }
      // 阁楼平台 + 顶部过渡平台
      if (currentY > 1.8) {
        if ((x >= -3.85 && x <= 5.6 && z >= -6.8 && z <= -1.75)) {
          return atticY;
        }
      }
      return 0;
    };

    world.clampAndResolvePosition = function (pos, prevPos) {
      const y = pos.y;
      const onAttic = y > 1.85;
      const onStairs = pos.x >= 3.92 && pos.x <= 5.68 && pos.z <= 0.32 && pos.z >= -4.75;

      if (onAttic) {
        // 如果走到楼梯口向下
        if (pos.x >= 4.05 && pos.x <= 5.55 && pos.z > -4.75 && pos.z <= -3.5) {
          // 允许顺利下楼
        } else {
          pos.x = THREE.MathUtils.clamp(pos.x, -3.55, 5.35);
          pos.z = THREE.MathUtils.clamp(pos.z, -6.45, -2.05);
        }
      } else if (onStairs && prevPos.y > 0.18) {
        pos.x = THREE.MathUtils.clamp(pos.x, 4.15, 5.45);
      } else {
        // 一层空间边界
        pos.x = THREE.MathUtils.clamp(pos.x, -10.05, 10.45);
        pos.z = THREE.MathUtils.clamp(pos.z, -6.25, 6.65);

        // 防止穿进阁楼底部承重背区 (x: -4.1..+3.9, z < -1.15)
        if (pos.x > -4.15 && pos.x < 3.9 && pos.z < -1.05) {
          if (prevPos.z >= -1.05) pos.z = -1.05;
          else if (prevPos.x <= -4.15) pos.x = -4.15;
          else pos.x = 3.9;
        }

        // 一层障碍物碰撞
        const playerR = 0.42;
        for (const c of world.colliders) {
          if (c.floor !== 0) continue;
          const dx = pos.x - c.x;
          const dz = pos.z - c.z;
          const rx = c.hw + playerR;
          const rz = c.hd + playerR;
          if (Math.abs(dx) < rx && Math.abs(dz) < rz) {
            const ox = rx - Math.abs(dx);
            const oz = rz - Math.abs(dz);
            if (ox < oz) pos.x += dx >= 0 ? ox : -ox;
            else pos.z += dz >= 0 ? oz : -oz;
          }
        }
      }

      // 重新计算精确脚底高度
      pos.y = world.getFloorHeight(pos.x, pos.z, pos.y);
      return pos;
    };

    // =========================================================================
    // 8. 钱虎银行实时 3D 月光折射光线计算器
    // =========================================================================
    world.updateMoonlightPuzzle = function (dt) {
      // 平滑插值铜镜角度与抱枕滑动
      for (const m of world.mirrors) {
        const target = m.angles[m.currentIndex];
        let diff = target - m.currentYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        m.currentYaw += diff * Math.min(1, dt * 10);
        // 铜镜镜面法线朝向与入射/出射视觉角度对齐
        m.head.rotation.y = -m.currentYaw;
      }
      for (const pp of world.pushPillows) {
        pp.pos.lerp(pp.targetPos, Math.min(1, dt * 7));
        pp.mesh.position.copy(pp.pos);
        if (pp.wobble > 0.001) {
          pp.wobble *= Math.exp(-dt * 5.5);
          const s = Math.sin(performance.now() * 0.022) * pp.wobble * 0.22;
          pp.mesh.scale.set(1.12 + s, 0.82 - s * 0.8, 1.05 + s);
        } else {
          pp.mesh.scale.set(1.12, 0.82, 1.05);
        }
        pp.destRing.visible = !pp.pushed;
      }

      // 光束 0：东窗 (11.1, 1.05, 5.2) -> 铜镜 A (9.4, 1.05, 5.2)
      const pWin = new THREE.Vector3(11.1, 1.05, 5.2);
      const pMirA = new THREE.Vector3(9.4, 1.05, 5.2);
      const pMirB = new THREE.Vector3(5.4, 1.05, 5.2);
      const pClasp = world.vaultClaspWorldPos;

      orientBeam(world.moonlightSegments[0], pWin, pMirA, true, 0xa8d4ff);

      // 光束 1：从镜 A 射出
      const mirA = world.mirrors[0];
      const dirA = new THREE.Vector3(Math.cos(mirA.currentYaw), 0, Math.sin(mirA.currentYaw));
      const aAligned = mirA.currentIndex === mirA.correctIndex;
      const p0Cleared = world.pushPillows[0].pushed;

      let hitMirB = false;
      if (aAligned) {
        if (!p0Cleared) {
          // 撞到薄荷抱枕停下！
          orientBeam(world.moonlightSegments[1], pMirA, new THREE.Vector3(7.9, 1.05, 5.2), true, 0xa8d4ff);
        } else {
          orientBeam(world.moonlightSegments[1], pMirA, pMirB, true, 0xbfe2ff);
          hitMirB = true;
        }
      } else {
        const endA = pMirA.clone().addScaledVector(dirA, 2.8);
        orientBeam(world.moonlightSegments[1], pMirA, endA, true, 0x8ebde8);
      }

      // 光束 2：仅当光束成功打到镜 B 时才反射！
      const mirB = world.mirrors[1];
      const bAligned = mirB.currentIndex === mirB.correctIndex;
      const p1Cleared = world.pushPillows[1].pushed;
      let hitClasp = false;

      if (hitMirB) {
        if (bAligned) {
          if (!p1Cleared) {
            orientBeam(world.moonlightSegments[2], pMirB, new THREE.Vector3(6.2, 1.05, 3.92), true, 0xbfe2ff);
          } else {
            orientBeam(world.moonlightSegments[2], pMirB, pClasp, true, 0xffe28a);
            hitClasp = true;
          }
        } else {
          const dirB = new THREE.Vector3(Math.cos(mirB.currentYaw), 0, Math.sin(mirB.currentYaw));
          orientBeam(world.moonlightSegments[2], pMirB, pMirB.clone().addScaledVector(dirB, 2.7), true, 0x9ecaff);
        }
      } else {
        world.moonlightSegments[2].visible = false;
      }

      // 金库铜扣被照亮时发出温润金光！
      world.vaultClasp.material.emissiveIntensity = hitClasp ? 1.4 : 0.18;
      world.vaultClasp.rotation.y += dt * (hitClasp ? 2.6 : 0.4);
      return hitClasp;
    };

    // =========================================================================
    // 9. 每帧世界动态更新（灯光、雨滴、闪电、天窗铰链、银河、蒸汽、香气、抱枕弹性）
    // =========================================================================
    world.setLampLit = function (key, lit) {
      const lamp = world.lamps[key];
      if (!lamp) return;
      lamp.lit = lit;
      lamp.targetIntensity = lit ? lamp.maxIntensity : 0;
    };

    world.triggerMeteorShower = function (count) {
      const n = count || 12;
      for (let i = 0; i < n; i++) {
        spawnMeteor(world, i * 0.22);
      }
    };

    world.update = function (dt, elapsed, playerPos) {
      // 1) 四盏暖灯柔和亮起与壁炉温暖摇曳
      let litCount = 0;
      for (const key of Object.keys(world.lamps)) {
        const l = world.lamps[key];
        if (l.lit) litCount++;
        let target = l.targetIntensity;
        if (l.lit && l.flicker) {
          target += Math.sin(elapsed * 8.3) * 0.45 + Math.cos(elapsed * 13.7) * 0.25;
        }
        l.light.intensity += (target - l.light.intensity) * Math.min(1, dt * 4.5);
        const ratio = l.maxIntensity > 0 ? THREE.MathUtils.clamp(l.light.intensity / l.maxIntensity, 0, 1.2) : 0;
        if (l.emissiveMat) l.emissiveMat.emissiveIntensity = 0.06 + ratio * 1.15;
        if (l.glow) l.glow.material.opacity = ratio * 0.72;
      }

      // 随点亮灯盏数量，整体微缩屋子由深蓝雨夜渐变为琥珀星夜奇迹！
      const targetHemi = 0.34 + litCount * 0.14 + world.skylight.openProgress * 0.22;
      world.lights.hemi.intensity += (targetHemi - world.lights.hemi.intensity) * Math.min(1, dt * 2.5);
      const targetSkylightFlood = world.skylight.openProgress * 5.8;
      world.lights.skylightFlood.intensity += (targetSkylightFlood - world.lights.skylightFlood.intensity) * Math.min(1, dt * 3);

      // 2) 天窗 3D 双铰链优雅向外推开（朝夜空 -z 打开，100% 绝不遮挡屋内 7 位家人！）
      world.skylight.openProgress += (world.skylight.targetOpen - world.skylight.openProgress) * Math.min(1, dt * 2.4);
      const openAngle = world.skylight.openProgress * 1.48;
      if (world.skylight.leftPane) world.skylight.leftPane.rotation.y = openAngle;
      if (world.skylight.rightPane) world.skylight.rightPane.rotation.y = -openAngle;

      // 3) 客厅 Q 弹抱枕弹簧物理（靠近撞到就晃！）
      for (const bp of world.bouncyPillows) {
        if (bp.onFloor && playerPos && playerPos.y < 0.5) {
          const dist = Math.hypot(playerPos.x - bp.basePos.x, playerPos.z - bp.basePos.z);
          if (dist < bp.radius + 0.52 && bp.wobble < 0.45) {
            bp.wobble = 1.0;
            if (global.V2Audio) global.V2Audio.playBoing();
          }
        }
        if (bp.wobble > 0.002) {
          bp.wobble *= Math.exp(-dt * 4.2);
          const s = Math.sin(elapsed * 18) * bp.wobble * 0.24;
          bp.mesh.scale.set(
            bp.baseScale.x * (1 + s),
            bp.baseScale.y * (1 - s * 0.9),
            bp.baseScale.z * (1 + s * 0.7)
          );
        } else {
          bp.mesh.scale.copy(bp.baseScale);
        }
      }

      // 4) 铜算盘珠反光微浮
      for (const b of world.beads) {
        if (b.collected) continue;
        b.mesh.rotation.y = elapsed * 1.4 + b.index;
        const pulse = 0.2 + b.litAmount * 0.85 + Math.sin(elapsed * 4 + b.index) * 0.08;
        b.glint.material.opacity = THREE.MathUtils.clamp(pulse, 0.08, 1.0);
        const gs = 0.55 + b.litAmount * 0.75;
        b.glint.scale.set(gs, gs, 1);
      }

      // 5) 本草手账页与飘浮香气粒子
      for (const hp of world.herbPages) {
        if (hp.collected) continue;
        hp.group.position.y = 0.52 + Math.sin(elapsed * 2.4 + hp.index) * 0.1;
        hp.pageMesh.rotation.y = elapsed * 0.9 + hp.index;
        hp.motes.forEach((m, mi) => {
          const t = (elapsed * 0.6 + m.offset) % (Math.PI * 2);
          const prog = t / (Math.PI * 2);
          m.sprite.position.set(
            hp.pos.x + Math.cos(t * 2 + mi) * 0.42,
            0.35 + prog * 1.45,
            hp.pos.z + Math.sin(t * 2 + mi) * 0.42
          );
          m.sprite.material.opacity = Math.sin(prog * Math.PI) * 0.58;
        });
      }

      // 6) 暖陶壶袅袅蒸汽
      for (const sp of world.steamParticles) {
        sp.phase = (sp.phase + dt * (1.2 + sp.boost * 2.2)) % (Math.PI * 2);
        const prog = sp.phase / (Math.PI * 2);
        sp.sprite.position.set(
          -7.6 + Math.sin(elapsed * 2 + sp.phase * 3) * (0.08 + prog * 0.25),
          1.08 + prog * 1.65,
          -1.2 + Math.cos(elapsed * 1.7 + sp.phase * 2) * (0.08 + prog * 0.2)
        );
        const sc = 0.2 + prog * (0.5 + sp.boost * 0.4);
        sp.sprite.scale.set(sc, sc, 1);
        sp.sprite.material.opacity = Math.sin(prog * Math.PI) * (0.28 + sp.boost * 0.4);
        sp.boost *= Math.exp(-dt * 2.5);
      }

      // 7) 星光记忆球旋转微浮
      for (const orb of world.starOrbs) {
        if (!orb.group.visible || orb.collected) continue;
        orb.group.position.y = orb.baseY + Math.sin(elapsed * 2.2 + orb.index * 0.9) * 0.14;
        orb.core.rotation.y = elapsed * 1.8 + orb.index;
        orb.core.rotation.x = elapsed * 1.1;
      }
      if (world.goldTokenMesh && world.goldTokenMesh.visible) {
        world.goldTokenMesh.rotation.y = elapsed * 2.2;
        world.goldTokenMesh.position.y = 0.42 + Math.sin(elapsed * 3.2) * 0.08;
      }

      // 8) 窗外实时 3D 雨滴与柔和远方闪电
      world.rain.opacity += (world.rain.targetOpacity - world.rain.opacity) * Math.min(1, dt * 1.6);
      if (world.rain.mesh) {
        world.rain.mesh.visible = world.rain.opacity > 0.02;
        world.rain.mesh.material.opacity = world.rain.opacity;
        if (world.rain.mesh.visible) {
          const posAttr = world.rain.mesh.geometry.attributes.position;
          const arr = posAttr.array;
          for (let i = 0; i < arr.length; i += 6) {
            const spd = world.rain.velocities[i / 6] * dt;
            arr[i] -= spd * 0.16;
            arr[i + 1] -= spd;
            arr[i + 3] -= spd * 0.16;
            arr[i + 4] -= spd;
            if (arr[i + 1] < -1) {
              const rx = (Math.random() - 0.5) * 32;
              const ry = 13 + Math.random() * 6;
              const rz = Math.random() > 0.45 ? (-8.2 - Math.random() * 6) : ((Math.random() > 0.5 ? 12.2 : -12.2) + (Math.random() - 0.5) * 3);
              arr[i] = rx; arr[i + 1] = ry; arr[i + 2] = rz;
              arr[i + 3] = rx - 0.12; arr[i + 4] = ry - 0.75; arr[i + 5] = rz;
            }
          }
          posAttr.needsUpdate = true;
        }
      }

      // 柔和雨夜闪电（仅下雨时偶尔划过）
      if (world.rain.targetOpacity > 0.2) {
        world.lightning.timer -= dt;
        if (world.lightning.timer <= 0) {
          world.lightning.timer = 11 + Math.random() * 14;
          world.lightning.flash = 1.0;
        }
      }
      if (world.lightning.flash > 0.01) {
        world.lightning.flash *= Math.exp(-dt * 9.5);
        world.lightning.light.intensity = world.lightning.flash * 3.4;
      } else {
        world.lightning.light.intensity = 0;
      }

      // 9) 绕天窗深空轴优雅慢旋 3D 银河星海（严格停留在屋外深空，绝不穿墙！）+ 流星
      if (world.galaxy.group) {
        world.galaxy.group.rotation.z = elapsed * 0.012;
      }
      if (world.galaxy.cloudGroup) {
        world.galaxy.cloudGroup.children.forEach((c, idx) => {
          c.position.x += Math.sin(elapsed * 0.15 + idx) * dt * 0.12;
        });
      }
      // 天窗打开后自动偶尔划过流星
      if (world.skylight.openProgress > 0.7 && Math.random() < dt * 0.35) {
        spawnMeteor(world, 0);
      }
      updateMeteors(world, dt);

      // 10) 室内暖光微尘漂浮
      if (world.dustParticles) {
        const pos = world.dustParticles.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) + dt * 0.12;
          let x = pos.getX(i) + Math.sin(elapsed * 0.6 + i) * dt * 0.06;
          if (y > 6.5) y = 0.2;
          pos.setXYZ(i, x, y, pos.getZ(i));
        }
        pos.needsUpdate = true;
      }
    };

    return world;
  }

  // -------------------- 辅助构造器 --------------------
  function createFloorLamp(parent, x, y, z, colorHex, glowTex) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const wood = new THREE.MeshStandardMaterial({ color: 0x5c3822, roughness: 0.6 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.1, 16), wood);
    base.position.y = 0.05; g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.05, 10), wood);
    pole.position.y = 1.05; pole.castShadow = true; g.add(pole);

    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xf7e6c4, emissive: colorHex, emissiveIntensity: 0.06,
      roughness: 0.85, side: THREE.DoubleSide
    });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 0.62, 20, 1, true), shadeMat);
    shade.position.y = 2.15; shade.castShadow = true; g.add(shade);

    const light = new THREE.PointLight(colorHex, 0, 14, 1.45);
    light.position.y = 2.05;
    g.add(light);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: colorHex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glow.position.y = 2.15; glow.scale.set(2.8, 2.8, 1);
    g.add(glow);

    parent.add(g);
    return { lit: false, targetIntensity: 0, light, emissiveMat: shadeMat, glow, maxIntensity: 7.2 };
  }

  function createBankLamp(parent, x, y, z, colorHex, glowTex) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const brass = new THREE.MeshStandardMaterial({ color: 0xe6b852, roughness: 0.25, metalness: 0.82 });
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.35, 12), brass);
    stand.position.y = 0.68; stand.castShadow = true; g.add(stand);

    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b8, emissive: colorHex, emissiveIntensity: 0.06, roughness: 0.55
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), shadeMat);
    bulb.position.y = 1.56; g.add(bulb);

    // 虎虎系上的洋气金丝带环！
    const ribbon = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.045, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0xffd24c, roughness: 0.35, metalness: 0.45 })
    );
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 1.24;
    g.add(ribbon);

    const light = new THREE.PointLight(colorHex, 0, 13, 1.45);
    light.position.y = 1.6;
    g.add(light);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: colorHex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glow.position.y = 1.6; glow.scale.set(2.5, 2.5, 1);
    g.add(glow);

    parent.add(g);
    return { lit: false, targetIntensity: 0, light, emissiveMat: shadeMat, glow, maxIntensity: 6.6 };
  }

  function createCampingLantern(parent, x, y, z, colorHex, glowTex) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(0.8);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b4d6b, roughness: 0.5, metalness: 0.3 })
    );
    base.position.y = 0.07; g.add(base);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c2, emissive: colorHex, emissiveIntensity: 0.12, roughness: 0.3
    });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.38, 16), coreMat);
    glass.position.y = 0.32; g.add(glass);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b4d6b, roughness: 0.5 })
    );
    cap.position.y = 0.56; g.add(cap);

    const light = new THREE.PointLight(colorHex, 0, 12, 1.5);
    light.position.y = 0.65;
    g.add(light);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: colorHex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glow.position.y = 0.36; glow.scale.set(1.5, 1.5, 1);
    g.add(glow);

    parent.add(g);
    return { lit: false, targetIntensity: 0, light, emissiveMat: coreMat, glow, maxIntensity: 3.6 };
  }

  function createSkylightSash(w, h, woodMat, glassMat) {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.14, h - 0.14), glassMat);
    g.add(glass);
    const t = 0.1;
    const tb = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.12), woodMat); tb.position.y = h / 2; g.add(tb);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.12), woodMat); bb.position.y = -h / 2; g.add(bb);
    const lb = new THREE.Mesh(new THREE.BoxGeometry(t, h, 0.12), woodMat); lb.position.x = -w / 2; g.add(lb);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(t, h, 0.12), woodMat); rb.position.x = w / 2; g.add(rb);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.09), woodMat); g.add(mid);
    return g;
  }

  function createVolumetricBeam(colorHex) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      })
    );
    core.rotation.x = Math.PI / 2;
    g.add(core);
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 1, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex, transparent: true, opacity: 0.26,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      })
    );
    outer.rotation.x = Math.PI / 2;
    g.add(outer);
    g.userData = { core, outer };
    return g;
  }

  function orientBeam(beamGroup, from, to, visible, colorHex) {
    beamGroup.visible = visible;
    if (!visible) return;
    const dist = from.distanceTo(to);
    if (dist < 0.05) { beamGroup.visible = false; return; }
    beamGroup.position.copy(from).lerp(to, 0.5);
    beamGroup.lookAt(to);
    beamGroup.scale.set(1, 1, dist);
    if (colorHex) beamGroup.userData.outer.material.color.setHex(colorHex);
  }

  function buildGalaxyAndCloudSea(scene, world, glowTex) {
    const galGroup = new THREE.Group();
    galGroup.position.set(0.1, 7.6, -28);
    scene.add(galGroup);
    world.galaxy.group = galGroup;

    const totalStars = 2800;
    const positions = new Float32Array(totalStars * 3);
    const colors = new Float32Array(totalStars * 3);
    const palette = [
      new THREE.Color(0xfff6dc),
      new THREE.Color(0xaed2ff),
      new THREE.Color(0xffd78a),
      new THREE.Color(0xcfbaff),
      new THREE.Color(0xffffff)
    ];

    for (let i = 0; i < totalStars; i++) {
      let x, y, z;
      if (i < 1500) {
        // 璀璨细密银河斜带：正中穿过阁楼天窗视野，严格停留在 z < -28 深空绝不穿墙！
        const u = (Math.random() - 0.5) * 44;
        const spread = (Math.random() - 0.5) * 4.8;
        x = u;
        y = 0.2 + u * 0.26 + spread;
        z = -2 - Math.random() * 14;
      } else {
        // 天穹背景繁星：均匀散布在宽广夜空远景 (-z <= -10)
        x = (Math.random() - 0.5) * 76;
        y = -8 + Math.random() * 44;
        z = -10 - Math.random() * 24;
      }
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const c = palette[i % palette.length];
      const bright = 0.62 + Math.random() * 0.38;
      colors[i * 3] = c.r * bright;
      colors[i * 3 + 1] = c.g * bright;
      colors[i * 3 + 2] = c.b * bright;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.58,
      map: V2Textures.makeStarSpriteTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const stars = new THREE.Points(starGeo, starMat);
    galGroup.add(stars);
    world.galaxy.starMat = starMat;

    // 柔美深邃星云云海层（丝绒蓝紫星河，清晰衬托每一颗闪烁繁星！）
    const cloudGroup = new THREE.Group();
    cloudGroup.position.set(0, 7.2, -26);
    const cloudColors = [0x223b7a, 0x3b3578, 0x2d4e8c, 0x4c3f84];
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex,
        color: cloudColors[i % cloudColors.length],
        transparent: true,
        opacity: 0.19,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      sp.position.set((i - 6.5) * 2.8 + (Math.random() - 0.5) * 2.5, (Math.random() - 0.5) * 3.8, (Math.random() - 0.5) * 4.5);
      const sc = 8 + Math.random() * 5.5;
      sp.scale.set(sc * 1.8, sc * 0.72, 1);
      cloudGroup.add(sp);
    }
    scene.add(cloudGroup);
    world.galaxy.cloudGroup = cloudGroup;
  }

  function spawnMeteor(world, delay) {
    const start = new THREE.Vector3(
      -12 + Math.random() * 28,
      11 + Math.random() * 10,
      -16 - Math.random() * 12
    );
    const vel = new THREE.Vector3(-12 - Math.random() * 8, -5 - Math.random() * 4, 2);
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      vel.clone().normalize().multiplyScalar(-3.2)
    ]);
    const mat = new THREE.LineBasicMaterial({
      color: 0xfff2c2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending
    });
    const line = new THREE.Line(geo, mat);
    line.position.copy(start);
    world.group.add(line);
    world.galaxy.meteors.push({ line, vel, life: 0, maxLife: 1.35, delay: delay || 0 });
  }

  function updateMeteors(world, dt) {
    const list = world.galaxy.meteors;
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if (m.delay > 0) { m.delay -= dt; continue; }
      m.life += dt;
      if (m.life >= m.maxLife) {
        world.group.remove(m.line);
        m.line.geometry.dispose();
        m.line.material.dispose();
        list.splice(i, 1);
        continue;
      }
      m.line.position.addScaledVector(m.vel, dt);
      const p = m.life / m.maxLife;
      m.line.material.opacity = Math.sin(p * Math.PI) * 0.95;
    }
  }

  function buildRainAndDust(scene, world, glowTex) {
    const dropCount = 460;
    const pos = new Float32Array(dropCount * 6);
    const vels = new Float32Array(dropCount);
    for (let i = 0; i < dropCount; i++) {
      const rx = (Math.random() - 0.5) * 32;
      const ry = Math.random() * 16;
      const rz = Math.random() > 0.45 ? (-8.2 - Math.random() * 6) : ((Math.random() > 0.5 ? 12.2 : -12.2) + (Math.random() - 0.5) * 3);
      pos[i * 6] = rx; pos[i * 6 + 1] = ry; pos[i * 6 + 2] = rz;
      pos[i * 6 + 3] = rx - 0.12; pos[i * 6 + 4] = ry - 0.75; pos[i * 6 + 5] = rz;
      vels[i] = 14 + Math.random() * 7;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0x9ec2f2, transparent: true, opacity: 0.72
    });
    const rainMesh = new THREE.LineSegments(rainGeo, rainMat);
    scene.add(rainMesh);
    world.rain.mesh = rainMesh;
    world.rain.velocities = vels;

    // 室内温暖浮尘粒子
    const dustCount = 120;
    const dPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 20;
      dPos[i * 3 + 1] = 0.3 + Math.random() * 6.0;
      dPos[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({
      size: 0.16, map: glowTex, color: 0xffdfa0, transparent: true, opacity: 0.35,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    scene.add(dust);
    world.dustParticles = dust;
  }

  global.V2WorldBuilder = { buildWorld };
})(window);
