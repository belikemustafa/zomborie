// Main 60 FPS WebGL Game Engine, Combat Resolver & Wave Director for ZOMBORIE
// - Campaign Mode: Uncapped troops + 15 stages across 5 maps + 5 distinct zombie bosses
// - Endless Mode: Strict 60-troop cap + brutal minute-by-minute escalation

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

const ENDLESS_BOSS_ROTATION = [
  { archetype: 'juggernaut', name: 'RIOT JUGGERNAUT', color: 0x4d7c0f },
  { archetype: 'spitter',    name: 'VENOM MATRIARCH', color: 0x0e7490 },
  { archetype: 'butcher',    name: 'IRON BUTCHER',    color: 0x9a3412 },
  { archetype: 'cryo',       name: 'CRYO BEHEMOTH',   color: 0x0284c7 },
  { archetype: 'omega',      name: 'OMEGA TYRANT',    color: 0x9f1239 },
];

export class ZomborieGame {
  constructor({ canvas, popupLayer, save, sound, onHudUpdate, onEvent }) {
    this.canvas = canvas;
    this.popupLayer = popupLayer;
    this.save = save;
    this.sound = sound;
    this.onHudUpdate = onHudUpdate;
    this.onEvent = onEvent;

    this.state = 'MENU';
    this.mode = 'campaign';
    this.currentLevel = LEVELS[0];

    this.runTime = 0;
    this.kills = 0;
    this.runCoins = 0;
    this.score = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.lastMinuteAnnounced = 0;
    this.encounterTimer = 0;
    this.encounterIndex = 0;
    this.bossSpawned = false;
    this.scrollSpeed = GAME_CONSTANTS.BASE_SCROLL_SPEED;
    this.endlessDynamicMaps = true;
    this.endlessMapIndex = 0;

    this.shakeTime = 0;
    this.shakeStrength = 0;
    this.baseCamPos = new THREE.Vector3(0, 15.8, 16.0);
    this.baseCamLook = new THREE.Vector3(0, 0.8, -11.5);

    this.dragging = false;
    this.activePointerId = null;
    this.lastPointerX = 0;
    this.hasMovedOnce = false;
    this.keys = { left: false, right: false };
    this._lastWindowW = window.innerWidth;

    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.currentFps = 60;
    this.lowFpsStreak = 0;

    this.popups = [];
    this._initPopupPool();
    this._initThree();
    this._bindInputs();

    this.previewMap(LEVELS[(this.save.data.selectedLevel || 1) - 1]?.mapIndex || 0);
    this.squad.reset(18, Infinity, 1, 1);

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
    window.addEventListener('resize', () => {
      const ae = document.activeElement;
      const isTextFocused = !!(ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable));
      const curW = window.innerWidth;
      if (isTextFocused && curW === this._lastWindowW) return;
      this._lastWindowW = curW;
      this.resize();
    });
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        this._lastWindowW = window.innerWidth;
        this.resize();
      }, 150);
    });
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
    this.camera.fov = this.camera.aspect < 0.52 ? 49 : this.camera.aspect > 0.72 ? 41 : 45;
    this.camera.updateProjectionMatrix();
  }

  _initPopupPool() {
    for (let i = 0; i < 18; i++) {
      const el = document.createElement('div');
      el.className = 'float-popup';
      el.style.display = 'none';
      this.popupLayer.appendChild(el);
      this.popups.push({ el, active: false, x: 0, y: 0, z: 0, life: 0, maxLife: 0.9 });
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
      const sensitivity = (GAME_CONSTANTS.ROAD_WIDTH * 1.18) / Math.max(260, this.viewW);
      this.squad.setTargetX(this.squad.targetX + dx * sensitivity);
    };
    const onUp = (e) => {
      if (e && this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      this.dragging = false;
    };

    stage.addEventListener('pointerdown', (e) => {
      if (this.state !== 'PLAYING') return;
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;
      this.activePointerId = e.pointerId;
      stage.setPointerCapture?.(e.pointerId);
      onDown(e.clientX);
    });
    stage.addEventListener('pointermove', (e) => {
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      onMove(e.clientX);
    });
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('lostpointercapture', onUp);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.activePointerId = null;
        this.dragging = false;
        this.keys.left = false;
        this.keys.right = false;
      }
    });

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
    this.encounterTimer = 0.55;
    this.scrollSpeed = lvl.scrollSpeed;
    this.hasMovedOnce = false;
    this.dragging = false;
    this.activePointerId = null;

    this._clearWorldEntities();
    this.world.setMap(lvl.mapIndex);
    // Campaign Mode has NO troop cap (Infinity)!
    this.squad.reset(
      this.save.getStartingTroops(),
      Infinity,
      this.save.getDamageMultiplier(),
      this.save.getFireRateMultiplier()
    );
    this.sound.unlock();
    // Spawn opening wave immediately in sight so combat starts on frame 1!
    this._spawnEncounter(false, -52);
    this.encounterIndex = 1;
    this.encounterTimer = 2.6;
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
    this.lastMinuteAnnounced = 0;
    this.bossSpawned = false;
    this.encounterIndex = 0;
    this.encounterTimer = 0.55;
    this.scrollSpeed = 15.8;
    this.hasMovedOnce = false;
    this.dragging = false;
    this.activePointerId = null;

    this.endlessDynamicMaps = mapSelection < 0;
    this.endlessMapIndex = mapSelection < 0 ? 0 : mapSelection;

    this._clearWorldEntities();
    this.world.setMap(this.endlessMapIndex);
    // Endless Mode enforces strict 60-troop cap
    this.squad.reset(
      this.save.getStartingTroops(),
      GAME_CONSTANTS.ENDLESS_TROOP_CAP,
      this.save.getDamageMultiplier(),
      this.save.getFireRateMultiplier()
    );
    this.sound.unlock();
    this._spawnEncounter(true, -52);
    this.encounterIndex = 1;
    this.encounterTimer = 2.5;
    this.onEvent('RUN_STARTED', {
      mode: 'endless',
      map: MAPS[this.endlessMapIndex],
      dynamicMaps: this.endlessDynamicMaps,
    });
    this._emitHud(true);
  }

  returnToMenu() {
    this.state = 'MENU';
    this.dragging = false;
    this.activePointerId = null;
    this._clearWorldEntities();
    const lvl = LEVELS[(this.save.data.selectedLevel || 1) - 1] || LEVELS[0];
    this.world.setMap(lvl.mapIndex);
    this.squad.reset(18, Infinity, 1, 1);
  }

  pause() {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.dragging = false;
    this.activePointerId = null;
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
  // WAVE DIRECTOR: Escalates hard minute-by-minute in Endless Mode!
  // ============================================================================
  _updateDirector(dt) {
    if (this.mode === 'campaign') {
      if (!this.bossSpawned) {
        this.runTime += dt;
        this.encounterTimer -= dt;
        if (this.encounterTimer <= 0 && this.runTime < this.currentLevel.duration - 3.5) {
          this._spawnEncounter(false);
          this.encounterIndex++;
          this.encounterTimer = Math.max(2.65, 3.75 - this.currentLevel.id * 0.05);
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
      // ENDLESS MODE — Relentless Minute-by-Minute Escalation!
      this.runTime += dt;
      const minutes = this.runTime / 60;
      const wholeMinute = Math.floor(minutes);

      // Announce Threat Level escalation every single minute
      if (wholeMinute > this.lastMinuteAnnounced) {
        this.lastMinuteAnnounced = wholeMinute;
        this.sound.playBossWarning();
        this.onEvent('THREAT_UP', { minute: wholeMinute });
      }

      this.score += dt * (18 + this.wave * 8 + wholeMinute * 20);
      this.scrollSpeed = Math.min(23.0, 15.8 + minutes * 1.45 + this.wave * 0.18);

      if (!this.boss.active) {
        this.waveTimer += dt;
        this.encounterTimer -= dt;

        // Every 22s advance wave; every 3rd wave summon a DIFFERENT Boss archetype!
        if (this.waveTimer >= 22) {
          this.waveTimer = 0;
          this.wave++;

          if (this.wave % 3 === 0) {
            const bossIdx = Math.floor(this.wave / 3 - 1) % ENDLESS_BOSS_ROTATION.length;
            const tier = Math.floor((this.wave / 3 - 1) / ENDLESS_BOSS_ROTATION.length) + 1;
            const template = ENDLESS_BOSS_ROTATION[bossIdx];
            // Boss HP scales aggressively with both wave & elapsed minutes
            const bossHp = Math.round(700 * Math.pow(1.68, minutes) * (1 + this.wave * 0.25));
            this.boss.spawn({
              archetype: template.archetype,
              name: tier > 1 ? `${template.name} MK-${tier}` : template.name,
              hp: bossHp,
              color: template.color,
              scale: Math.min(1.75, 1.2 + minutes * 0.09),
              slams: true,
            });
            this.sound.playBossWarning();
            this.addShake(0.45, 0.35);
            this.onEvent('BOSS_WARNING', { name: this.boss.name });
          } else {
            this.onEvent('WAVE_BANNER', { wave: this.wave, minute: wholeMinute });
          }
        }

        if (this.encounterTimer <= 0 && !this.boss.active) {
          this._spawnEncounter(true);
          this.encounterIndex++;
          // Encounters tighten rapidly by the minute so zombie waves crash relentlessly!
          this.encounterTimer = Math.max(1.38, 3.45 - minutes * 0.58 - this.wave * 0.04);
        }
      }
    }
  }

  _spawnEncounter(isEndless, customZ = null) {
    const z = customZ !== null ? customZ : GAME_CONSTANTS.SPAWN_Z;
    const minutes = this.runTime / 60;

    // Minute-by-minute exponential escalation in Endless Mode!
    // Min 0-1: buildable & exciting
    // Min 1-2: tougher packs & faster runners start chewing front troops
    // Min 2-3+: heavy Brute waves + dense swarms actively drain squad troops!
    const hpScale = isEndless
      ? Math.pow(1.88, minutes) * (1 + (this.wave - 1) * 0.34)
      : this.currentLevel.zombieHpScale;

    const speedScale = isEndless
      ? Math.min(2.15, 1.0 + minutes * 0.24)
      : 1.0 + (this.currentLevel.id - 1) * 0.025;

    const dmgBonus = isEndless ? Math.floor(minutes * 0.85) : 0;

    const barrelScale = isEndless
      ? Math.pow(1.75, minutes) * (1 + (this.wave - 1) * 0.36)
      : this.currentLevel.barrelHpScale;

    const hordeScale = isEndless
      ? Math.min(3.8, 1.05 + minutes * 0.65 + (this.wave - 1) * 0.1)
      : this.currentLevel.hordeSize;

    // Zombie mix gets deadlier every minute in Endless
    const zombieMix = isEndless
      ? {
          walker: Math.max(0.28, 0.68 - minutes * 0.14),
          runner: Math.min(0.38, 0.18 + minutes * 0.07),
          brute: Math.min(0.28, 0.08 + minutes * 0.06),
          exploder: 0.06,
        }
      : { walker: 0.68, runner: 0.18, brute: 0.09, exploder: 0.05 };

    // Getting skills (weapons, multipliers, fire rate, heroes) is deliberately earned — requires focused fire!
    const squadDpsEst = Math.max(
      10,
      this.squad.count * this.squad.getTotalPowerMult() * WEAPONS[this.squad.weaponId].damage * (1 + this.squad.weaponId * 0.35)
    );
    const skillBarrelFactor = Math.max(barrelScale * 24, squadDpsEst * 0.58);
    const skillGateStepHp = Math.max(4.5, squadDpsEst * 0.25);

    const nearCap = Number.isFinite(this.squad.cap) && this.squad.count >= this.squad.cap * 0.82;
    const pattern = this.encounterIndex === 0 ? 0 : (this.encounterIndex + Math.floor(Math.random() * 2)) % 6;

    // Pattern 0: Dual Gate Choice + Zombie Pack
    if (pattern === 0) {
      const pairId = this.gates.nextPairId();
      const leftGood = Math.random() > 0.5;

      if (nearCap && isEndless) {
        // Harder-to-earn skill gates: start modest and scale up with focused gunfire
        this.gates.spawnGate({ x: -2.65, z, type: 'power', value: 10, hpPerStep: skillGateStepHp * 1.15, pairId });
        this.gates.spawnGate({ x: 2.65, z, type: 'rate', value: 8, hpPerStep: skillGateStepHp * 1.15, pairId });
      } else {
        const goodVal = 5 + Math.floor(Math.random() * 6);
        const badVal = -(14 + Math.floor(Math.random() * 18));
        this.gates.spawnGate({
          x: -2.65, z, type: 'add',
          value: leftGood ? goodVal : badVal,
          hpPerStep: skillGateStepHp * 0.85, pairId,
        });
        this.gates.spawnGate({
          x: 2.65, z, type: 'add',
          value: leftGood ? badVal : goodVal,
          hpPerStep: skillGateStepHp * 0.85, pairId,
        });
      }

      this.zombies.spawnPack(0, z - 12, Math.round(9 * hordeScale), hpScale, zombieMix, speedScale, dmgBonus);
      return;
    }

    // Pattern 1: Iconic Last War Trio Row (Red Gate + Troop Barrel + Tough Weapon Barrel + Horde!)
    if (pattern === 1) {
      const redVal = -(22 + Math.floor(Math.random() * 22));
      const flip = Math.random() > 0.5 ? 1 : -1;

      this.gates.spawnGate({
        x: -3.25 * flip, z, width: 3.45,
        type: 'add', value: redVal, hpPerStep: skillGateStepHp * 0.85, pairId: 0,
      });

      const troopBarrelHp = Math.max(14, Math.round((16 + Math.random() * 12) * barrelScale));
      this.barrels.spawnBarrel({
        x: 0.15 * flip, z, hp: troopBarrelHp,
        rewardType: 'troops', rewardValue: 4 + Math.floor(Math.random() * 5),
      });

      // Weapon upgrade barrel requires sustained focus fire to break (tough, not impossible!)
      const targetWeapon = Math.min(WEAPONS.length - 1, this.squad.weaponId + 1);
      const weaponBarrelHp = Math.max(38, Math.round(skillBarrelFactor * (1.18 + targetWeapon * 0.25)));
      this.barrels.spawnBarrel({
        x: 3.35 * flip, z, hp: weaponBarrelHp,
        rewardType: 'weapon', rewardValue: targetWeapon, speedMult: 0.92,
      });

      this.zombies.spawnPack(0, z - 10, Math.round(12 * hordeScale), hpScale, zombieMix, speedScale, dmgBonus);
      return;
    }

    // Pattern 2: Explosive Barrel Ambush in front of dense Zombie Wave
    if (pattern === 2) {
      const boomX = (Math.random() - 0.5) * 4.2;
      this.barrels.spawnBarrel({
        x: boomX, z: z + 4, hp: Math.max(8, Math.round(10 * barrelScale)),
        rewardType: 'explosive', rewardValue: 1,
      });
      this.zombies.spawnPack(boomX * 0.5, z - 4, Math.round(17 * hordeScale), hpScale, zombieMix, speedScale, dmgBonus);
      const sideX = boomX > 0 ? -3.3 : 3.3;
      this.barrels.spawnBarrel({
        x: sideX, z: z - 2, hp: Math.max(16, Math.round(22 * barrelScale)),
        rewardType: 'troops', rewardValue: 5,
      });
      return;
    }

    // Pattern 3: Tough Skill Gate Duel (÷2 that can be shot into ×2 vs Fire Rate / Power)
    if (pattern === 3) {
      const pairId = this.gates.nextPairId();
      const left = Math.random() > 0.5 ? -1 : 1;

      if (nearCap && isEndless) {
        this.gates.spawnGate({ x: -2.65 * left, z, type: 'power', value: 14, hpPerStep: skillGateStepHp * 1.2, pairId });
      } else {
        // Starts as ÷2 half the time so earning ×2 requires committing fire to flip it blue!
        const startMul = Math.random() > 0.45 ? 0 : 2;
        this.gates.spawnGate({ x: -2.65 * left, z, type: 'mul', value: startMul, hpPerStep: skillGateStepHp * 1.85, pairId });
      }
      this.gates.spawnGate({ x: 2.65 * left, z, type: 'rate', value: 12, hpPerStep: skillGateStepHp * 1.25, pairId });

      this.zombies.spawnPack(0, z - 11, Math.round(13 * hordeScale), hpScale, zombieMix, speedScale, dmgBonus);
      return;
    }

    // Pattern 4: Armored Mech Hero Barrel (High HP skill reward!) + Brute Escort
    if (pattern === 4) {
      const hx = Math.random() > 0.5 ? 2.6 : -2.6;
      const heroHp = Math.max(48, Math.round(skillBarrelFactor * 1.48));
      this.barrels.spawnBarrel({
        x: hx, z, hp: heroHp,
        rewardType: 'hero', rewardValue: 1, speedMult: 0.82,
      });
      this.barrels.spawnBarrel({
        x: -hx, z, hp: Math.max(16, Math.round(22 * barrelScale)),
        rewardType: 'troops', rewardValue: 6,
      });
      this.zombies.spawnPack(0, z - 8, Math.round(14 * hordeScale), hpScale, {
        walker: 0.42, runner: 0.26, brute: 0.24, exploder: 0.08,
      }, speedScale, dmgBonus);
      return;
    }

    // Pattern 5: Relentless Double-Lane Swarm + Recovery Gate
    this.zombies.spawnPack(-2.5, z + 2, Math.round(11 * hordeScale), hpScale, zombieMix, speedScale, dmgBonus);
    this.zombies.spawnPack(2.5, z - 5, Math.round(11 * hordeScale), hpScale, zombieMix, speedScale, dmgBonus);
    const pairId = this.gates.nextPairId();
    this.gates.spawnGate({
      x: -2.65, z: z - 14,
      type: nearCap ? 'power' : 'add',
      value: nearCap ? 14 : 7,
      hpPerStep: skillGateStepHp, pairId,
    });
    this.gates.spawnGate({
      x: 2.65, z: z - 14,
      type: 'add',
      value: -(16 + Math.floor(Math.random() * 16)),
      hpPerStep: skillGateStepHp * 0.9, pairId,
    });
  }

  // ============================================================================
  // COLLISIONS & COMBAT RESOLUTION
  // ============================================================================
  _resolveCombat() {
    const bPool = this.bullets;
    const zMgr = this.zombies;
    const coinMult = this.save.getCoinMultiplier();

    for (let i = 0; i < bPool.max; i++) {
      if (!bPool.active[i]) continue;
      const bx = bPool.px[i];
      const bz = bPool.pz[i];
      const dmg = bPool.damage[i];
      const aoe = bPool.aoe[i];
      let hit = false;

      // Bullets vs Barrels
      for (let k = 0; k < this.barrels.barrels.length; k++) {
        const bar = this.barrels.barrels[k];
        if (bar.destroyed) continue;
        if (Math.abs(bz - bar.z) < 1.3 && Math.abs(bx - bar.x) < bar.radius + 0.3) {
          hit = true;
          this.particles.burst(bx, 1.0, bz, 0xfbbf24, 3, 4.5, 0.6, 14);
          const broken = this.barrels.hitBarrel(bar, dmg);
          if (broken) this._onBarrelBroken(bar);
          else this.sound.playBarrelHit();
          break;
        }
      }
      if (hit) { bPool.kill(i); continue; }

      // Bullets vs Gates
      for (let gIdx = 0; gIdx < this.gates.gates.length; gIdx++) {
        const gate = this.gates.gates[gIdx];
        if (gate.consumed) continue;
        if (Math.abs(bz - gate.z) < 1.0 && Math.abs(bx - gate.x) < gate.width * 0.5) {
          hit = true;
          this.gates.hitGate(gate, dmg, this.sound, this.particles);
          this.particles.burst(bx, 1.3, bz, gate.isGood ? 0x00e5ff : 0xf87171, 2, 4.5, 0.55, 8);
          break;
        }
      }
      if (hit) { bPool.kill(i); continue; }

      // Bullets vs Zombies
      for (let zIdx = 0; zIdx < zMgr.max; zIdx++) {
        if (!zMgr.active[zIdx]) continue;
        const rad = 0.74 * zMgr.scale[zIdx];
        if (Math.abs(bz - zMgr.pz[zIdx]) < rad + 0.5 && Math.abs(bx - zMgr.px[zIdx]) < rad + 0.28) {
          hit = true;
          const res = zMgr.damage(zIdx, dmg);
          if (res) this._onZombieKilled(res, coinMult);
          else this.particles.burst(bx, 1.0, bz, 0x84cc16, 2, 4.5, 0.55, 12);
          if (aoe > 0) this._triggerAoE(bx, bz, aoe, dmg * 0.72, coinMult);
          break;
        }
      }
      if (hit) { bPool.kill(i); continue; }

      // Bullets vs Boss
      if (this.boss.active && Math.abs(bz - this.boss.z) < 2.25 && Math.abs(bx - this.boss.x) < 2.55) {
        hit = true;
        this.particles.burst(bx, 1.8, bz, 0xfb7185, 3, 6.5, 0.7, 14);
        if (this.boss.damage(dmg)) this._onBossDefeated();
        bPool.kill(i);
      }
    }

    // Squad vs Gates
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

    // Squad vs Unbroken Barrels
    const squadRad = this.squad.getCrowdRadius();
    for (const bar of this.barrels.barrels) {
      if (bar.destroyed) continue;
      const dx = Math.abs(this.squad.x - bar.x);
      const dz = Math.abs(GAME_CONSTANTS.PLAYER_Z - bar.z);
      if (dz < 1.15 && dx < squadRad * 0.72 + bar.radius) {
        bar.destroyed = true;
        if (bar.isExplosive) {
          this._triggerExplosion(bar.x, bar.z, 6.2, 65);
          this.squad.addTroops(-Math.min(5, Math.ceil(this.squad.count * 0.14)));
        } else {
          const loss = Math.min(6, Math.max(1, Math.ceil(bar.hp / 16)));
          this.squad.addTroops(-loss);
          this.spawnPopup(`-${loss}`, bar.x, 2.0, 0, 'bad');
          this.particles.burst(bar.x, 1.0, bar.z, 0xd97706, 14, 7, 1.0, 18);
          this.sound.playGatePass(false);
          this.addShake(0.32, 0.2);
          this._vibrate(30);
        }
      }
    }

    // Squad vs Zombies (zombies bite & actively chew through front-line troops!)
    for (let zIdx = 0; zIdx < zMgr.max; zIdx++) {
      if (!zMgr.active[zIdx]) continue;
      const dz = Math.abs(zMgr.pz[zIdx] - GAME_CONSTANTS.PLAYER_Z);
      const dx = Math.abs(zMgr.px[zIdx] - this.squad.x);
      if (dz < squadRad * 0.68 + 0.68 && dx < squadRad * 0.88 + 0.52) {
        const loss = zMgr.dmg[zIdx];
        const zx = zMgr.px[zIdx];
        const zz = zMgr.pz[zIdx];
        zMgr.kill(zIdx);
        this.squad.addTroops(-loss);
        if (loss >= 2) this.spawnPopup(`-${loss}`, zx, 2.1, 0, 'bad');
        this.particles.burst(zx, 1.0, zz, 0xef4444, 9, 6.5, 0.9, 16);
        this.addShake(0.24, 0.15);
        this._vibrate(20);
      }
    }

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
        this.spawnPopup(`CAP 60 • +${pct}% PWR`, gate.x, 2.5, 0, 'gold');
      } else {
        this.spawnPopup(gate.value >= 0 ? `+${gate.value}` : `${gate.value}`, gate.x, 2.4, 0, good ? 'good' : 'bad');
      }
    } else if (gate.type === 'mul') {
      if (gate.value >= 2) {
        const res = this.squad.multiplyTroops(gate.value);
        if (res.overflow > 0) {
          const pct = Math.round(res.powerGained * 100);
          this.spawnPopup(`CAP 60 • +${pct}% PWR`, gate.x, 2.5, 0, 'gold');
        } else {
          this.spawnPopup(`×${gate.value} SQUAD`, gate.x, 2.4, 0, 'good');
        }
      } else {
        good = false;
        const loss = Math.max(1, Math.floor(this.squad.count / 2));
        this.squad.addTroops(-loss);
        this.spawnPopup(`÷2 (-${loss})`, gate.x, 2.4, 0, 'bad');
      }
    } else if (gate.type === 'rate') {
      this.squad.boostFireRate(gate.value / 100);
      this.spawnPopup(`+${gate.value}% FIRE RATE`, gate.x, 2.5, 0, 'gold');
    } else if (gate.type === 'power') {
      this.squad.boostPower(gate.value / 100);
      this.spawnPopup(`+${gate.value}% FIREPOWER`, gate.x, 2.5, 0, 'gold');
    }

    this.sound.playGatePass(good);
    this.particles.burst(gate.x, 1.5, 0, gate.isSpecial ? 0xfacc15 : good ? 0x00e5ff : 0xef4444, 18, 8, 1.1, 14);
    this.addShake(good ? 0.14 : 0.34, 0.16);
    if (!good) this._vibrate(35);
  }

  _onBarrelBroken(bar) {
    this.particles.burst(bar.x, 1.0, bar.z, bar.isExplosive ? 0xf97316 : 0xd97706, 18, 8.5, 1.1, 18);
    this.score += 65;

    if (bar.rewardType === 'explosive') {
      this._triggerExplosion(bar.x, bar.z, 7.6, 105 * (1 + this.wave * 0.25));
      this.spawnPopup('DETONATION!', bar.x, 2.3, bar.z, 'gold');
      return;
    }

    if (bar.rewardType === 'troops') {
      const res = this.squad.addTroops(bar.rewardValue);
      this.sound.playBarrelBreak(false);
      if (res.overflow > 0) {
        const pct = Math.round(res.powerGained * 100);
        this.spawnPopup(`CAP 60 • +${pct}% PWR`, bar.x, 2.2, bar.z, 'gold');
      } else {
        this.spawnPopup(`+${bar.rewardValue} TROOPS`, bar.x, 2.2, bar.z, 'good');
      }
      return;
    }

    if (bar.rewardType === 'weapon') {
      const res = this.squad.upgradeWeapon(bar.rewardValue);
      this.sound.playBarrelBreak(true);
      this.particles.burst(bar.x, 1.5, bar.z, 0xfacc15, 24, 9.5, 1.25, 12);
      if (res.upgraded) {
        this.spawnPopup(`${res.weapon.name}!`, bar.x, 2.5, bar.z, 'gold');
      } else {
        this.spawnPopup(`OVERCHARGE +20% PWR`, bar.x, 2.5, bar.z, 'gold');
      }
      this.addShake(0.24, 0.18);
      return;
    }

    if (bar.rewardType === 'hero') {
      this.squad.activateHero(22);
      this.sound.playBarrelBreak(true);
      this.particles.burst(bar.x, 1.6, bar.z, 0xf59e0b, 28, 10, 1.35, 12);
      this.spawnPopup('MECH HERO DEPLOYED', bar.x, 2.6, bar.z, 'gold');
      this.addShake(0.28, 0.22);
    }
  }

  _onZombieKilled(res, coinMult) {
    this.kills++;
    const earned = Math.max(1, Math.round(res.coins * coinMult));
    this.runCoins += earned;
    this.score += res.isBrute ? 95 : 28;
    this.particles.burst(res.x, 0.9, res.z, res.skin, res.isBrute ? 15 : 8, 7, res.isBrute ? 1.2 : 0.85, 16);
    this.sound.playZombieKill();

    if (res.isExploder) {
      this._triggerExplosion(res.x, res.z, 5.0, 52 * (1 + this.wave * 0.2));
    }
  }

  _triggerAoE(x, z, radius, damage, coinMult) {
    this.particles.burst(x, 0.9, z, 0xff2e63, 12, 7.5, 1.0, 10);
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
    this.particles.burst(x, 1.2, z, 0xf97316, 28, 12.5, 1.4, 14);
    this.particles.burst(x, 1.2, z, 0xfef08a, 16, 9.5, 1.15, 10);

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
        if (this.boss.damage(damage * 0.85)) this._onBossDefeated();
      }
    }
  }

  _onBossDefeated() {
    const bx = this.boss.x;
    const bz = this.boss.z;
    this.boss.clear();
    this.sound.playExplosion();
    this.addShake(0.68, 0.45);
    this._vibrate(80);
    this.particles.burst(bx, 2.2, bz, 0xfacc15, 42, 14.5, 1.55, 14);
    this.particles.burst(bx, 2.2, bz, 0xff2e63, 32, 12.5, 1.35, 12);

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
      const bossCoins = Math.round((130 + this.wave * 38) * this.save.getCoinMultiplier());
      this.runCoins += bossCoins;
      this.score += 750 + this.wave * 200;
      this.spawnPopup(`BOSS SLAIN +${bossCoins}`, bx, 3.0, bz, 'gold');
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
        timeSec: Math.floor(this.runTime),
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
      runSec: Math.floor(this.runTime),
      score: Math.floor(this.score),
      progress,
      bossActive: this.boss.active,
      bossName: this.boss.name,
      bossHp: Math.ceil(this.boss.hp),
      bossMaxHp: this.boss.maxHp,
      fps: this.currentFps,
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
      this.world.update(dt, 11.5);
      this.squad.targetX = Math.sin(now * 0.0009) * 1.85;
      this.squad.update(dt, false, this.bullets, this.sound);
      this.camera.position.set(Math.sin(now * 0.0005) * 0.8, 12.6, 13.8);
      this.camera.lookAt(0, 0.6, -4.2);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'PLAYING') {
      if (this.keys.left) this.squad.setTargetX(this.squad.targetX - 11.8 * dt);
      if (this.keys.right) this.squad.setTargetX(this.squad.targetX + 11.8 * dt);

      const envSpeed = this.boss.active ? this.scrollSpeed * 0.38 : this.scrollSpeed;
      this.world.update(dt, envSpeed);
      this._updateDirector(dt);

      this.squad.update(dt, true, this.bullets, this.sound);
      this.bullets.update(dt);
      this.gates.update(dt, this.scrollSpeed);
      this.barrels.update(dt, this.scrollSpeed);
      this.zombies.update(dt, this.scrollSpeed, this.squad.x);
      this.particles.update(dt);

      // Boss AI + Multi-Archetype Telegraphed Hazard Impacts
      if (this.boss.active) {
        const bEvents = this.boss.update(dt, this.squad.x);
        for (const imp of bEvents.impacts) {
          this.sound.playExplosion();
          this.addShake(0.5, 0.28);
          this.particles.burst(imp.x, 0.5, 0, imp.colorHex, 24, 10.5, 1.3, 16);

          const squadRad = this.squad.getCrowdRadius() * 0.35;
          const hitSquad = imp.shape === 'lane'
            ? Math.abs(this.squad.x - imp.x) < imp.radius + squadRad
            : Math.abs(this.squad.x - imp.x) < imp.radius + squadRad;

          if (hitSquad) {
            const loss = Math.max(3, Math.ceil(this.squad.count * 0.24));
            this.squad.addTroops(-loss);
            this.spawnPopup(`HIT! -${loss}`, imp.x, 2.3, 0, 'bad');
            this._vibrate(60);
          } else {
            this.spawnPopup('DODGED', this.squad.x, 2.4, 0, 'good');
          }
        }
        if (bEvents.spawnMinions) {
          const minutes = this.runTime / 60;
          const hpScale = this.mode === 'endless'
            ? Math.pow(1.82, minutes) * (1 + this.wave * 0.3)
            : this.currentLevel.zombieHpScale;
          const speedScale = this.mode === 'endless' ? Math.min(2.0, 1 + minutes * 0.22) : 1.0;
          const mix = bEvents.minionArchetype === 'runner'
            ? { walker: 0.2, runner: 0.7, brute: 0.1, exploder: 0 }
            : bEvents.minionArchetype === 'brute'
              ? { walker: 0.35, runner: 0.25, brute: 0.4, exploder: 0 }
              : { walker: 0.65, runner: 0.25, brute: 0.1, exploder: 0 };
          this.zombies.spawnPack(-3.2, this.boss.z + 2, 5, hpScale, mix, speedScale, 0);
          this.zombies.spawnPack(3.2, this.boss.z + 2, 5, hpScale, mix, speedScale, 0);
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
