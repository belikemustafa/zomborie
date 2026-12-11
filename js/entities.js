// High-Performance Articulated 3D Instanced Entities & Object Pools for ZOMBORIE
// Articulated leg strides, arm lunges, dual-layer luminous plasma bolts, muzzle flashes & 5 Boss AI archetypes

import * as THREE from '../vendor/three.module.min.js';
import { GAME_CONSTANTS, WEAPONS } from './config.js';
import { drawGateCanvas, drawBarrelHpCanvas } from './textures.js';
import { createBarrelObject, createBossMesh } from './models.js';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

// ============================================================================
// 1. INSTANCED PARTICLE POOL
// ============================================================================
export class ParticlePool {
  constructor(scene, sharedGeos) {
    this.max = GAME_CONSTANTS.MAX_PARTICLES;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(sharedGeos.particleGeo, mat, this.max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.active = new Uint8Array(this.max);
    this.px = new Float32Array(this.max);
    this.py = new Float32Array(this.max);
    this.pz = new Float32Array(this.max);
    this.vx = new Float32Array(this.max);
    this.vy = new Float32Array(this.max);
    this.vz = new Float32Array(this.max);
    this.life = new Float32Array(this.max);
    this.maxLife = new Float32Array(this.max);
    this.scale = new Float32Array(this.max);
    this.gravity = new Float32Array(this.max);
    this.cursor = 0;

    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < this.max; i++) {
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  burst(x, y, z, colorHex, count = 8, speed = 7, size = 1.0, grav = 16) {
    _color.setHex(colorHex);
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.active[i] = 1;
      this.px[i] = x + (Math.random() - 0.5) * 0.4;
      this.py[i] = y + (Math.random() - 0.5) * 0.3;
      this.pz[i] = z + (Math.random() - 0.5) * 0.4;
      this.vx[i] = Math.cos(angle) * spd;
      this.vy[i] = speed * (0.45 + Math.random() * 0.75);
      this.vz[i] = Math.sin(angle) * spd;
      this.maxLife[i] = 0.25 + Math.random() * 0.35;
      this.life[i] = this.maxLife[i];
      this.scale[i] = size * (0.65 + Math.random() * 0.75);
      this.gravity[i] = grav;

      this.mesh.setColorAt(i, _color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  clear() {
    this.active.fill(0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < this.max; i++) {
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    let anyChanged = false;
    for (let i = 0; i < this.max; i++) {
      if (!this.active[i]) continue;
      anyChanged = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.active[i] = 0;
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      this.vy[i] -= this.gravity[i] * dt;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      if (this.py[i] < 0.1) {
        this.py[i] = 0.1;
        this.vy[i] *= -0.35;
      }

      const ratio = this.life[i] / this.maxLife[i];
      const s = this.scale[i] * ratio;
      _dummy.position.set(this.px[i], this.py[i], this.pz[i]);
      _dummy.rotation.set(this.life[i] * 9, this.life[i] * 7, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyChanged) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

// ============================================================================
// 2. HIGH-VISIBILITY DUAL-LAYER PLASMA BULLET POOL (Halo + Blazing White Core)
// ============================================================================
export class BulletPool {
  constructor(scene, sharedGeos) {
    this.max = GAME_CONSTANTS.MAX_BULLETS;

    // Outer luminous plasma halo (vivid color, unmistakable even on bright concrete/snow!)
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    });
    this.outerMesh = new THREE.InstancedMesh(sharedGeos.bulletGeo, outerMat, this.max);
    this.outerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.outerMesh.frustumCulled = false;
    scene.add(this.outerMesh);

    // Blazing pure-white inner hot core
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.coreMesh = new THREE.InstancedMesh(sharedGeos.bulletGeo, coreMat, this.max);
    this.coreMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coreMesh.frustumCulled = false;
    scene.add(this.coreMesh);

    this.active = new Uint8Array(this.max);
    this.px = new Float32Array(this.max);
    this.py = new Float32Array(this.max);
    this.pz = new Float32Array(this.max);
    this.vx = new Float32Array(this.max);
    this.vz = new Float32Array(this.max);
    this.damage = new Float32Array(this.max);
    this.aoe = new Float32Array(this.max);
    this.sx = new Float32Array(this.max);
    this.sy = new Float32Array(this.max);
    this.sz = new Float32Array(this.max);
    this.cx = new Float32Array(this.max);
    this.cy = new Float32Array(this.max);
    this.cz = new Float32Array(this.max);
    this.cursor = 0;

    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < this.max; i++) {
      this.outerMesh.setMatrixAt(i, _dummy.matrix);
      this.coreMesh.setMatrixAt(i, _dummy.matrix);
      this.outerMesh.setColorAt(i, _color.setHex(0x00e5ff));
    }
    this.outerMesh.instanceMatrix.needsUpdate = true;
    this.coreMesh.instanceMatrix.needsUpdate = true;
    if (this.outerMesh.instanceColor) this.outerMesh.instanceColor.needsUpdate = true;
  }

  spawn(x, y, z, vx, vz, damage, aoe, colorHex, scaleArr, coreScaleArr) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;

    this.active[i] = 1;
    this.px[i] = x;
    this.py[i] = y;
    this.pz[i] = z;
    this.vx[i] = vx;
    this.vz[i] = vz;
    this.damage[i] = damage;
    this.aoe[i] = aoe;
    this.sx[i] = scaleArr[0];
    this.sy[i] = scaleArr[1];
    this.sz[i] = scaleArr[2];
    const cs = coreScaleArr || [scaleArr[0] * 0.48, scaleArr[1] * 0.48, scaleArr[2] * 0.72];
    this.cx[i] = cs[0];
    this.cy[i] = cs[1];
    this.cz[i] = cs[2];

    this.outerMesh.setColorAt(i, _color.setHex(colorHex));
    if (this.outerMesh.instanceColor) this.outerMesh.instanceColor.needsUpdate = true;
  }

  kill(i) {
    this.active[i] = 0;
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    this.outerMesh.setMatrixAt(i, _dummy.matrix);
    this.coreMesh.setMatrixAt(i, _dummy.matrix);
  }

  clear() {
    this.active.fill(0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < this.max; i++) {
      this.outerMesh.setMatrixAt(i, _dummy.matrix);
      this.coreMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.outerMesh.instanceMatrix.needsUpdate = true;
    this.coreMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (!this.active[i]) continue;
      this.px[i] += this.vx[i] * dt;
      this.pz[i] += this.vz[i] * dt;

      if (this.pz[i] < GAME_CONSTANTS.SPAWN_Z - 6 || Math.abs(this.px[i]) > GAME_CONSTANTS.ROAD_HALF + 2) {
        this.kill(i);
        continue;
      }

      const yaw = Math.atan2(-this.vx[i], -this.vz[i]);

      _dummy.position.set(this.px[i], this.py[i], this.pz[i]);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(this.sx[i], this.sy[i], this.sz[i]);
      _dummy.updateMatrix();
      this.outerMesh.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(this.px[i], this.py[i] + 0.05, this.pz[i] - 0.12);
      _dummy.scale.set(this.cx[i], this.cy[i], this.cz[i]);
      _dummy.updateMatrix();
      this.coreMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.outerMesh.instanceMatrix.needsUpdate = true;
    this.coreMesh.instanceMatrix.needsUpdate = true;
  }
}

// ============================================================================
// 3. ARTICULATED INSTANCED SQUAD MANAGER
//    - Campaign: UNCAPPED troop count (up to 160 visually rendered + full DPS scaling!)
//    - Endless:  STRICT 60-troop cap + overflow -> Veteran Power promotion
// ============================================================================
export class SquadManager {
  constructor(scene, sharedGeos) {
    this.scene = scene;
    this.maxRenderCap = GAME_CONSTANTS.CAMPAIGN_VISUAL_RENDER_CAP;
    this.cap = Infinity; // Infinity in Campaign, 60 in Endless
    this.count = 8;

    this.x = 0;
    this.targetX = 0;
    this.velX = 0;

    this.weaponId = 0;
    this.fireRateMult = 1.0;
    this.damageMult = 1.0;
    this.overflowPower = 1.0;
    this.heroTimer = 0;
    this.fireAccumulator = 0;
    this.shootIndex = 0;
    this.elapsed = 0;
    this.hitFlash = 0;

    // Precomputed phyllotaxis crowd formation offsets for up to 160 soldiers
    this.offsetsX = new Float32Array(this.maxRenderCap);
    this.offsetsZ = new Float32Array(this.maxRenderCap);
    this.curX = new Float32Array(this.maxRenderCap);
    this.curZ = new Float32Array(this.maxRenderCap);
    this.phase = new Float32Array(this.maxRenderCap);
    this.recoil = new Float32Array(this.maxRenderCap);
    this.spawnPop = new Float32Array(this.maxRenderCap);
    this.muzzleFlash = new Float32Array(this.maxRenderCap);

    const goldenAngle = 2.399963229728653;
    for (let i = 0; i < this.maxRenderCap; i++) {
      const r = i === 0 ? 0 : 0.44 * Math.sqrt(i);
      const theta = i * goldenAngle;
      this.offsetsX[i] = Math.cos(theta) * r * 1.04;
      this.offsetsZ[i] = Math.sin(theta) * r * 0.90;
      this.phase[i] = Math.random() * Math.PI * 2;
      this.spawnPop[i] = 1.0;
    }

    // Detailed tactile materials
    this.helmetMat = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.22, metalness: 0.18 });
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xffd2a6, roughness: 0.62 });
    this.torsoMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.52 });
    this.packMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.2 });
    this.legsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.68 });
    this.gunMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.7 });
    this.muzzleMat = new THREE.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: 0.95 });
    this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.24, depthWrite: false });

    this.helmets = this._makeInstanced(sharedGeos.helmetGeo, this.helmetMat, true);
    this.heads = this._makeInstanced(sharedGeos.headGeo, this.headMat, false);
    this.torsos = this._makeInstanced(sharedGeos.torsoGeo, this.torsoMat, true);
    this.packs = this._makeInstanced(sharedGeos.packGeo, this.packMat, false);
    this.legsL = this._makeInstanced(sharedGeos.legLGeo, this.legsMat, true);
    this.legsR = this._makeInstanced(sharedGeos.legRGeo, this.legsMat, true);
    this.guns = this._makeInstanced(sharedGeos.gunGeo, this.gunMat, false);
    this.muzzles = this._makeInstanced(sharedGeos.muzzleGeo, this.muzzleMat, false);
    this.shadows = this._makeInstanced(sharedGeos.shadowDiscGeo, this.shadowMat, false);

    this.heroMesh = this._buildHeroMesh();
    this.heroMesh.visible = false;
    scene.add(this.heroMesh);
    this.heroFireTimer = 0;
  }

  _makeInstanced(geo, mat, castShadow) {
    const m = new THREE.InstancedMesh(geo, mat, this.maxRenderCap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = castShadow;
    m.receiveShadow = false;
    m.frustumCulled = false;
    this.scene.add(m);
    return m;
  }

  _buildHeroMesh() {
    const g = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.75,
    });
    const glow = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.95,
    });
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.42), armor);
    legL.position.set(-0.22, 0.36, 0);
    legL.castShadow = true;
    const legR = legL.clone();
    legR.position.x = 0.22;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.94, 0.64), armor);
    torso.position.y = 1.16;
    torso.castShadow = true;
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), armor);
    helm.position.y = 1.88;
    helm.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.3), glow);
    visor.position.set(0, 1.88, -0.3);
    const cannonL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.0, 8), glow);
    cannonL.rotation.x = Math.PI / 2;
    cannonL.position.set(-0.64, 1.26, -0.48);
    const cannonR = cannonL.clone();
    cannonR.position.x = 0.64;
    g.add(legL, legR, torso, helm, visor, cannonL, cannonR);
    return g;
  }

  reset(startCount, cap, baseDamageMult, baseFireRateMult) {
    this.cap = cap; // Infinity for uncapped Campaign, 60 for Endless
    this.count = Math.max(1, Math.min(this.cap, startCount));
    this.x = 0;
    this.targetX = 0;
    this.velX = 0;
    this.weaponId = 0;
    this.damageMult = baseDamageMult;
    this.fireRateMult = baseFireRateMult;
    this.overflowPower = 1.0;
    this.heroTimer = 0;
    this.heroMesh.visible = false;
    this.fireAccumulator = 0;
    this.hitFlash = 0;
    this._syncWeaponAppearance();
    this._syncHelmetTierColor();

    for (let i = 0; i < this.maxRenderCap; i++) {
      this.curX[i] = this.offsetsX[i];
      this.curZ[i] = GAME_CONSTANTS.PLAYER_Z + this.offsetsZ[i];
      this.recoil[i] = 0;
      this.spawnPop[i] = 1.0;
      this.muzzleFlash[i] = 0;
    }
    this._updateMatrices(0);
  }

  getVisibleCount() {
    return Math.min(this.count, this.maxRenderCap);
  }

  getTotalPowerMult() {
    return this.damageMult * this.overflowPower;
  }

  getCrowdRadius() {
    const vis = this.getVisibleCount();
    if (vis <= 1) return 0.55;
    return Math.min(4.15, 0.48 * Math.sqrt(vis) + 0.35);
  }

  setTargetX(nx) {
    const radius = this.getCrowdRadius() * 0.56;
    const limit = Math.max(1.15, GAME_CONSTANTS.ROAD_HALF - 0.6 - radius);
    this.targetX = Math.max(-limit, Math.min(limit, nx));
  }

  addTroops(delta) {
    const before = this.count;
    const raw = before + delta;

    if (delta > 0) {
      if (Number.isFinite(this.cap) && raw > this.cap) {
        const added = Math.max(0, this.cap - before);
        const overflow = raw - this.cap;
        this.count = this.cap;
        this._initNewRecruits(before, this.count);
        const powerGain = overflow * 0.032;
        this.overflowPower = Math.min(6.0, this.overflowPower + powerGain);
        this._syncHelmetTierColor();
        return { added, overflow, powerGained: powerGain };
      }
      this.count = Math.round(raw);
      this._initNewRecruits(before, this.count);
      this._syncHelmetTierColor();
      return { added: this.count - before, overflow: 0, powerGained: 0 };
    } else {
      this.count = Math.max(0, Math.round(raw));
      this.hitFlash = 0.14;
      return { added: this.count - before, overflow: 0, powerGained: 0 };
    }
  }

  _initNewRecruits(fromIdx, toIdx) {
    const start = Math.max(0, fromIdx);
    const end = Math.min(this.maxRenderCap, toIdx);
    for (let i = start; i < end; i++) {
      this.curX[i] = this.x + this.offsetsX[i];
      this.curZ[i] = GAME_CONSTANTS.PLAYER_Z + this.offsetsZ[i];
      this.spawnPop[i] = 0.01; // triggers crisp spring bounce-in!
    }
  }

  multiplyTroops(factor) {
    const target = Math.round(this.count * factor);
    return this.addTroops(target - this.count);
  }

  upgradeWeapon(targetWeaponId = null) {
    const nextId = targetWeaponId !== null ? Math.max(this.weaponId, targetWeaponId) : this.weaponId + 1;
    if (nextId < WEAPONS.length && nextId > this.weaponId) {
      this.weaponId = nextId;
      this._syncWeaponAppearance();
      return { upgraded: true, weapon: WEAPONS[this.weaponId] };
    }
    this.overflowPower = Math.min(6.0, this.overflowPower + 0.2);
    this.fireRateMult = Math.min(3.0, this.fireRateMult + 0.07);
    this._syncHelmetTierColor();
    return { upgraded: false, weapon: WEAPONS[this.weaponId] };
  }

  boostFireRate(amount) {
    this.fireRateMult = Math.min(3.0, this.fireRateMult + amount);
  }

  boostPower(amount) {
    this.overflowPower = Math.min(6.0, this.overflowPower + amount);
    this._syncHelmetTierColor();
  }

  activateHero(duration = 20) {
    this.heroTimer = Math.max(this.heroTimer, duration);
    this.heroMesh.visible = true;
  }

  _syncWeaponAppearance() {
    const w = WEAPONS[this.weaponId];
    this.gunMat.color.setHex(w.gunColor);
    this.gunMat.emissive.setHex(w.accentColor);
    this.gunMat.emissiveIntensity = this.weaponId === 0 ? 0.12 : 0.38;
    this.muzzleMat.color.setHex(w.color);
  }

  _syncHelmetTierColor() {
    if (this.overflowPower >= 2.2 || this.count >= 160) {
      this.helmetMat.color.setHex(0xfacc15);
      this.helmetMat.emissive.setHex(0xd97706);
      this.helmetMat.emissiveIntensity = 0.25;
    } else if (this.overflowPower >= 1.35 || this.count >= 90) {
      this.helmetMat.color.setHex(0x22d3ee);
      this.helmetMat.emissive.setHex(0x0284c7);
      this.helmetMat.emissiveIntensity = 0.22;
    } else {
      this.helmetMat.color.setHex(0x29b6f6);
      this.helmetMat.emissive.setHex(0x0369a1);
      this.helmetMat.emissiveIntensity = 0.1;
    }
  }

  update(dt, isPlaying, bulletPool, sound) {
    this.elapsed += dt;
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      this.torsoMat.emissive.setHex(this.hitFlash > 0 ? 0xef4444 : 0x000000);
      this.torsoMat.emissiveIntensity = this.hitFlash > 0 ? 0.7 : 0;
    }

    const prevX = this.x;
    const radius = this.getCrowdRadius() * 0.56;
    const limit = Math.max(1.15, GAME_CONSTANTS.ROAD_HALF - 0.6 - radius);
    this.targetX = Math.max(-limit, Math.min(limit, this.targetX));
    this.x += (this.targetX - this.x) * Math.min(1, dt * 16);
    this.velX = (this.x - prevX) / Math.max(0.001, dt);

    // Update Heavy Mech Hero companion
    if (this.heroTimer > 0 && isPlaying) {
      this.heroTimer -= dt;
      if (this.heroTimer <= 0) {
        this.heroMesh.visible = false;
      } else {
        const frontZ = GAME_CONSTANTS.PLAYER_Z - this.getCrowdRadius() - 0.7;
        this.heroMesh.position.set(this.x, Math.abs(Math.sin(this.elapsed * 9)) * 0.14, frontZ);
        this.heroMesh.rotation.z = -this.velX * 0.016;
        this.heroFireTimer += dt * 7.2;
        while (this.heroFireTimer >= 1) {
          this.heroFireTimer -= 1;
          const dmg = 3.2 * this.getTotalPowerMult();
          bulletPool.spawn(this.x - 0.56, 1.24, frontZ - 0.9, 0, -76, dmg, 1.4, 0xffd000, [0.44, 0.44, 2.3], [0.22, 0.22, 1.65]);
          bulletPool.spawn(this.x + 0.56, 1.24, frontZ - 0.9, 0, -76, dmg, 1.4, 0xffd000, [0.44, 0.44, 2.3], [0.22, 0.22, 1.65]);
        }
      }
    }

    // Auto-fire bullet stream with vibrant visibility & muzzle flashes
    if (isPlaying && this.count > 0) {
      const weapon = WEAPONS[this.weaponId];
      const visCount = this.getVisibleCount();
      const rawShotsPerSec = this.count * weapon.fireRate * this.fireRateMult;
      const visualShotsPerSec = Math.min(54, Math.max(5.5, Math.sqrt(this.count) * weapon.fireRate * this.fireRateMult * 2.4));
      const dpsConsolidation = rawShotsPerSec / Math.max(1, visualShotsPerSec);
      const perBoltDamage = (weapon.damage * this.getTotalPowerMult() * dpsConsolidation) / weapon.boltsPerShot;

      this.fireAccumulator += visualShotsPerSec * dt;
      let firedThisFrame = false;
      while (this.fireAccumulator >= 1) {
        this.fireAccumulator -= 1;
        const shooterIdx = this.shootIndex % Math.max(1, visCount);
        this.shootIndex = (this.shootIndex + 1) % Math.max(1, visCount);
        this.recoil[shooterIdx] = 1.0;
        this.muzzleFlash[shooterIdx] = 0.085;

        const sx = this.curX[shooterIdx] + 0.22;
        const sz = this.curZ[shooterIdx] - 0.95;
        for (let b = 0; b < weapon.boltsPerShot; b++) {
          const fan = weapon.boltsPerShot > 1 ? (b - (weapon.boltsPerShot - 1) / 2) * 2.3 : 0;
          const vx = fan + (Math.random() - 0.5) * weapon.spread * 26;
          bulletPool.spawn(
            sx + (Math.random() - 0.5) * 0.14,
            0.94,
            sz,
            vx,
            -weapon.projectileSpeed,
            perBoltDamage,
            weapon.aoeRadius,
            weapon.color,
            weapon.scale,
            weapon.coreScale
          );
        }
        firedThisFrame = true;
      }
      if (firedThisFrame) {
        sound.playShot(this.weaponId, this.count);
      }
    }

    this._updateMatrices(dt);
  }

  _updateMatrices(dt) {
    const lean = Math.max(-0.24, Math.min(0.24, -this.velX * 0.014));
    const visCount = this.getVisibleCount();

    for (let i = 0; i < this.maxRenderCap; i++) {
      if (i >= visCount) {
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.helmets.setMatrixAt(i, _dummy.matrix);
        this.heads.setMatrixAt(i, _dummy.matrix);
        this.torsos.setMatrixAt(i, _dummy.matrix);
        this.packs.setMatrixAt(i, _dummy.matrix);
        this.legsL.setMatrixAt(i, _dummy.matrix);
        this.legsR.setMatrixAt(i, _dummy.matrix);
        this.guns.setMatrixAt(i, _dummy.matrix);
        this.muzzles.setMatrixAt(i, _dummy.matrix);
        this.shadows.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const desiredX = this.x + this.offsetsX[i];
      const desiredZ = GAME_CONSTANTS.PLAYER_Z + this.offsetsZ[i];
      const followRate = Math.min(1, dt * (16 - Math.min(7, i * 0.05)));
      if (dt > 0) {
        this.curX[i] += (desiredX - this.curX[i]) * followRate;
        this.curZ[i] += (desiredZ - this.curZ[i]) * Math.min(1, dt * 13);
      } else {
        this.curX[i] = desiredX;
        this.curZ[i] = desiredZ;
      }

      // Recruit pop-in spring animation (overshoots slightly to 1.18 then settles at 1.0)
      let popScale = 1.0;
      if (this.spawnPop[i] < 1.0) {
        this.spawnPop[i] = Math.min(1.0, this.spawnPop[i] + dt * 4.4);
        const t = this.spawnPop[i];
        popScale = t < 0.7 ? 0.25 + (t / 0.7) * 0.93 : 1.18 - ((t - 0.7) / 0.3) * 0.18;
      }

      if (this.recoil[i] > 0) this.recoil[i] = Math.max(0, this.recoil[i] - dt * 14);
      if (this.muzzleFlash[i] > 0) this.muzzleFlash[i] = Math.max(0, this.muzzleFlash[i] - dt);

      // Articulated running stride cycle
      const stride = Math.sin(this.elapsed * 14.5 + this.phase[i]);
      const bobY = Math.abs(stride) * 0.12 * popScale;
      const hipTwist = stride * 0.10;
      const swayZ = stride * 0.055 + lean;
      const recoilKick = this.recoil[i] * 0.11;

      const cx = this.curX[i];
      const cz = this.curZ[i];

      // Upper body (helmet, head, torso, pack)
      _dummy.position.set(cx, bobY, cz + recoilKick);
      _dummy.rotation.set(-recoilKick * 0.45 + 0.06, hipTwist, swayZ);
      _dummy.scale.set(popScale, popScale, popScale);
      _dummy.updateMatrix();
      this.helmets.setMatrixAt(i, _dummy.matrix);
      this.heads.setMatrixAt(i, _dummy.matrix);
      this.torsos.setMatrixAt(i, _dummy.matrix);
      this.packs.setMatrixAt(i, _dummy.matrix);

      // Gun kicks back slightly more crisply on shots
      _dummy.position.set(cx, bobY, cz + recoilKick * 1.6);
      _dummy.rotation.set(recoilKick * 0.35, hipTwist, swayZ);
      _dummy.updateMatrix();
      this.guns.setMatrixAt(i, _dummy.matrix);

      // Articulated Left & Right Legs striding in opposite phase!
      const legSwing = stride * 0.72;
      _dummy.position.set(cx - 0.11 * popScale, 0.52 * popScale + bobY * 0.5, cz);
      _dummy.rotation.set(legSwing, 0, lean * 0.5);
      _dummy.scale.set(popScale, popScale, popScale);
      _dummy.updateMatrix();
      this.legsL.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(cx + 0.11 * popScale, 0.52 * popScale + bobY * 0.5, cz);
      _dummy.rotation.set(-legSwing, 0, lean * 0.5);
      _dummy.updateMatrix();
      this.legsR.setMatrixAt(i, _dummy.matrix);

      // Bright Muzzle Flash at rifle tip
      if (this.muzzleFlash[i] > 0) {
        const ms = (0.7 + Math.random() * 0.6) * (this.muzzleFlash[i] / 0.085);
        _dummy.position.set(cx + 0.24, 0.86 + bobY, cz - 1.05);
        _dummy.rotation.set(this.elapsed * 20, this.elapsed * 18, i);
        _dummy.scale.set(ms, ms, ms * 1.4);
      } else {
        _dummy.scale.set(0, 0, 0);
      }
      _dummy.updateMatrix();
      this.muzzles.setMatrixAt(i, _dummy.matrix);

      // Grounded Contact Shadow
      _dummy.position.set(cx, 0.03, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(popScale, 1, popScale);
      _dummy.updateMatrix();
      this.shadows.setMatrixAt(i, _dummy.matrix);
    }

    this.helmets.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
    this.torsos.instanceMatrix.needsUpdate = true;
    this.packs.instanceMatrix.needsUpdate = true;
    this.legsL.instanceMatrix.needsUpdate = true;
    this.legsR.instanceMatrix.needsUpdate = true;
    this.guns.instanceMatrix.needsUpdate = true;
    this.muzzles.instanceMatrix.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
  }
}

// ============================================================================
// 4. SHOOTABLE ENERGY GATE MANAGER
// ============================================================================
export class GateManager {
  constructor(scene) {
    this.scene = scene;
    this.gates = [];
    this.pairCounter = 1;
  }

  nextPairId() {
    return this.pairCounter++;
  }

  spawnGate({ x, z, width = 4.9, type = 'add', value = 10, hpPerStep = 5, pairId = 0 }) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const isSpecial = type === 'rate' || type === 'power';
    const isGood = isSpecial || (type === 'mul' ? value >= 2 : value >= 0);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 192;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    const panelMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.36, 2.75), panelMat);
    panel.position.set(0, 1.55, 0);

    const frameColor = isSpecial ? 0xf59e0b : isGood ? 0x0284c7 : 0xdc2626;
    const frameMat = new THREE.MeshStandardMaterial({
      color: frameColor,
      emissive: frameColor,
      emissiveIntensity: 0.25,
      roughness: 0.32,
      metalness: 0.45,
    });

    const postGeo = new THREE.BoxGeometry(0.28, 3.05, 0.32);
    const postL = new THREE.Mesh(postGeo, frameMat);
    postL.position.set(-(width / 2 - 0.14), 1.52, 0);
    postL.castShadow = true;
    const postR = postL.clone();
    postR.position.x = width / 2 - 0.14;

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.26, 0.36), frameMat);
    topBar.position.set(0, 3.0, 0);
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.72), frameMat);
    footL.position.set(-(width / 2 - 0.14), 0.12, 0);
    const footR = footL.clone();
    footR.position.x = width / 2 - 0.14;

    group.add(panel, postL, postR, topBar, footL, footR);
    this.scene.add(group);

    const gate = {
      group,
      panel,
      canvas,
      tex,
      frameMat,
      x,
      z,
      width,
      type,
      value,
      hpPerStep: Math.max(2, hpPerStep),
      dmgAccum: 0,
      pairId,
      hitPulse: 0,
      consumed: false,
      isGood,
      isSpecial,
    };
    this._redrawGate(gate);
    this.gates.push(gate);
    return gate;
  }

  _redrawGate(gate) {
    let label = '';
    let subLabel = '';
    if (gate.type === 'add') {
      label = gate.value >= 0 ? `+${gate.value}` : `${gate.value}`;
    } else if (gate.type === 'mul') {
      label = gate.value >= 2 ? `×${gate.value}` : `÷2`;
    } else if (gate.type === 'rate') {
      subLabel = 'FIRE RATE';
      label = `+${gate.value}%`;
    } else if (gate.type === 'power') {
      subLabel = 'FIREPOWER';
      label = `+${gate.value}%`;
    }

    gate.isGood = gate.isSpecial || (gate.type === 'mul' ? gate.value >= 2 : gate.value >= 0);
    const frameHex = gate.isSpecial ? 0xf59e0b : gate.isGood ? 0x0ea5e9 : 0xef4444;
    gate.frameMat.color.setHex(frameHex);
    gate.frameMat.emissive.setHex(frameHex);

    drawGateCanvas(gate.canvas, label, subLabel, gate.isGood, gate.isSpecial);
    gate.tex.needsUpdate = true;
  }

  hitGate(gate, damage, sound, particles) {
    if (gate.consumed) return;
    gate.hitPulse = 1.0;
    gate.dmgAccum += damage;

    if (gate.dmgAccum < gate.hpPerStep) {
      sound.playGateTick(gate.isGood);
      return;
    }

    const steps = Math.floor(gate.dmgAccum / gate.hpPerStep);
    gate.dmgAccum -= steps * gate.hpPerStep;
    const wasGood = gate.isGood;

    if (gate.type === 'add') {
      gate.value = Math.min(90, gate.value + steps);
    } else if (gate.type === 'mul') {
      if (gate.value < 2) {
        gate.value = 2;
      } else if (gate.value < 3 && steps >= 3) {
        gate.value = 3;
      }
    } else if (gate.type === 'rate' || gate.type === 'power') {
      gate.value = Math.min(75, gate.value + steps * 2);
    }

    this._redrawGate(gate);
    if (!wasGood && gate.isGood) {
      sound.playGateFlip();
      particles.burst(gate.x, 1.6, gate.z, 0x38bdf8, 18, 9, 1.25, 10);
    } else {
      sound.playGateTick(gate.isGood);
    }
  }

  consumePair(pairId) {
    if (!pairId) return;
    for (const g of this.gates) {
      if (g.pairId === pairId) {
        g.consumed = true;
      }
    }
  }

  clear() {
    for (const g of this.gates) {
      this.scene.remove(g.group);
      g.tex.dispose();
    }
    this.gates.length = 0;
  }

  update(dt, scrollSpeed) {
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const g = this.gates[i];
      g.z += scrollSpeed * dt;
      g.group.position.z = g.z;

      if (g.hitPulse > 0) {
        g.hitPulse = Math.max(0, g.hitPulse - dt * 8);
        const s = 1 + g.hitPulse * 0.085;
        g.group.scale.set(s, 1 + g.hitPulse * 0.07, 1);
      } else {
        g.group.scale.set(1, 1, 1);
      }

      if (g.consumed || g.z > GAME_CONSTANTS.DESPAWN_Z) {
        this.scene.remove(g.group);
        g.tex.dispose();
        this.gates.splice(i, 1);
      }
    }
  }
}

// ============================================================================
// 5. WOODEN & EXPLOSIVE BARREL MANAGER
// ============================================================================
export class BarrelManager {
  constructor(scene, sharedGeos) {
    this.scene = scene;
    this.sharedGeos = sharedGeos;
    this.barrels = [];
    this.elapsed = 0;
  }

  spawnBarrel({ x, z, hp, rewardType = 'troops', rewardValue = 4, speedMult = 1.0 }) {
    const isExplosive = rewardType === 'explosive';
    const obj = createBarrelObject(this.sharedGeos, isExplosive, rewardType, rewardValue);
    obj.group.position.set(x, 0, z);
    this.scene.add(obj.group);

    const roundedHp = Math.max(1, Math.round(hp));
    drawBarrelHpCanvas(obj.hpCanvas, String(roundedHp), isExplosive);
    obj.hpTex.needsUpdate = true;

    const barrel = {
      ...obj,
      x,
      z,
      hp: roundedHp,
      maxHp: roundedHp,
      lastShownHp: roundedHp,
      rewardType,
      rewardValue,
      isExplosive,
      speedMult,
      hitFlash: 0,
      wobble: 0,
      destroyed: false,
      radius: 1.05,
    };
    this.barrels.push(barrel);
    return barrel;
  }

  hitBarrel(barrel, damage) {
    if (barrel.destroyed) return false;
    barrel.hp -= damage;
    barrel.hitFlash = 0.12;
    barrel.wobble = (Math.random() > 0.5 ? 1 : -1) * 0.18;
    const shown = Math.max(0, Math.ceil(barrel.hp));
    if (shown !== barrel.lastShownHp) {
      barrel.lastShownHp = shown;
      drawBarrelHpCanvas(barrel.hpCanvas, String(shown), barrel.isExplosive);
      barrel.hpTex.needsUpdate = true;
    }
    if (barrel.hp <= 0) {
      barrel.destroyed = true;
      return true;
    }
    return false;
  }

  clear() {
    for (const b of this.barrels) {
      this.scene.remove(b.group);
      b.hpTex.dispose();
    }
    this.barrels.length = 0;
  }

  update(dt, scrollSpeed) {
    this.elapsed += dt;
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      if (b.destroyed || b.z > GAME_CONSTANTS.DESPAWN_Z) {
        this.scene.remove(b.group);
        b.hpTex.dispose();
        this.barrels.splice(i, 1);
        continue;
      }

      b.z += scrollSpeed * b.speedMult * dt;
      b.group.position.z = b.z;
      b.rewardMesh.rotation.y = this.elapsed * 2.3 + i;
      b.rewardMesh.position.y = 1.72 + Math.sin(this.elapsed * 4.8 + i) * 0.1;

      if (Math.abs(b.wobble) > 0.002) {
        b.wobble *= Math.max(0, 1 - dt * 14);
        b.mesh.rotation.z = b.wobble;
      } else {
        b.mesh.rotation.z = 0;
      }

      if (b.hitFlash > 0) {
        b.hitFlash = Math.max(0, b.hitFlash - dt);
        const squash = 1 + b.hitFlash * 0.9;
        b.mesh.scale.set(squash, 1 - b.hitFlash * 0.4, squash);
        b.mat.emissive.setHex(0xffffff);
        b.mat.emissiveIntensity = b.hitFlash * 4.5;
      } else {
        b.mesh.scale.set(1, 1, 1);
        b.mat.emissiveIntensity = 0;
      }
    }
  }
}

// ============================================================================
// 6. DETAILED ARTICULATED ZOMBIE HORDE MANAGER
// ============================================================================
const ZOMBIE_TYPES = {
  walker:   { hp: 13, speed: 4.8, scale: 1.04, skin: 0x65a30d, shirt: 0x854d0e, hat: 0x713f12, dmg: 1, coins: 4,  hasHat: true },
  runner:   { hp: 9,  speed: 8.8, scale: 0.94, skin: 0x84cc16, shirt: 0xb91c1c, hat: 0x000000, dmg: 1, coins: 5,  hasHat: false },
  brute:    { hp: 54, speed: 3.5, scale: 1.54, skin: 0x3f6212, shirt: 0x334155, hat: 0x1e293b, dmg: 3, coins: 12, hasHat: true },
  exploder: { hp: 20, speed: 5.8, scale: 1.14, skin: 0xa3e635, shirt: 0xea580c, hat: 0xfacc15, dmg: 2, coins: 10, hasHat: true },
};

export class ZombieManager {
  constructor(scene, sharedGeos) {
    this.scene = scene;
    this.max = GAME_CONSTANTS.MAX_ZOMBIES;
    this.elapsed = 0;

    this.headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.54 });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    this.torsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    this.armsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58 });
    this.legsMat = new THREE.MeshStandardMaterial({ color: 0x273244, roughness: 0.78 });
    this.hatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    this.tankMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.26, depthWrite: false });

    this.heads = this._makeInstanced(sharedGeos.zHeadGeo, this.headMat, true);
    this.eyes = this._makeInstanced(sharedGeos.zEyesGeo, this.eyeMat, false);
    this.torsos = this._makeInstanced(sharedGeos.zTorsoGeo, this.torsoMat, true);
    this.armsL = this._makeInstanced(sharedGeos.zArmLGeo, this.armsMat, false);
    this.armsR = this._makeInstanced(sharedGeos.zArmRGeo, this.armsMat, false);
    this.legsL = this._makeInstanced(sharedGeos.zLegLGeo, this.legsMat, true);
    this.legsR = this._makeInstanced(sharedGeos.zLegRGeo, this.legsMat, true);
    this.hats = this._makeInstanced(sharedGeos.zHatGeo, this.hatMat, false);
    this.tanks = this._makeInstanced(sharedGeos.zTankGeo, this.tankMat, false);
    this.shadows = this._makeInstanced(sharedGeos.shadowDiscGeo, this.shadowMat, false);

    this.active = new Uint8Array(this.max);
    this.px = new Float32Array(this.max);
    this.pz = new Float32Array(this.max);
    this.hp = new Float32Array(this.max);
    this.maxHp = new Float32Array(this.max);
    this.speed = new Float32Array(this.max);
    this.scale = new Float32Array(this.max);
    this.phase = new Float32Array(this.max);
    this.flash = new Float32Array(this.max);
    this.flinch = new Float32Array(this.max);
    this.typeIdx = new Uint8Array(this.max);
    this.dmg = new Uint8Array(this.max);
    this.coins = new Uint8Array(this.max);
    this.hasHat = new Uint8Array(this.max);
    this.skinHex = new Uint32Array(this.max);
    this.shirtHex = new Uint32Array(this.max);
    this.hatHex = new Uint32Array(this.max);

    this.activeCount = 0;

    // Pre-init instanceColor buffers before first render
    _color.setHex(0x65a30d);
    for (let i = 0; i < this.max; i++) {
      this.heads.setColorAt(i, _color);
      this.armsL.setColorAt(i, _color);
      this.armsR.setColorAt(i, _color);
      this.torsos.setColorAt(i, _color);
      this.hats.setColorAt(i, _color);
    }
    this._flagColorDirty();
    this.clear();
  }

  _makeInstanced(geo, mat, castShadow) {
    const m = new THREE.InstancedMesh(geo, mat, this.max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = castShadow;
    m.frustumCulled = false;
    this.scene.add(m);
    return m;
  }

  _flagColorDirty() {
    if (this.heads.instanceColor) this.heads.instanceColor.needsUpdate = true;
    if (this.armsL.instanceColor) this.armsL.instanceColor.needsUpdate = true;
    if (this.armsR.instanceColor) this.armsR.instanceColor.needsUpdate = true;
    if (this.torsos.instanceColor) this.torsos.instanceColor.needsUpdate = true;
    if (this.hats.instanceColor) this.hats.instanceColor.needsUpdate = true;
  }

  spawn(typeName, x, z, hpScale = 1.0, speedScale = 1.0, dmgBonus = 0) {
    let slot = -1;
    for (let i = 0; i < this.max; i++) {
      if (!this.active[i]) { slot = i; break; }
    }
    if (slot === -1) return -1;

    const def = ZOMBIE_TYPES[typeName] || ZOMBIE_TYPES.walker;
    this.active[slot] = 1;
    this.px[slot] = x;
    this.pz[slot] = z;
    this.maxHp[slot] = Math.max(4, def.hp * hpScale);
    this.hp[slot] = this.maxHp[slot];
    this.speed[slot] = def.speed * speedScale * (0.9 + Math.random() * 0.24);
    this.scale[slot] = def.scale;
    this.phase[slot] = Math.random() * Math.PI * 2;
    this.flash[slot] = 0;
    this.flinch[slot] = 0;
    this.typeIdx[slot] = typeName === 'exploder' ? 3 : typeName === 'brute' ? 2 : typeName === 'runner' ? 1 : 0;
    this.dmg[slot] = Math.min(8, def.dmg + dmgBonus);
    this.coins[slot] = def.coins;
    this.hasHat[slot] = def.hasHat && Math.random() > 0.3 ? 1 : 0;
    this.skinHex[slot] = def.skin;
    this.shirtHex[slot] = def.shirt;
    this.hatHex[slot] = def.hat;

    this.heads.setColorAt(slot, _color.setHex(def.skin));
    this.armsL.setColorAt(slot, _color.setHex(def.skin));
    this.armsR.setColorAt(slot, _color.setHex(def.skin));
    this.torsos.setColorAt(slot, _color.setHex(def.shirt));
    this.hats.setColorAt(slot, _color.setHex(def.hat));
    this._flagColorDirty();

    this.activeCount++;
    return slot;
  }

  spawnPack(
    centerX,
    centerZ,
    count,
    hpScale,
    mix = { walker: 0.7, runner: 0.17, brute: 0.08, exploder: 0.05 },
    speedScale = 1.0,
    dmgBonus = 0
  ) {
    const spreadX = Math.min(4.0, 0.75 + Math.sqrt(count) * 0.58);
    const spreadZ = Math.min(7.5, 0.95 + Math.sqrt(count) * 0.92);
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      let type = 'walker';
      if (r < mix.exploder) type = 'exploder';
      else if (r < mix.exploder + mix.brute) type = 'brute';
      else if (r < mix.exploder + mix.brute + mix.runner) type = 'runner';

      const ox = Math.max(-GAME_CONSTANTS.ROAD_HALF + 0.85, Math.min(GAME_CONSTANTS.ROAD_HALF - 0.85, centerX + (Math.random() - 0.5) * spreadX * 2));
      const oz = centerZ + (Math.random() - 0.5) * spreadZ * 2;
      this.spawn(type, ox, oz, hpScale, speedScale, dmgBonus);
    }
  }

  damage(slot, amount) {
    if (!this.active[slot]) return null;
    this.hp[slot] -= amount;
    this.flash[slot] = 0.085;
    this.flinch[slot] = 1.0;
    // Visceral bullet knockback!
    this.pz[slot] -= this.typeIdx[slot] === 2 ? 0.12 : 0.34;
    if (this.hp[slot] <= 0) {
      const result = {
        x: this.px[slot],
        z: this.pz[slot],
        coins: this.coins[slot],
        isExploder: this.typeIdx[slot] === 3,
        isBrute: this.typeIdx[slot] === 2,
        skin: this.skinHex[slot],
      };
      this.kill(slot);
      return result;
    }
    return null;
  }

  kill(slot) {
    if (!this.active[slot]) return;
    this.active[slot] = 0;
    this.activeCount = Math.max(0, this.activeCount - 1);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    this.heads.setMatrixAt(slot, _dummy.matrix);
    this.eyes.setMatrixAt(slot, _dummy.matrix);
    this.torsos.setMatrixAt(slot, _dummy.matrix);
    this.armsL.setMatrixAt(slot, _dummy.matrix);
    this.armsR.setMatrixAt(slot, _dummy.matrix);
    this.legsL.setMatrixAt(slot, _dummy.matrix);
    this.legsR.setMatrixAt(slot, _dummy.matrix);
    this.hats.setMatrixAt(slot, _dummy.matrix);
    this.tanks.setMatrixAt(slot, _dummy.matrix);
    this.shadows.setMatrixAt(slot, _dummy.matrix);
  }

  clear() {
    this.active.fill(0);
    this.activeCount = 0;
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < this.max; i++) {
      this.heads.setMatrixAt(i, _dummy.matrix);
      this.eyes.setMatrixAt(i, _dummy.matrix);
      this.torsos.setMatrixAt(i, _dummy.matrix);
      this.armsL.setMatrixAt(i, _dummy.matrix);
      this.armsR.setMatrixAt(i, _dummy.matrix);
      this.legsL.setMatrixAt(i, _dummy.matrix);
      this.legsR.setMatrixAt(i, _dummy.matrix);
      this.hats.setMatrixAt(i, _dummy.matrix);
      this.tanks.setMatrixAt(i, _dummy.matrix);
      this.shadows.setMatrixAt(i, _dummy.matrix);
    }
    this._flagMatrixDirty();
  }

  _flagMatrixDirty() {
    this.heads.instanceMatrix.needsUpdate = true;
    this.eyes.instanceMatrix.needsUpdate = true;
    this.torsos.instanceMatrix.needsUpdate = true;
    this.armsL.instanceMatrix.needsUpdate = true;
    this.armsR.instanceMatrix.needsUpdate = true;
    this.legsL.instanceMatrix.needsUpdate = true;
    this.legsR.instanceMatrix.needsUpdate = true;
    this.hats.instanceMatrix.needsUpdate = true;
    this.tanks.instanceMatrix.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
  }

  update(dt, scrollSpeed, squadX) {
    this.elapsed += dt;
    let colorChanged = false;

    for (let i = 0; i < this.max; i++) {
      if (!this.active[i]) continue;

      this.pz[i] += (scrollSpeed * 0.44 + this.speed[i]) * dt;

      // Aggressive homing toward squad as they get close
      if (this.pz[i] > -28 && this.pz[i] < 2.2) {
        const dx = squadX - this.px[i];
        const steer = this.typeIdx[i] === 1 ? 3.4 : 2.5;
        this.px[i] += Math.sign(dx) * Math.min(Math.abs(dx), steer * dt);
      }

      if (this.pz[i] > GAME_CONSTANTS.DESPAWN_Z) {
        this.kill(i);
        continue;
      }

      if (this.flinch[i] > 0) this.flinch[i] = Math.max(0, this.flinch[i] - dt * 10);

      if (this.flash[i] > 0) {
        this.flash[i] -= dt;
        if (this.flash[i] > 0) {
          this.heads.setColorAt(i, _color.setHex(0xffffff));
          this.torsos.setColorAt(i, _color.setHex(0xffffff));
          colorChanged = true;
        } else {
          this.heads.setColorAt(i, _color.setHex(this.skinHex[i]));
          this.torsos.setColorAt(i, _color.setHex(this.shirtHex[i]));
          colorChanged = true;
        }
      }

      const isRunner = this.typeIdx[i] === 1;
      const isBrute = this.typeIdx[i] === 2;
      const cadence = isRunner ? 15.5 : isBrute ? 7.2 : 10.2;
      const stride = Math.sin(this.elapsed * cadence + this.phase[i]);
      const s = this.scale[i];
      const zx = this.px[i];
      const zz = this.pz[i];
      const lungeLean = zz > -14 ? 0.22 : 0.10;
      const flinchPitch = -this.flinch[i] * 0.28;
      const bobY = Math.abs(stride) * 0.14 * s;
      const limpRoll = stride * (isRunner ? 0.11 : 0.19);

      // Head, Eyes, Torso
      _dummy.position.set(zx, bobY, zz);
      _dummy.rotation.set(lungeLean + flinchPitch, Math.sin(this.elapsed * 3 + this.phase[i]) * 0.12, limpRoll);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.heads.setMatrixAt(i, _dummy.matrix);
      this.eyes.setMatrixAt(i, _dummy.matrix);
      this.torsos.setMatrixAt(i, _dummy.matrix);

      // Hat (if present)
      if (this.hasHat[i]) {
        this.hats.setMatrixAt(i, _dummy.matrix);
      } else {
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.hats.setMatrixAt(i, _dummy.matrix);
      }

      // Radioactive Tank (Exploders only)
      if (this.typeIdx[i] === 3) {
        _dummy.position.set(zx, bobY, zz);
        _dummy.rotation.set(lungeLean + flinchPitch, 0, limpRoll);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        this.tanks.setMatrixAt(i, _dummy.matrix);
      } else {
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.tanks.setMatrixAt(i, _dummy.matrix);
      }

      // Articulated Outstretched Clawing Arms
      const armReach = -0.18 + Math.sin(this.elapsed * (cadence * 0.85) + this.phase[i]) * 0.34;
      _dummy.position.set(zx - 0.32 * s, 0.96 * s + bobY, zz + 0.06 * s);
      _dummy.rotation.set(armReach + flinchPitch, 0.12, limpRoll * 0.6);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.armsL.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(zx + 0.32 * s, 0.96 * s + bobY, zz + 0.06 * s);
      _dummy.rotation.set(-armReach + flinchPitch, -0.12, limpRoll * 0.6);
      _dummy.updateMatrix();
      this.armsR.setMatrixAt(i, _dummy.matrix);

      // Articulated Shambling / Sprinting Legs
      const legSwing = stride * (isRunner ? 0.85 : 0.62);
      _dummy.position.set(zx - 0.12 * s, 0.52 * s + bobY * 0.4, zz);
      _dummy.rotation.set(legSwing, 0, 0);
      _dummy.updateMatrix();
      this.legsL.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(zx + 0.12 * s, 0.52 * s + bobY * 0.4, zz);
      _dummy.rotation.set(-legSwing, 0, 0);
      _dummy.updateMatrix();
      this.legsR.setMatrixAt(i, _dummy.matrix);

      // Ground Contact Shadow
      _dummy.position.set(zx, 0.03, zz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(s * 1.05, 1, s * 1.05);
      _dummy.updateMatrix();
      this.shadows.setMatrixAt(i, _dummy.matrix);
    }

    this._flagMatrixDirty();
    if (colorChanged) this._flagColorDirty();
  }
}

// ============================================================================
// 7. 5-ARCHETYPE ZOMBIE BOSS MANAGER (Unique Visuals & Unique Attack Telegraphs!)
// ============================================================================
export class BossManager {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.boss = null;
    this.archetype = 'juggernaut';
    this.name = '';
    this.hp = 0;
    this.maxHp = 1;
    this.x = 0;
    this.z = -75;
    this.targetZ = -18;
    this.hitFlash = 0;
    this.elapsed = 0;
    this.slamsEnabled = true;

    // Multi-zone danger telegraph pool (up to 3 simultaneous circular or lane hazards!)
    this.hazards = [];
    this.attackState = 'idle';
    this.attackTimer = 2.6;
    this.attackCycle = 0;
    this.minionTimer = 4.2;

    this.circleRingGeo = new THREE.RingGeometry(0.25, 2.55, 28);
    this.circleRingGeo.rotateX(-Math.PI / 2);
    this.circleFillGeo = new THREE.CircleGeometry(2.55, 28);
    this.circleFillGeo.rotateX(-Math.PI / 2);
    this.laneGeo = new THREE.PlaneGeometry(5.2, 7.0);
    this.laneGeo.rotateX(-Math.PI / 2);

    this.hazardGroup = new THREE.Group();
    scene.add(this.hazardGroup);
  }

  _clearHazards() {
    while (this.hazardGroup.children.length > 0) {
      this.hazardGroup.remove(this.hazardGroup.children[0]);
    }
    this.hazards.length = 0;
  }

  _spawnCircleHazard(x, radius, colorHex, duration) {
    const ringMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const fillMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.25 });
    const ring = new THREE.Mesh(this.circleRingGeo, ringMat);
    const fill = new THREE.Mesh(this.circleFillGeo, fillMat);
    const s = radius / 2.55;
    ring.scale.set(s, 1, s);
    fill.scale.set(s * 0.15, 1, s * 0.15);
    ring.position.set(x, 0.09, GAME_CONSTANTS.PLAYER_Z);
    fill.position.set(x, 0.07, GAME_CONSTANTS.PLAYER_Z);
    this.hazardGroup.add(ring, fill);
    this.hazards.push({
      shape: 'circle',
      x,
      radius,
      colorHex,
      ring,
      fill,
      ringMat,
      fillMat,
      timer: duration,
      maxTimer: duration,
      baseScale: s,
    });
  }

  _spawnLaneHazard(side, colorHex, duration) {
    // Sweeping Cleaver / Barrage covers half the bridge (side = -1 left or +1 right)
    const x = side * 2.7;
    const fillMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(this.laneGeo, fillMat);
    mesh.position.set(x, 0.08, GAME_CONSTANTS.PLAYER_Z);
    this.hazardGroup.add(mesh);
    this.hazards.push({
      shape: 'lane',
      x,
      halfWidth: 2.6,
      colorHex,
      fill: mesh,
      fillMat,
      timer: duration,
      maxTimer: duration,
    });
  }

  spawn(bossConfig) {
    this.clear();
    this.boss = createBossMesh(bossConfig);
    this.archetype = bossConfig.archetype || 'juggernaut';
    this.name = bossConfig.name || 'MEGA BOSS';
    this.maxHp = Math.round(bossConfig.hp);
    this.hp = this.maxHp;
    this.x = 0;
    this.z = -72;
    this.targetZ = -17.5;
    this.slamsEnabled = bossConfig.slams !== false;
    this.attackState = 'idle';
    this.attackTimer = 2.4;
    this.attackCycle = 0;
    this.minionTimer = 4.0;
    this.elapsed = 0;
    this.hitFlash = 0;
    this.active = true;

    this.boss.root.position.set(this.x, 0, this.z);
    this.scene.add(this.boss.root);
  }

  damage(amount) {
    if (!this.active) return false;
    this.hp -= amount;
    this.hitFlash = 0.08;
    if (this.hp <= 0) {
      this.hp = 0;
      return true;
    }
    return false;
  }

  clear() {
    if (this.boss) {
      this.scene.remove(this.boss.root);
      this.boss = null;
    }
    this._clearHazards();
    this.active = false;
  }

  update(dt, squadX) {
    const events = { impacts: [], spawnMinions: false, minionArchetype: 'walker', breached: false };
    if (!this.active || !this.boss) return events;

    this.elapsed += dt;

    if (this.z < this.targetZ) {
      this.z = Math.min(this.targetZ, this.z + 17.5 * dt);
    } else {
      this.z += 0.92 * dt;
      if (this.z >= -1.8) events.breached = true;
    }

    this.x += (squadX * 0.62 - this.x) * Math.min(1, dt * 1.45);
    this.x = Math.max(-3.2, Math.min(3.2, this.x));

    // Articulated boss stomp + archetype idle flair
    const walk = Math.sin(this.elapsed * 5.2);
    const windingUp = this.hazards.length > 0;
    this.boss.root.position.set(this.x, Math.abs(walk) * 0.26, this.z);
    this.boss.legL.rotation.x = walk * 0.45;
    this.boss.legR.rotation.x = -walk * 0.45;
    this.boss.armL.rotation.x = windingUp ? -2.05 : -0.35 + walk * 0.28;
    this.boss.armR.rotation.x = windingUp ? -2.15 : -0.35 - walk * 0.28;

    // Pulse glowing acid sacs / cryo heart / omega reactor core
    for (const part of this.boss.extraAnimated) {
      const pulse = 1 + Math.sin(this.elapsed * 7) * 0.14;
      part.scale.setScalar(pulse);
      part.rotation.y += dt * 1.8;
    }

    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      this.boss.skinMat.emissive.setHex(0xffffff);
      this.boss.skinMat.emissiveIntensity = this.hitFlash > 0 ? 0.72 : 0;
    } else {
      this.boss.skinMat.emissiveIntensity = 0;
    }

    // Update active telegraphed hazard zones
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;
      const prog = 1 - Math.max(0, h.timer / h.maxTimer);
      if (h.shape === 'circle') {
        const s = h.baseScale * (0.18 + prog * 0.82);
        h.fill.scale.set(s, 1, s);
        h.ringMat.opacity = 0.5 + Math.sin(this.elapsed * 24) * 0.35;
      } else {
        h.fillMat.opacity = 0.18 + prog * 0.48 + Math.sin(this.elapsed * 24) * 0.12;
      }
      if (h.timer <= 0) {
        events.impacts.push({
          shape: h.shape,
          x: h.x,
          radius: h.radius || h.halfWidth,
          colorHex: h.colorHex,
        });
        if (h.ring) this.hazardGroup.remove(h.ring);
        if (h.fill) this.hazardGroup.remove(h.fill);
        this.hazards.splice(i, 1);
      }
    }

    // Archetype-specific attack launcher
    if (this.slamsEnabled && this.z >= this.targetZ - 2) {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0 && this.hazards.length === 0) {
        this.attackCycle++;
        const clampedX = Math.max(-3.6, Math.min(3.6, squadX));

        if (this.archetype === 'juggernaut') {
          this._spawnCircleHazard(clampedX, 2.75, 0xff2a55, 1.35);
          this.attackTimer = 3.2;
        } else if (this.archetype === 'spitter') {
          // Dual toxic acid globs! Leave a safe dodging gap
          const sideA = clampedX;
          const sideB = clampedX > 0 ? -3.1 : 3.1;
          this._spawnCircleHazard(sideA, 2.15, 0x84cc16, 1.35);
          this._spawnCircleHazard(sideB, 2.15, 0x84cc16, 1.45);
          this.attackTimer = 3.3;
        } else if (this.archetype === 'butcher') {
          // Sweeping Cleaver covers half the bridge — slide across center to dodge!
          const side = squadX >= 0 ? 1 : -1;
          this._spawnLaneHazard(side, 0xf97316, 1.4);
          this.attackTimer = 3.4;
        } else if (this.archetype === 'cryo') {
          // Triple Frost-Spike Cascade across lanes!
          this._spawnCircleHazard(-3.1, 1.95, 0x38e8ff, 1.25);
          this._spawnCircleHazard(0, 1.95, 0x38e8ff, 1.55);
          this._spawnCircleHazard(3.1, 1.95, 0x38e8ff, 1.85);
          this.attackTimer = 3.7;
        } else {
          // Omega Bio-Mech Tyrant alternates Twin Plasma Barrage & Half-Lane Sweep
          if (this.attackCycle % 2 === 1) {
            this._spawnCircleHazard(clampedX, 2.4, 0xff1e42, 1.25);
            this._spawnCircleHazard(-clampedX * 0.7, 2.1, 0xff1e42, 1.45);
          } else {
            this._spawnLaneHazard(squadX >= 0 ? 1 : -1, 0xff1e42, 1.35);
          }
          this.attackTimer = 3.0;
        }
      }

      this.minionTimer -= dt;
      if (this.minionTimer <= 0) {
        this.minionTimer = this.archetype === 'omega' ? 3.8 : 4.6;
        events.spawnMinions = true;
        events.minionArchetype = this.archetype === 'cryo' ? 'runner' : this.archetype === 'omega' ? 'brute' : 'walker';
      }
    }

    return events;
  }
}
