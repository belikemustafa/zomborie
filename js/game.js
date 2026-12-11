// Main 60 FPS WebGL Game Engine, Combat Resolver & Wave Director for ZOMBORIE

import * as THREE from '../vendor/three.module.min.js';
import { GAME_CONSTANTS, LEVELS, MAPS, WEAPONS } from './config.js';
import { createSharedGeometries } from './models.js';
import { WorldEnvironment } from './maps.js';
import {
  ParticlePool,
  BulletPool,
  SquadManager,
  GateManager,
  BarrelManager,
  ZombieManager,
  BossManager,
} from './entities.js';

const _projVec = new THREE.Vector3();

export class ZomborieGame {
  constructor({ canvas, popupLayer, save, sound, onHudUpdate, onEvent }) {
    this.canvas = canvas;
    this.popupLayer = popupLayer;
    this.save = save;
    this.sound = sound;
    this.onHudUpdate = onHudUpdate;
    this.onEvent = onEvent;

    this.state = 'MENU'; // 'MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'DEFEAT' | 'ENDLESS_OVER'
    this.mode = 'campaign'; // 'campaign' | 'endless'
    this.currentLevel = LEVELS[0];

    // Run stats
    this.runTime = 0;
    this.kills = 0;
    this.runCoins = 0;
    this.score = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.encounterTimer = 0;
    this.encounterIndex = 0;
    this.bossSpawned = false;
    this.scrollSpeed = GAME_CONSTANTS.BASE_SCROLL_SPEED;
    this.endlessDynamicMaps = true;
    this.endlessMapIndex = 0;

    // Juice / camera FX
    this.shakeTime = 0;
    this.shakeStrength = 0;
    this.baseCamPos = new THREE.Vector3(0, 14.8, 12.6);
    this.baseCamLook = new THREE.Vector3(0, 1.0, -14.5);

    // Input state
    this.dragging = false;
    this.lastPointerX = 0;
    this.hasMovedOnce = false;
    this.keys = { left: false, right: false };

    // FPS adaptive monitor
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.currentFps = 60;
    this.lowFpsStreak = 0;

    // Pooled floating 3D->2D text popups (zero DOM churn during 60fps gameplay)
    this.popups = [];
    this._initPopupPool();

    // Initialize Three.js WebGL2 renderer
    this._initThree();
    this._bindInputs();

    // Start menu demo scene
    this.previewMap(LEVELS[(this.save.data.selectedLevel || 1) - 1]?.mapIndex || 0);
    this.squad.reset(16, GAME_CONSTANTS.CAMPAIGN_TROOP_CAP, 1, 1);

    // Kick off RAF loop
    this.lastTime = performance.now();
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 9 / 16, 0.5, 240);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamLook);

    this.sharedGeos = createSharedGeometries();
    this.world = new WorldEnvironment(this.scene);
    this.particles = new ParticlePool(this.scene, this.sharedGeos);
    this.bullets = new BulletPool(this.scene, this.sharedGeos);
    this.squad = new SquadManager(this.scene, this.sharedGeos);
    this.gates = new GateManager(this.scene);
    this.barrels = new BarrelManager(this.scene, this.sharedGeos);
    this.zombies = new ZombieManager(this.scene, this.sharedGeos);
    this.boss = new BossManager(this.scene);

    this.applyQuality(this.save.data.settings.quality || 'high');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  applyQuality(quality) {
    const high = quality === 'high';
    const dpr = Math.min(window.devicePixelRatio || 1, high ? 2.0 : 1.35);
    this.renderer.setPixelRatio(dpr);
    this.world.setShadowQuality(high);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth || window.innerWidth;
    const h = parent.clientHeight || window.innerHeight;
    this.viewW = w;
    this.viewH = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    // Keep road framing crisp across ultra-tall phones and wider tablets
    this.camera.fov = this.camera.aspect < 0.52 ? 49 : this.camera.aspect > 0.72 ? 41 : 45;
    this.camera.updateProjectionMatrix();
  }

  _initPopupPool() {
    for (let i = 0; i < 18; i++) {
      const el = document.createElement('div');
      el.className = 'float-popup';
      el.style.display = 'none';
      this.popupLayer.appendChild(el);
      this.popups.push({
        el,
        active: false,
        x: 0,
        y: 0,
        z: 0,
        life: 0,
        maxLife: 0.9,
      });
    }
  }

  spawnPopup(text, worldX, worldY, worldZ, variant = 'good') {
    let slot = this.popups.find((p) => !p.active);
    if (!slot) slot = this.popups[0];
    slot.active = true;
    slot.x = worldX;
    slot.y = worldY;
    slot.z = worldZ;
    slot.maxLife = variant === 'gold' ? 1.15 : 0.85;
    slot.life = slot.maxLife;
    slot.el.textContent = text;
    slot.el.className = `float-popup pop-${variant}`;
    slot.el.style.display = 'block';
  }

  _updatePopups(dt) {
    for (const p of this.popups) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.el.style.display = 'none';
        continue;
      }
      p.y += dt * 2.6;
      _projVec.set(p.x, p.y, p.z);
      _projVec.project(this.camera);
      const sx = (_projVec.x * 0.5 + 0.5) * this.viewW;
      const sy = (-_projVec.y * 0.5 + 0.5) * this.viewH;
      const ratio = p.life / p.maxLife;
      const scale = ratio > 0.8 ? 0.85 + (1 - ratio) * 1.4 : 0.9 + ratio * 0.15;
      p.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
      p.el.style.opacity = Math.min(1, ratio * 2.2).toFixed(2);
    }
  }

  _clearPopups() {
    for (const p of this.popups) {
      p.active = false;
      p.el.style.display = 'none';
    }
  }

  _bindInputs() {
    const stage = this.canvas;
    const onDown = (clientX) => {
      if (this.state !== 'PLAYING') return;
      this.sound.unlock();
      this.dragging = true;
      this.lastPointerX = clientX;
      if (!this.hasMovedOnce) {
        this.hasMovedOnce = true;
        this.onEvent('FIRST_MOVE');
      }
    };
    const onMove = (clientX) => {
      if (!this.dragging || this.state !== 'PLAYING') return;
      const dx = clientX - this.lastPointerX;
      this.lastPointerX = clientX;
      // 1:1 snappy mobile lateral drag across the bridge width
      const sensitivity = (GAME_CONSTANTS.ROAD_WIDTH * 1.18) / Math.max(260, this.viewW);
      this.squad.setTargetX(this.squad.targetX + dx * sensitivity);
    };
    const onUp = () => {
      this.dragging = false;
    };

    stage.addEventListener('pointerdown', (e) => {
      stage.setPointerCapture?.(e.pointerId);
      onDown(e.clientX);
    });
    stage.addEventListener('pointermove', (e) => onMove(e.clientX));
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        this.keys.left = true;
        if (!this.hasMovedOnce && this.state === 'PLAYING') {
          this.hasMovedOnce = true;
          this.onEvent('FIRST_MOVE');
        }
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        this.keys.right = true;
        if (!this.hasMovedOnce && this.state === 'PLAYING') {
          this.hasMovedOnce = true;
          this.onEvent('FIRST_MOVE');
        }
      }
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (this.state === 'PLAYING') this.pause();
        else if (this.state === 'PAUSED') this.resume();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = false;
    });
  }

  previewMap(mapIndex) {
    this.world.setMap(mapIndex);
  }

  _clearWorldEntities() {
    this.bullets.clear();
    this.particles.clear();
    this.gates.clear();
    this.barrels.clear();
    this.zombies.clear();
    this.boss.clear();
    this._clearPopups();
  }

  startCampaign(levelId) {
    const lvl = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    this.mode = 'campaign';
    this.currentLevel = lvl;
    this.state = 'PLAYING';
    this.runTime = 0;
    this.kills = 0;
    this.runCoins = 0;
    this.score = 0;
    this.wave = 1;
    this.bossSpawned = false;
    this.encounterIndex = 0;
    this.encounterTimer = 0.65;
    this.scrollSpeed = lvl.scrollSpeed;
    this.hasMovedOnce = false;
    this.dragging = false;

    this._clearWorldEntities();
    this.world.setMap(lvl.mapIndex);
    this.squad.reset(
      this.save.getStartingTroops(),
      GAME_CONSTANTS.CAMPAIGN_TROOP_CAP,
      this.save.getDamageMultiplier(),
      this.save.getFireRateMultiplier()
    );
    this.sound.unlock();
    this.onEvent('RUN_STARTED', { mode: 'campaign', level: lvl, map: MAPS[lvl.mapIndex] });
    this._emitHud(true);
  }

  startEndless(mapSelection = -1) {
    this.mode = 'endless';
    this.currentLevel = null;
    this.state = 'PLAYING';
    this.runTime = 0;
    this.kills = 0;
    this.runCoins = 0;
    this.score = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.bossSpawned = false;
    this.encounterIndex = 0;
    this.encounterTimer = 0.65;
    this.scrollSpeed = 15.8;
    this.hasMovedOnce = false;
    this.dragging = false;

    this.endlessDynamicMaps = mapSelection < 0;
    this.endlessMapIndex = mapSelection < 0 ? 0 : mapSelection;

    this._clearWorldEntities();
    this.world.setMap(this.endlessMapIndex);
    // Strict Endless Mode Troop Cap (60) so troops never over-exceed!
    this.squad.reset(
      this.save.getStartingTroops(),
      GAME_CONSTANTS.ENDLESS_TROOP_CAP,
      this.save.getDamageMultiplier(),
      this.save.getFireRateMultiplier()
    );
    this.sound.unlock();
    this.onEvent('RUN_STARTED', {
      mode: 'endless',
      map: MAPS[this.endlessMapIndex],
      dynamicMaps: this.endlessDynamicMaps,
    });
    this._emitHud(true);
  }

  returnToMenu() {
    this.state = 'MENU';
    this._clearWorldEntities();
    const lvl = LEVELS[(this.save.data.selectedLevel || 1) - 1] || LEVELS[0];
    this.world.setMap(lvl.mapIndex);
    this.squad.reset(16, GAME_CONSTANTS.CAMPAIGN_TROOP_CAP, 1, 1);
  }

  pause() {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.dragging = false;
    this.onEvent('PAUSED');
  }

  resume() {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    this.lastTime = performance.now();
    this.onEvent('RESUMED');
  }

  addShake(strength = 0.35, duration = 0.22) {
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  _vibrate(ms) {
    if (this.save.data.settings.haptics && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  }

  // ============================================================================
  // WAVE DIRECTOR (Curated Campaign + Cap-Aware Endless Mode)
  // ============================================================================
  _updateDirector(dt) {
    if (this.mode === 'campaign') {
      if (!this.bossSpawned) {
        this.runTime += dt;
        this.encounterTimer -= dt;
        if (this.encounterTimer <= 0 && this.runTime < this.currentLevel.duration - 3.5) {
          this._spawnEncounter(false);
          this.encounterIndex++;
          this.encounterTimer = Math.max(2.75, 3.85 - this.currentLevel.id * 0.05);
        }

        if (this.runTime >= this.currentLevel.duration) {
          this.bossSpawned = true;
          this.boss.spawn(this.currentLevel.boss);
          this.sound.playBossWarning();
          this.addShake(0.45, 0.35);
          this.onEvent('BOSS_WARNING', { name: this.currentLevel.boss.name });
        }
      }
    } else {
      // ENDLESS MODE
      this.runTime += dt;
      this.score += dt * (15 + this.wave * 6);

      if (!this.boss.active) {
        this.waveTimer += dt;
        this.encounterTimer -= dt;

        // Every 24s advance wave; every 3rd wave summon an Endless Boss!
        if (this.waveTimer >= 22) {
          this.waveTimer = 0;
          this.wave++;
          this.scrollSpeed = Math.min(21.5, 15.8 + this.wave * 0.32);

          if (this.wave % 3 === 0) {
            const bossPalette = [0x991b1b, 0x0891b2, 0xd97706, 0x1d4ed8, 0x7c3aed];
            const bossNames = ['APEX JUGGERNAUT', 'CYBER TITAN', 'DREAD COLOSSUS', 'CRYO OVERLORD', 'OMEGA REAPER'];
            const idx = Math.floor(this.wave / 3 - 1) % bossNames.length;
            const bossHp = Math.round(620 * Math.pow(1.42, this.wave / 2.2));
            this.boss.spawn({
              name: `${bossNames[idx]} MK-${Math.floor(this.wave / 3)}`,
              hp: bossHp,
              color: bossPalette[idx],
              scale: Math.min(1.75, 1.2 + this.wave * 0.03),
              slams: true,
            });
            this.sound.playBossWarning();
            this.addShake(0.45, 0.35);
            this.onEvent('BOSS_WARNING', { name: this.boss.name });
          } else {
            this.onEvent('WAVE_BANNER', { wave: this.wave });
          }
        }

        if (this.encounterTimer <= 0 && !this.boss.active) {
          this._spawnEncounter(true);
          this.encounterIndex++;
          this.encounterTimer = Math.max(2.35, 3.65 - this.wave * 0.07);
        }
      }
    }
  }

  _spawnEncounter(isEndless) {
    const z = GAME_CONSTANTS.SPAWN_Z;
    const hpScale = isEndless
      ? 1.0 + (this.wave - 1) * 0.48 + this.runTime * 0.012
      : this.currentLevel.zombieHpScale;
    const barrelScale = isEndless
      ? 1.0 + (this.wave - 1) * 0.55 + this.runTime * 0.014
      : this.currentLevel.barrelHpScale;
    const hordeScale = isEndless
      ? Math.min(2.6, 1.0 + (this.wave - 1) * 0.14)
      : this.currentLevel.hordeSize;

    const squadPowerEstimate = Math.max(8, this.squad.count * this.squad.getTotalPowerMult() * (1 + this.squad.weaponId * 0.55));
    const nearCap = this.squad.count >= this.squad.cap * 0.8;
    const pattern = this.encounterIndex === 0 ? 0 : (this.encounterIndex + Math.floor(Math.random() * 2)) % 6;

    // Pattern 0: Classic Opening / Dual Gate Choice + Zombie Pack behind
    if (pattern === 0) {
      const pairId = this.gates.nextPairId();
      const leftGood = Math.random() > 0.5;
      const stepHp = Math.max(3, squadPowerEstimate * 0.14);

      if (nearCap && isEndless) {
        // Cap-aware Endless gates: Power & Fire Rate boosts instead of wasted troop bloat!
        this.gates.spawnGate({ x: -2.65, z, type: 'power', value: 18, hpPerStep: stepHp, pairId });
        this.gates.spawnGate({ x: 2.65, z, type: 'rate', value: 15, hpPerStep: stepHp, pairId });
      } else {
        const goodVal = 6 + Math.floor(Math.random() * 7);
        const badVal = -(10 + Math.floor(Math.random() * 14));
        this.gates.spawnGate({
          x: -2.65, z, type: 'add',
          value: leftGood ? goodVal : badVal,
          hpPerStep: stepHp, pairId,
        });
        this.gates.spawnGate({
          x: 2.65, z, type: 'add',
          value: leftGood ? badVal : goodVal,
          hpPerStep: stepHp, pairId,
        });
      }

      // Small zombie vanguard ahead of or behind gates
      this.zombies.spawnPack(0, z - 12, Math.round(7 * hordeScale), hpScale);
      return;
    }

    // Pattern 1: Iconic Last War Trio Row (Red Gate + Troop Barrel + Weapon Barrel + Horde behind!)
    if (pattern === 1) {
      const redVal = -(18 + Math.floor(Math.random() * 22));
      const stepHp = Math.max(3, squadPowerEstimate * 0.12);
      const flip = Math.random() > 0.5 ? 1 : -1;

      this.gates.spawnGate({
        x: -3.25 * flip, z, width: 3.45,
        type: 'add', value: redVal, hpPerStep: stepHp, pairId: 0,
      });

      const troopBarrelHp = Math.max(10, Math.round((14 + Math.random() * 12) * barrelScale));
      this.barrels.spawnBarrel({
        x: 0.15 * flip, z, hp: troopBarrelHp,
        rewardType: 'troops', rewardValue: 4 + Math.floor(Math.random() * 5),
      });

      const targetWeapon = Math.min(WEAPONS.length - 1, this.squad.weaponId + 1);
      const weaponBarrelHp = Math.max(24, Math.round((34 + targetWeapon * 16) * barrelScale));
      this.barrels.spawnBarrel({
        x: 3.35 * flip, z, hp: weaponBarrelHp,
        rewardType: 'weapon', rewardValue: targetWeapon,
      });

      this.zombies.spawnPack(0, z - 10, Math.round(10 * hordeScale), hpScale);
      return;
    }

    // Pattern 2: Explosive Barrel Ambush in front of big Zombie Wave!
    if (pattern === 2) {
      const boomX = (Math.random() - 0.5) * 4.2;
      this.barrels.spawnBarrel({
        x: boomX, z: z + 4, hp: Math.max(6, Math.round(8 * barrelScale)),
        rewardType: 'explosive', rewardValue: 1,
      });
      this.zombies.spawnPack(boomX * 0.6, z - 4, Math.round(15 * hordeScale), hpScale, {
        walker: 0.6, runner: 0.25, brute: 0.08, exploder: 0.07,
      });
      // Bonus side troop barrel
      const sideX = boomX > 0 ? -3.3 : 3.3;
      this.barrels.spawnBarrel({
        x: sideX, z: z - 2, hp: Math.max(12, Math.round(18 * barrelScale)),
        rewardType: 'troops', rewardValue: 5,
      });
      return;
    }

    // Pattern 3: Multiplier / Power Upgrade Gate vs Weapon Barrel
    if (pattern === 3) {
      const pairId = this.gates.nextPairId();
      const left = Math.random() > 0.5 ? -1 : 1;
      const stepHp = Math.max(4, squadPowerEstimate * 0.22);

      if (nearCap && isEndless) {
        this.gates.spawnGate({ x: -2.65 * left, z, type: 'power', value: 25, hpPerStep: stepHp, pairId });
      } else {
        this.gates.spawnGate({ x: -2.65 * left, z, type: 'mul', value: 2, hpPerStep: stepHp * 1.4, pairId });
      }
      this.gates.spawnGate({ x: 2.65 * left, z, type: 'rate', value: 20, hpPerStep: stepHp, pairId });

      this.zombies.spawnPack(0, z - 11, Math.round(11 * hordeScale), hpScale);
      return;
    }

    // Pattern 4: Heavy Hero Mech Barrel + Brute Guard
    if (pattern === 4) {
      const hx = (Math.random() > 0.5 ? 2.6 : -2.6);
      const heroHp = Math.max(32, Math.round(46 * barrelScale));
      this.barrels.spawnBarrel({
        x: hx, z, hp: heroHp,
        rewardType: 'hero', rewardValue: 1, speedMult: 0.85,
      });
      this.barrels.spawnBarrel({
        x: -hx, z, hp: Math.max(14, Math.round(18 * barrelScale)),
        rewardType: 'troops', rewardValue: 6,
      });
      this.zombies.spawnPack(0, z - 8, Math.round(12 * hordeScale), hpScale, {
        walker: 0.52, runner: 0.22, brute: 0.18, exploder: 0.08,
      });
      return;
    }

    // Pattern 5: Double Lane Horde + Recovery Gate
    this.zombies.spawnPack(-2.4, z + 2, Math.round(9 * hordeScale), hpScale);
    this.zombies.spawnPack(2.4, z - 5, Math.round(9 * hordeScale), hpScale);
    const pairId = this.gates.nextPairId();
    const stepHp = Math.max(3, squadPowerEstimate * 0.14);
    this.gates.spawnGate({
      x: -2.65, z: z - 13,
      type: nearCap ? 'power' : 'add',
      value: nearCap ? 20 : 8,
      hpPerStep: stepHp, pairId,
    });
    this.gates.spawnGate({
      x: 2.65, z: z - 13,
      type: 'add',
      value: -(14 + Math.floor(Math.random() * 14)),
      hpPerStep: stepHp, pairId,
    });
  }

  // ============================================================================
  // COLLISIONS & COMBAT RESOLUTION
  // ============================================================================
  _resolveCombat() {
    const bPool = this.bullets;
    const zMgr = this.zombies;
    const coinMult = this.save.getCoinMultiplier();

    // 1. Bullets vs Gates, Barrels, Zombies, Boss
    for (let i = 0; i < bPool.max; i++) {
      if (!bPool.active[i]) continue;
      const bx = bPool.px[i];
      const bz = bPool.pz[i];
      const dmg = bPool.damage[i];
      const aoe = bPool.aoe[i];
      let hit = false;

      // 1a. Bullets vs Barrels
      for (let k = 0; k < this.barrels.barrels.length; k++) {
        const bar = this.barrels.barrels[k];
        if (bar.destroyed) continue;
        if (Math.abs(bz - bar.z) < 1.25 && Math.abs(bx - bar.x) < bar.radius + 0.28) {
          hit = true;
          this.particles.burst(bx, 1.0, bz, 0xfbbf24, 2, 4, 0.55, 14);
          const broken = this.barrels.hitBarrel(bar, dmg);
          if (broken) {
            this._onBarrelBroken(bar);
          } else {
            this.sound.playBarrelHit();
          }
          break;
        }
      }
      if (hit) { bPool.kill(i); continue; }

      // 1b. Bullets vs Shootable Gates
      for (let gIdx = 0; gIdx < this.gates.gates.length; gIdx++) {
        const gate = this.gates.gates[gIdx];
        if (gate.consumed) continue;
        if (Math.abs(bz - gate.z) < 0.95 && Math.abs(bx - gate.x) < gate.width * 0.5) {
          hit = true;
          this.gates.hitGate(gate, dmg, this.sound, this.particles);
          this.particles.burst(bx, 1.3, bz, gate.isGood ? 0x38bdf8 : 0xf87171, 2, 4.5, 0.5, 8);
          break;
        }
      }
      if (hit) { bPool.kill(i); continue; }

      // 1c. Bullets vs Zombies
      for (let zIdx = 0; zIdx < zMgr.max; zIdx++) {
        if (!zMgr.active[zIdx]) continue;
        const rad = 0.72 * zMgr.scale[zIdx];
        if (Math.abs(bz - zMgr.pz[zIdx]) < rad + 0.45 && Math.abs(bx - zMgr.px[zIdx]) < rad + 0.25) {
          hit = true;
          const res = zMgr.damage(zIdx, dmg);
          if (res) {
            this._onZombieKilled(res, coinMult);
          } else {
            this.particles.burst(bx, 1.0, bz, 0x84cc16, 2, 4, 0.5, 12);
          }
          if (aoe > 0) {
            this._triggerAoE(bx, bz, aoe, dmg * 0.7, coinMult);
          }
          break;
        }
      }
      if (hit) { bPool.kill(i); continue; }

      // 1d. Bullets vs Boss
      if (this.boss.active && Math.abs(bz - this.boss.z) < 2.2 && Math.abs(bx - this.boss.x) < 2.5) {
        hit = true;
        this.particles.burst(bx, 1.8, bz, 0xfb7185, 3, 6, 0.65, 14);
        const killed = this.boss.damage(dmg);
        if (killed) {
          this._onBossDefeated();
        }
        bPool.kill(i);
      }
    }

    // 2. Squad vs Gates (passing through a gate)
    for (const gate of this.gates.gates) {
      if (gate.consumed) continue;
      if (Math.abs(gate.z - GAME_CONSTANTS.PLAYER_Z) < 1.1) {
        if (Math.abs(this.squad.x - gate.x) < gate.width * 0.52) {
          gate.consumed = true;
          this.gates.consumePair(gate.pairId);
          this._applyGateEffect(gate);
        }
      }
    }

    // 3. Squad vs Unbroken Barrels
    const squadRad = this.squad.getCrowdRadius();
    for (const bar of this.barrels.barrels) {
      if (bar.destroyed) continue;
      const dx = Math.abs(this.squad.x - bar.x);
      const dz = Math.abs(GAME_CONSTANTS.PLAYER_Z - bar.z);
      if (dz < 1.15 && dx < squadRad * 0.72 + bar.radius) {
        bar.destroyed = true;
        if (bar.isExplosive) {
          this._triggerExplosion(bar.x, bar.z, 6.2, 65);
          this.squad.addTroops(-Math.min(4, Math.ceil(this.squad.count * 0.12)));
        } else {
          const loss = Math.min(5, Math.max(1, Math.ceil(bar.hp / 16)));
          this.squad.addTroops(-loss);
          this.spawnPopup(`-${loss}`, bar.x, 2.0, 0, 'bad');
          this.particles.burst(bar.x, 1.0, bar.z, 0xd97706, 14, 7, 1.0, 18);
          this.sound.playGatePass(false);
          this.addShake(0.32, 0.2);
          this._vibrate(30);
        }
      }
    }

    // 4. Squad vs Zombies
    for (let zIdx = 0; zIdx < zMgr.max; zIdx++) {
      if (!zMgr.active[zIdx]) continue;
      const dz = Math.abs(zMgr.pz[zIdx] - GAME_CONSTANTS.PLAYER_Z);
      const dx = Math.abs(zMgr.px[zIdx] - this.squad.x);
      if (dz < squadRad * 0.65 + 0.65 && dx < squadRad * 0.85 + 0.5) {
        const loss = zMgr.dmg[zIdx];
        const zx = zMgr.px[zIdx];
        const zz = zMgr.pz[zIdx];
        zMgr.kill(zIdx);
        this.squad.addTroops(-loss);
        this.particles.burst(zx, 1.0, zz, 0xef4444, 8, 6, 0.85, 16);
        this.addShake(0.22, 0.14);
        this._vibrate(18);
      }
    }

    // 5. Check Squad Wipeout
    if (this.squad.count <= 0 && this.state === 'PLAYING') {
      this._onDefeat();
    }
  }

  _applyGateEffect(gate) {
    let good = true;
    if (gate.type === 'add') {
      const res = this.squad.addTroops(gate.value);
      good = gate.value >= 0;
      if (res.overflow > 0) {
        const pct = Math.round(res.powerGained * 100);
        this.spawnPopup(`MAX ${this.squad.cap}! +${pct}% PWR`, gate.x, 2.5, 0, 'gold');
      } else {
        this.spawnPopup(gate.value >= 0 ? `+${gate.value}` : `${gate.value}`, gate.x, 2.4, 0, good ? 'good' : 'bad');
      }
    } else if (gate.type === 'mul') {
      if (gate.value >= 2) {
        const res = this.squad.multiplyTroops(gate.value);
        if (res.overflow > 0) {
          const pct = Math.round(res.powerGained * 100);
          this.spawnPopup(`MAX ${this.squad.cap}! +${pct}% PWR`, gate.x, 2.5, 0, 'gold');
        } else {
          this.spawnPopup(`×${gate.value} SQUAD!`, gate.x, 2.4, 0, 'good');
        }
      } else {
        good = false;
        const loss = Math.max(1, Math.floor(this.squad.count / 2));
        this.squad.addTroops(-loss);
        this.spawnPopup(`÷2 (-${loss})`, gate.x, 2.4, 0, 'bad');
      }
    } else if (gate.type === 'rate') {
      this.squad.boostFireRate(gate.value / 100);
      this.spawnPopup(`⚡ +${gate.value}% FIRE RATE`, gate.x, 2.5, 0, 'gold');
    } else if (gate.type === 'power') {
      this.squad.boostPower(gate.value / 100);
      this.spawnPopup(`🔥 +${gate.value}% POWER`, gate.x, 2.5, 0, 'gold');
    }

    this.sound.playGatePass(good);
    this.particles.burst(gate.x, 1.5, 0, gate.isSpecial ? 0xfacc15 : good ? 0x38bdf8 : 0xef4444, 18, 8, 1.1, 14);
    this.addShake(good ? 0.14 : 0.34, 0.16);
    if (!good) this._vibrate(35);
  }

  _onBarrelBroken(bar) {
    this.particles.burst(bar.x, 1.0, bar.z, bar.isExplosive ? 0xf97316 : 0xd97706, 16, 8, 1.05, 18);
    this.score += 65;

    if (bar.rewardType === 'explosive') {
      this._triggerExplosion(bar.x, bar.z, 7.5, 95 * (1 + this.wave * 0.25));
      this.spawnPopup('BOOM!', bar.x, 2.3, bar.z, 'gold');
      return;
    }

    if (bar.rewardType === 'troops') {
      const res = this.squad.addTroops(bar.rewardValue);
      this.sound.playBarrelBreak(false);
      if (res.overflow > 0) {
        const pct = Math.round(res.powerGained * 100);
        this.spawnPopup(`MAX! +${pct}% PWR`, bar.x, 2.2, bar.z, 'gold');
      } else {
        this.spawnPopup(`+${bar.rewardValue} TROOPS`, bar.x, 2.2, bar.z, 'good');
      }
      return;
    }

    if (bar.rewardType === 'weapon') {
      const res = this.squad.upgradeWeapon(bar.rewardValue);
      this.sound.playBarrelBreak(true);
      this.particles.burst(bar.x, 1.5, bar.z, 0xfacc15, 22, 9, 1.2, 12);
      if (res.upgraded) {
        this.spawnPopup(`★ ${res.weapon.name}!`, bar.x, 2.5, bar.z, 'gold');
      } else {
        this.spawnPopup(`OVERCHARGE +22% PWR`, bar.x, 2.5, bar.z, 'gold');
      }
      this.addShake(0.24, 0.18);
      return;
    }

    if (bar.rewardType === 'hero') {
      this.squad.activateHero(22);
      this.sound.playBarrelBreak(true);
      this.particles.burst(bar.x, 1.6, bar.z, 0xf59e0b, 26, 10, 1.3, 12);
      this.spawnPopup('⚡ MECH HERO DEPLOYED!', bar.x, 2.6, bar.z, 'gold');
      this.addShake(0.28, 0.22);
    }
  }

  _onZombieKilled(res, coinMult) {
    this.kills++;
    const earned = Math.max(1, Math.round(res.coins * coinMult));
    this.runCoins += earned;
    this.score += res.isBrute ? 90 : 25;
    this.particles.burst(res.x, 0.9, res.z, res.skin, res.isBrute ? 14 : 7, 6.5, res.isBrute ? 1.15 : 0.8, 16);
    this.sound.playZombieKill();

    if (res.isExploder) {
      this._triggerExplosion(res.x, res.z, 4.8, 45 * (1 + this.wave * 0.2));
    }
  }

  _triggerAoE(x, z, radius, damage, coinMult) {
    this.particles.burst(x, 0.9, z, 0xff4d6d, 10, 7, 0.95, 10);
    const zMgr = this.zombies;
    for (let i = 0; i < zMgr.max; i++) {
      if (!zMgr.active[i]) continue;
      const distSq = (zMgr.px[i] - x) ** 2 + (zMgr.pz[i] - z) ** 2;
      if (distSq <= radius * radius) {
        const res = zMgr.damage(i, damage);
        if (res) this._onZombieKilled(res, coinMult);
      }
    }
  }

  _triggerExplosion(x, z, radius, damage) {
    this.sound.playExplosion();
    this.addShake(0.5, 0.3);
    this._vibrate(45);
    this.particles.burst(x, 1.2, z, 0xf97316, 26, 12, 1.35, 14);
    this.particles.burst(x, 1.2, z, 0xfef08a, 14, 9, 1.1, 10);

    const coinMult = this.save.getCoinMultiplier();
    const zMgr = this.zombies;
    for (let i = 0; i < zMgr.max; i++) {
      if (!zMgr.active[i]) continue;
      const distSq = (zMgr.px[i] - x) ** 2 + (zMgr.pz[i] - z) ** 2;
      if (distSq <= radius * radius) {
        const res = zMgr.damage(i, damage);
        if (res) this._onZombieKilled(res, coinMult);
      }
    }

    if (this.boss.active) {
      const bDist = Math.hypot(this.boss.x - x, this.boss.z - z);
      if (bDist <= radius + 2.2) {
        if (this.boss.damage(damage * 0.85)) {
          this._onBossDefeated();
        }
      }
    }
  }

  _onBossDefeated() {
    const bx = this.boss.x;
    const bz = this.boss.z;
    this.boss.clear();
    this.sound.playExplosion();
    this.addShake(0.65, 0.45);
    this._vibrate(80);
    this.particles.burst(bx, 2.2, bz, 0xfacc15, 40, 14, 1.5, 14);
    this.particles.burst(bx, 2.2, bz, 0xff4d6d, 30, 12, 1.3, 12);

    if (this.mode === 'campaign') {
      this.state = 'VICTORY';
      this.sound.playVictory();
      const coinBonus = Math.round(this.currentLevel.rewardCoins * this.save.getCoinMultiplier());
      const totalCoins = this.runCoins + coinBonus;
      const stars = this.squad.count >= 25 ? 3 : this.squad.count >= 10 ? 2 : 1;
      this.save.addCoins(totalCoins);
      this.save.completeLevel(this.currentLevel.id, stars);
      this.onEvent('VICTORY', {
        level: this.currentLevel,
        stars,
        coins: totalCoins,
        kills: this.kills,
        troopsLeft: this.squad.count,
      });
    } else {
      // ENDLESS BOSS DEFEATED -> Huge reward + Cycle to next 3D Map if dynamic!
      const bossCoins = Math.round((120 + this.wave * 35) * this.save.getCoinMultiplier());
      this.runCoins += bossCoins;
      this.score += 650 + this.wave * 180;
      this.spawnPopup(`BOSS SLAIN! +${bossCoins} 🪙`, bx, 3.0, bz, 'gold');
      this.sound.playVictory();
      this.zombies.clear();

      if (this.endlessDynamicMaps) {
        this.endlessMapIndex = (this.endlessMapIndex + 1) % MAPS.length;
        this.world.setMap(this.endlessMapIndex);
        this.onEvent('MAP_SHIFT', { map: MAPS[this.endlessMapIndex], wave: this.wave });
      }
    }
  }

  _onDefeat() {
    this.sound.playDefeat();
    this.addShake(0.55, 0.4);
    this._vibrate(100);
    this.save.addCoins(this.runCoins);

    if (this.mode === 'endless') {
      this.state = 'ENDLESS_OVER';
      const isNewBest = this.save.recordEndless(this.wave, this.score, this.kills);
      this.onEvent('ENDLESS_OVER', {
        wave: this.wave,
        score: Math.floor(this.score),
        kills: this.kills,
        coins: this.runCoins,
        isNewBest,
        bestScore: this.save.data.endlessBestScore,
        bestWave: this.save.data.endlessBestWave,
        powerMult: this.squad.getTotalPowerMult(),
      });
    } else {
      this.state = 'DEFEAT';
      this.onEvent('DEFEAT', {
        level: this.currentLevel,
        kills: this.kills,
        coins: this.runCoins,
      });
    }
  }

  _emitHud(force = false) {
    const progress = this.mode === 'campaign'
      ? (this.bossSpawned ? 1 : Math.min(1, this.runTime / this.currentLevel.duration))
      : Math.min(1, this.waveTimer / 22);

    this.onHudUpdate({
      force,
      mode: this.mode,
      troops: this.squad.count,
      cap: this.squad.cap,
      powerMult: this.squad.getTotalPowerMult(),
      weaponName: WEAPONS[this.squad.weaponId].shortName,
      coins: this.runCoins,
      kills: this.kills,
      wave: this.wave,
      score: Math.floor(this.score),
      progress,
      bossActive: this.boss.active,
      bossName: this.boss.name,
      bossHp: Math.ceil(this.boss.hp),
      bossMaxHp: this.boss.maxHp,
      fps: this.currentFps,
      heroActive: this.squad.heroTimer > 0,
    });
  }

  // ============================================================================
  // LOCKED 60 FPS MAIN LOOP
  // ============================================================================
  _loop(now) {
    this._raf = requestAnimationFrame((t) => this._loop(t));
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    // FPS measurement & gentle adaptive mobile safeguard
    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.75) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      if (this.state === 'PLAYING' && this.currentFps < 46 && this.save.data.settings.quality === 'high') {
        this.lowFpsStreak++;
        if (this.lowFpsStreak >= 3) {
          this.lowFpsStreak = 0;
          this.applyQuality('medium');
        }
      } else {
        this.lowFpsStreak = 0;
      }
    }

    if (this.state === 'MENU') {
      // Live 3D animated bridge showcase with squad framed cleanly in center viewport!
      this.world.update(dt, 11.5);
      this.squad.targetX = Math.sin(now * 0.0009) * 1.85;
      this.squad.update(dt, false, this.bullets, this.sound);
      this.camera.position.set(Math.sin(now * 0.0005) * 0.8, 12.6, 13.8);
      this.camera.lookAt(0, 0.6, -4.2);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'PLAYING') {
      // Keyboard lateral movement
      if (this.keys.left) this.squad.setTargetX(this.squad.targetX - 11.5 * dt);
      if (this.keys.right) this.squad.setTargetX(this.squad.targetX + 11.5 * dt);

      const envSpeed = this.boss.active ? this.scrollSpeed * 0.38 : this.scrollSpeed;
      this.world.update(dt, envSpeed);
      this._updateDirector(dt);

      this.squad.update(dt, true, this.bullets, this.sound);
      this.bullets.update(dt);
      this.gates.update(dt, this.scrollSpeed);
      this.barrels.update(dt, this.scrollSpeed);
      this.zombies.update(dt, this.scrollSpeed, this.squad.x);
      this.particles.update(dt);

      // Boss AI + telegraphed ground slam
      if (this.boss.active) {
        const bEvents = this.boss.update(dt, this.squad.x);
        if (bEvents.slamImpact) {
          this.sound.playExplosion();
          this.addShake(0.5, 0.3);
          this.particles.burst(bEvents.slamX, 0.5, 0, 0xff2a55, 22, 10, 1.25, 16);
          const dist = Math.abs(this.squad.x - bEvents.slamX);
          if (dist < this.boss.slamRadius + this.squad.getCrowdRadius() * 0.35) {
            const loss = Math.max(2, Math.ceil(this.squad.count * 0.24));
            this.squad.addTroops(-loss);
            this.spawnPopup(`SLAM! -${loss}`, bEvents.slamX, 2.3, 0, 'bad');
            this._vibrate(60);
          } else {
            this.spawnPopup('DODGED!', this.squad.x, 2.4, 0, 'good');
          }
        }
        if (bEvents.spawnMinions) {
          const hpScale = this.mode === 'endless' ? 1 + this.wave * 0.45 : this.currentLevel.zombieHpScale;
          this.zombies.spawnPack(-3.2, this.boss.z + 2, 4, hpScale);
          this.zombies.spawnPack(3.2, this.boss.z + 2, 4, hpScale);
        }
        if (bEvents.breached) {
          this.squad.addTroops(-this.squad.count);
        }
      }

      this._resolveCombat();
      this._updatePopups(dt);
      this._emitHud(false);
    } else if (this.state === 'VICTORY' || this.state === 'DEFEAT' || this.state === 'ENDLESS_OVER') {
      this.particles.update(dt);
      this._updatePopups(dt);
      this.world.update(dt, 3.0);
    }

    // Dynamic trailing camera + micro screen-shake
    let camX = this.squad.x * 0.24;
    let camY = this.baseCamPos.y;
    let camZ = this.baseCamPos.z;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const mag = this.shakeStrength * (this.shakeTime / 0.35);
      camX += (Math.random() - 0.5) * mag;
      camY += (Math.random() - 0.5) * mag;
    } else {
      this.shakeStrength = 0;
    }

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.squad.x * 0.14, this.baseCamLook.y, this.baseCamLook.z);
    this.renderer.render(this.scene, this.camera);
  }
}
