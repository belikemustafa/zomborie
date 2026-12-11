// High-performance 3D Instanced Entities & Object Pools for ZOMBORIE
// Zero per-frame GC allocations in hot loops for locked 60 FPS on mobile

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

    // Initialize hidden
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
      this.scale[i] = size * (0.65 + Math.random() * 0.7);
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
// 2. INSTANCED BULLET POOL
// ============================================================================
export class BulletPool {
  constructor(scene, sharedGeos) {
    this.max = GAME_CONSTANTS.MAX_BULLETS;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    this.mesh = new THREE.InstancedMesh(sharedGeos.bulletGeo, mat, this.max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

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
    this.colorHex = new Uint32Array(this.max);
    this.cursor = 0;

    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < this.max; i++) {
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, _color.setHex(0x38e8ff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  spawn(x, y, z, vx, vz, damage, aoe, colorHex, scaleArr) {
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
    this.colorHex[i] = colorHex;

    this.mesh.setColorAt(i, _color.setHex(colorHex));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  kill(i) {
    this.active[i] = 0;
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    this.mesh.setMatrixAt(i, _dummy.matrix);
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
    for (let i = 0; i < this.max; i++) {
      if (!this.active[i]) continue;
      this.px[i] += this.vx[i] * dt;
      this.pz[i] += this.vz[i] * dt;

      if (this.pz[i] < GAME_CONSTANTS.SPAWN_Z - 6 || Math.abs(this.px[i]) > GAME_CONSTANTS.ROAD_HALF + 2) {
        this.kill(i);
        continue;
      }

      _dummy.position.set(this.px[i], this.py[i], this.pz[i]);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(this.sx[i], this.sy[i], this.sz[i]);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ============================================================================
// 3. INSTANCED SQUAD MANAGER (with hard cap + overflow power promotion!)
// ============================================================================
export class SquadManager {
  constructor(scene, sharedGeos) {
    this.scene = scene;
    this.maxRenderCap = GAME_CONSTANTS.CAMPAIGN_TROOP_CAP;
    this.cap = GAME_CONSTANTS.CAMPAIGN_TROOP_CAP;
    this.count = 8;

    this.x = 0;
    this.targetX = 0;
    this.velX = 0;

    this.weaponId = 0;
    this.fireRateMult = 1.0;
    this.damageMult = 1.0;
    this.overflowPower = 1.0; // Boosted when troops hit cap in Endless / Campaign!
    this.heroTimer = 0; // Active golden Heavy Mech Hero companion
    this.fireAccumulator = 0;
    this.shootIndex = 0;
    this.elapsed = 0;
    this.hitFlash = 0;

    // Precomputed golden-angle phyllotaxis offsets for tight circular crowd
    this.offsetsX = new Float32Array(this.maxRenderCap);
    this.offsetsZ = new Float32Array(this.maxRenderCap);
    this.curX = new Float32Array(this.maxRenderCap);
    this.curZ = new Float32Array(this.maxRenderCap);
    this.phase = new Float32Array(this.maxRenderCap);
    this.recoil = new Float32Array(this.maxRenderCap);

    const goldenAngle = 2.399963229728653;
    for (let i = 0; i < this.maxRenderCap; i++) {
      const r = i === 0 ? 0 : 0.49 * Math.sqrt(i);
      const theta = i * goldenAngle;
      this.offsetsX[i] = Math.cos(theta) * r * 1.06;
      this.offsetsZ[i] = Math.sin(theta) * r * 0.92;
      this.phase[i] = Math.random() * Math.PI * 2;
    }

    // 5 InstancedMesh layers for stylized glossy blue-helmeted soldiers
    this.helmetMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.18 });
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xffd5b0, roughness: 0.65 });
    this.torsoMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    this.legsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 });
    this.gunMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.65 });

    this.helmets = this._makeInstanced(sharedGeos.helmetGeo, this.helmetMat, true);
    this.heads = this._makeInstanced(sharedGeos.headGeo, this.headMat, false);
    this.torsos = this._makeInstanced(sharedGeos.torsoGeo, this.torsoMat, true);
    this.legs = this._makeInstanced(sharedGeos.legsGeo, this.legsMat, true);
    this.guns = this._makeInstanced(sharedGeos.gunGeo, this.gunMat, false);

    // Optional front-line Heavy Hero Mech mesh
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
      color: 0x38e8ff,
      emissive: 0x38e8ff,
      emissiveIntensity: 0.9,
    });
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.7, 0.45), armor);
    legs.position.y = 0.35;
    legs.castShadow = true;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.62), armor);
    torso.position.y = 1.15;
    torso.castShadow = true;
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), armor);
    helm.position.y = 1.85;
    helm.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.3), glow);
    visor.position.set(0, 1.86, -0.3);
    const cannonL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.95, 8), glow);
    cannonL.rotation.x = Math.PI / 2;
    cannonL.position.set(-0.62, 1.25, -0.45);
    const cannonR = cannonL.clone();
    cannonR.position.x = 0.62;
    g.add(legs, torso, helm, visor, cannonL, cannonR);
    return g;
  }

  reset(startCount, cap, baseDamageMult, baseFireRateMult) {
    this.cap = Math.min(this.maxRenderCap, cap);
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
    }
    this._updateMatrices(0);
  }

  getTotalPowerMult() {
    return this.damageMult * this.overflowPower;
  }

  getCrowdRadius() {
    if (this.count <= 1) return 0.55;
    return Math.min(3.85, 0.52 * Math.sqrt(this.count) + 0.35);
  }

  setTargetX(nx) {
    const radius = this.getCrowdRadius() * 0.62;
    const limit = Math.max(1.2, GAME_CONSTANTS.ROAD_HALF - 0.65 - radius);
    this.targetX = Math.max(-limit, Math.min(limit, nx));
  }

  // Returns { added, overflow, powerGained }
  addTroops(delta) {
    const before = this.count;
    const raw = before + delta;

    if (delta > 0) {
      if (raw > this.cap) {
        const added = Math.max(0, this.cap - before);
        const overflow = raw - this.cap;
        this.count = this.cap;
        for (let i = before; i < this.count; i++) {
          this.curX[i] = this.x + this.offsetsX[i];
          this.curZ[i] = GAME_CONSTANTS.PLAYER_Z + this.offsetsZ[i];
        }
        // Convert excess troops into permanent run firepower so Endless cap feels awesome!
        const powerGain = overflow * 0.035;
        this.overflowPower = Math.min(6.5, this.overflowPower + powerGain);
        this._syncHelmetTierColor();
        return { added, overflow, powerGained: powerGain };
      }
      this.count = Math.round(raw);
      for (let i = before; i < this.count; i++) {
        this.curX[i] = this.x + this.offsetsX[i];
        this.curZ[i] = GAME_CONSTANTS.PLAYER_Z + this.offsetsZ[i];
      }
      return { added: this.count - before, overflow: 0, powerGained: 0 };
    } else {
      this.count = Math.max(0, Math.round(raw));
      this.hitFlash = 0.14;
      return { added: this.count - before, overflow: 0, powerGained: 0 };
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
    // Already at max weapon or same tier: boost run damage & fire rate!
    this.overflowPower = Math.min(6.5, this.overflowPower + 0.22);
    this.fireRateMult = Math.min(3.2, this.fireRateMult + 0.08);
    this._syncHelmetTierColor();
    return { upgraded: false, weapon: WEAPONS[this.weaponId] };
  }

  boostFireRate(amount) {
    this.fireRateMult = Math.min(3.2, this.fireRateMult + amount);
  }

  boostPower(amount) {
    this.overflowPower = Math.min(6.5, this.overflowPower + amount);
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
    this.gunMat.emissiveIntensity = this.weaponId === 0 ? 0.1 : 0.35;
  }

  _syncHelmetTierColor() {
    // Classic glossy sky-blue helmets; glow electric cyan -> golden veteran when capped & overcharged!
    if (this.overflowPower >= 2.2) {
      this.helmetMat.color.setHex(0xfacc15);
      this.helmetMat.emissive.setHex(0xd97706);
      this.helmetMat.emissiveIntensity = 0.28;
    } else if (this.overflowPower >= 1.35) {
      this.helmetMat.color.setHex(0x22d3ee);
      this.helmetMat.emissive.setHex(0x0284c7);
      this.helmetMat.emissiveIntensity = 0.22;
    } else {
      this.helmetMat.color.setHex(0x38bdf8);
      this.helmetMat.emissive.setHex(0x0369a1);
      this.helmetMat.emissiveIntensity = 0.1;
    }
  }

  update(dt, isPlaying, bulletPool, sound) {
    this.elapsed += dt;
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      this.torsoMat.emissive.setHex(this.hitFlash > 0 ? 0xef4444 : 0x000000);
      this.torsoMat.emissiveIntensity = this.hitFlash > 0 ? 0.65 : 0;
    }

    // Smooth lateral follow with crisp mobile responsiveness
    const prevX = this.x;
    const radius = this.getCrowdRadius() * 0.62;
    const limit = Math.max(1.2, GAME_CONSTANTS.ROAD_HALF - 0.65 - radius);
    this.targetX = Math.max(-limit, Math.min(limit, this.targetX));
    this.x += (this.targetX - this.x) * Math.min(1, dt * 16);
    this.velX = (this.x - prevX) / Math.max(0.001, dt);

    // Update Hero Mech companion
    if (this.heroTimer > 0 && isPlaying) {
      this.heroTimer -= dt;
      if (this.heroTimer <= 0) {
        this.heroMesh.visible = false;
      } else {
        const frontZ = GAME_CONSTANTS.PLAYER_Z - this.getCrowdRadius() - 0.65;
        this.heroMesh.position.set(this.x, Math.abs(Math.sin(this.elapsed * 9)) * 0.12, frontZ);
        this.heroMesh.rotation.z = -this.velX * 0.015;
        this.heroFireTimer += dt * 7.5;
        while (this.heroFireTimer >= 1) {
          this.heroFireTimer -= 1;
          const dmg = 3.2 * this.getTotalPowerMult();
          bulletPool.spawn(this.x - 0.55, 1.22, frontZ - 0.8, 0, -76, dmg, 1.4, 0xfacc15, [0.24, 0.24, 1.4]);
          bulletPool.spawn(this.x + 0.55, 1.22, frontZ - 0.8, 0, -76, dmg, 1.4, 0xfacc15, [0.24, 0.24, 1.4]);
        }
      }
    }

    // Auto-fire bullet stream (smartly scales visual bolts while preserving 100% real squad DPS!)
    if (isPlaying && this.count > 0) {
      const weapon = WEAPONS[this.weaponId];
      // Visual fire cadence caps around 44 volleys/sec while excess soldiers boost per-bolt damage seamlessly
      const rawShotsPerSec = this.count * weapon.fireRate * this.fireRateMult;
      const visualShotsPerSec = Math.min(46, Math.max(4, Math.sqrt(this.count) * weapon.fireRate * this.fireRateMult * 2.15));
      const dpsConsolidation = rawShotsPerSec / Math.max(1, visualShotsPerSec);
      const perBoltDamage = (weapon.damage * this.getTotalPowerMult() * dpsConsolidation) / weapon.boltsPerShot;

      this.fireAccumulator += visualShotsPerSec * dt;
      let firedThisFrame = false;
      while (this.fireAccumulator >= 1) {
        this.fireAccumulator -= 1;
        // Pick a front/random shooter inside the squad so bullets stream evenly across the crowd width
        const shooterIdx = this.shootIndex % this.count;
        this.shootIndex = (this.shootIndex + 1) % Math.max(1, this.count);
        this.recoil[shooterIdx] = 1.0;

        const sx = this.curX[shooterIdx];
        const sz = this.curZ[shooterIdx] - 0.55;
        for (let b = 0; b < weapon.boltsPerShot; b++) {
          const fan = weapon.boltsPerShot > 1 ? (b - (weapon.boltsPerShot - 1) / 2) * 2.2 : 0;
          const vx = fan + (Math.random() - 0.5) * weapon.spread * 28;
          bulletPool.spawn(
            sx + (Math.random() - 0.5) * 0.14,
            0.92,
            sz,
            vx,
            -weapon.projectileSpeed,
            perBoltDamage,
            weapon.aoeRadius,
            weapon.color,
            weapon.scale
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
    const lean = Math.max(-0.22, Math.min(0.22, -this.velX * 0.012));

    for (let i = 0; i < this.maxRenderCap; i++) {
      if (i >= this.count) {
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.helmets.setMatrixAt(i, _dummy.matrix);
        this.heads.setMatrixAt(i, _dummy.matrix);
        this.torsos.setMatrixAt(i, _dummy.matrix);
        this.legs.setMatrixAt(i, _dummy.matrix);
        this.guns.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      // Organic front-to-back spring follow so sliding feels fluid like a real mobile crowd
      const desiredX = this.x + this.offsetsX[i];
      const desiredZ = GAME_CONSTANTS.PLAYER_Z + this.offsetsZ[i];
      const followRate = Math.min(1, dt * (15 - Math.min(6, i * 0.08)));
      if (dt > 0) {
        this.curX[i] += (desiredX - this.curX[i]) * followRate;
        this.curZ[i] += (desiredZ - this.curZ[i]) * Math.min(1, dt * 12);
      } else {
        this.curX[i] = desiredX;
        this.curZ[i] = desiredZ;
      }

      if (this.recoil[i] > 0) {
        this.recoil[i] = Math.max(0, this.recoil[i] - dt * 12);
      }

      const runWave = Math.sin(this.elapsed * 13.5 + this.phase[i]);
      const bobY = Math.abs(runWave) * 0.11;
      const swayZ = runWave * 0.06 + lean;
      const recoilKick = this.recoil[i] * 0.09;

      _dummy.position.set(this.curX[i], bobY, this.curZ[i] + recoilKick);
      _dummy.rotation.set(-recoilKick * 0.4, 0, swayZ);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();

      this.helmets.setMatrixAt(i, _dummy.matrix);
      this.heads.setMatrixAt(i, _dummy.matrix);
      this.torsos.setMatrixAt(i, _dummy.matrix);
      this.legs.setMatrixAt(i, _dummy.matrix);
      this.guns.setMatrixAt(i, _dummy.matrix);
    }

    this.helmets.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
    this.torsos.instanceMatrix.needsUpdate = true;
    this.legs.instanceMatrix.needsUpdate = true;
    this.guns.instanceMatrix.needsUpdate = true;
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

  spawnGate({ x, z, width = 4.9, type = 'add', value = 10, hpPerStep = 4, pairId = 0 }) {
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

    // Industrial steel frame pillars (matching the red/blue frames in the Short!)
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
      hpPerStep: Math.max(1.5, hpPerStep),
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
      subLabel = 'SQUAD PWR';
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
      gate.value = Math.min(80, gate.value + steps);
    } else if (gate.type === 'mul') {
      if (gate.value < 2) {
        gate.value = 2;
      } else if (gate.value < 3 && steps >= 2) {
        gate.value = 3;
      }
    } else if (gate.type === 'rate' || gate.type === 'power') {
      gate.value = Math.min(80, gate.value + steps * 2);
    }

    this._redrawGate(gate);
    if (!wasGood && gate.isGood) {
      // Iconic RED -> BLUE flip!!
      sound.playGateFlip();
      particles.burst(gate.x, 1.6, gate.z, 0x38bdf8, 16, 8, 1.2, 10);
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
        g.hitPulse = Math.max(0, g.hitPulse - dt * 7);
        const s = 1 + g.hitPulse * 0.08;
        g.group.scale.set(s, 1 + g.hitPulse * 0.06, 1);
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
      // Rotate reward trophy perched on top so it catches the eye!
      b.rewardMesh.rotation.y = this.elapsed * 2.1 + i;
      b.rewardMesh.position.y = 1.72 + Math.sin(this.elapsed * 4.5 + i) * 0.08;

      if (b.hitFlash > 0) {
        b.hitFlash = Math.max(0, b.hitFlash - dt);
        const squash = 1 + b.hitFlash * 0.85;
        b.mesh.scale.set(squash, 1 - b.hitFlash * 0.35, squash);
        b.mat.emissive.setHex(0xffffff);
        b.mat.emissiveIntensity = b.hitFlash * 4.2;
      } else {
        b.mesh.scale.set(1, 1, 1);
        b.mat.emissiveIntensity = 0;
      }
    }
  }
}

// ============================================================================
// 6. INSTANCED ZOMBIE HORDE MANAGER
// ============================================================================
const ZOMBIE_TYPES = {
  walker:   { hp: 12, speed: 4.5, scale: 1.0,  skin: 0x65a30d, shirt: 0x92400e, hat: 0x78350f, dmg: 1, coins: 4,  hasHat: true },
  runner:   { hp: 8,  speed: 8.2, scale: 0.9,  skin: 0x84cc16, shirt: 0xb91c1c, hat: 0x000000, dmg: 1, coins: 5,  hasHat: false },
  brute:    { hp: 46, speed: 3.1, scale: 1.48, skin: 0x3f6212, shirt: 0x334155, hat: 0x1e293b, dmg: 2, coins: 12, hasHat: true },
  exploder: { hp: 18, speed: 5.5, scale: 1.12, skin: 0xa3e635, shirt: 0xea580c, hat: 0xfacc15, dmg: 2, coins: 10, hasHat: true },
};

export class ZombieManager {
  constructor(scene, sharedGeos) {
    this.scene = scene;
    this.max = GAME_CONSTANTS.MAX_ZOMBIES;
    this.elapsed = 0;

    // 5 instanced layers -> 120 zombies in 5 draw calls!
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    this.torsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    this.armsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    this.legsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    this.hatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });

    this.heads = this._makeInstanced(sharedGeos.zHeadGeo, this.headMat, true);
    this.torsos = this._makeInstanced(sharedGeos.zTorsoGeo, this.torsoMat, true);
    this.arms = this._makeInstanced(sharedGeos.zArmsGeo, this.armsMat, false);
    this.legs = this._makeInstanced(sharedGeos.zLegsGeo, this.legsMat, true);
    this.hats = this._makeInstanced(sharedGeos.zHatGeo, this.hatMat, false);

    this.active = new Uint8Array(this.max);
    this.px = new Float32Array(this.max);
    this.pz = new Float32Array(this.max);
    this.hp = new Float32Array(this.max);
    this.maxHp = new Float32Array(this.max);
    this.speed = new Float32Array(this.max);
    this.scale = new Float32Array(this.max);
    this.phase = new Float32Array(this.max);
    this.flash = new Float32Array(this.max);
    this.typeIdx = new Uint8Array(this.max); // 0 walker, 1 runner, 2 brute, 3 exploder
    this.dmg = new Uint8Array(this.max);
    this.coins = new Uint8Array(this.max);
    this.hasHat = new Uint8Array(this.max);
    this.skinHex = new Uint32Array(this.max);
    this.shirtHex = new Uint32Array(this.max);
    this.hatHex = new Uint32Array(this.max);

    this.activeCount = 0;
    // Pre-initialize instanceColor buffers before first WebGL render so USE_INSTANCING_COLOR compiles cleanly
    _color.setHex(0x65a30d);
    for (let i = 0; i < this.max; i++) {
      this.heads.setColorAt(i, _color);
      this.arms.setColorAt(i, _color);
      this.torsos.setColorAt(i, _color);
      this.hats.setColorAt(i, _color);
    }
    if (this.heads.instanceColor) this.heads.instanceColor.needsUpdate = true;
    if (this.arms.instanceColor) this.arms.instanceColor.needsUpdate = true;
    if (this.torsos.instanceColor) this.torsos.instanceColor.needsUpdate = true;
    if (this.hats.instanceColor) this.hats.instanceColor.needsUpdate = true;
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

  spawn(typeName, x, z, hpScale = 1.0) {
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
    this.speed[slot] = def.speed * (0.9 + Math.random() * 0.22);
    this.scale[slot] = def.scale;
    this.phase[slot] = Math.random() * Math.PI * 2;
    this.flash[slot] = 0;
    this.typeIdx[slot] = typeName === 'exploder' ? 3 : typeName === 'brute' ? 2 : typeName === 'runner' ? 1 : 0;
    this.dmg[slot] = def.dmg;
    this.coins[slot] = def.coins;
    this.hasHat[slot] = def.hasHat && Math.random() > 0.35 ? 1 : 0;
    this.skinHex[slot] = def.skin;
    this.shirtHex[slot] = def.shirt;
    this.hatHex[slot] = def.hat;

    this.heads.setColorAt(slot, _color.setHex(def.skin));
    this.arms.setColorAt(slot, _color.setHex(def.skin));
    this.torsos.setColorAt(slot, _color.setHex(def.shirt));
    this.hats.setColorAt(slot, _color.setHex(def.hat));
    if (this.heads.instanceColor) this.heads.instanceColor.needsUpdate = true;
    if (this.arms.instanceColor) this.arms.instanceColor.needsUpdate = true;
    if (this.torsos.instanceColor) this.torsos.instanceColor.needsUpdate = true;
    if (this.hats.instanceColor) this.hats.instanceColor.needsUpdate = true;

    this.activeCount++;
    return slot;
  }

  spawnPack(centerX, centerZ, count, hpScale, mix = { walker: 0.72, runner: 0.16, brute: 0.07, exploder: 0.05 }) {
    const spreadX = Math.min(3.6, 0.7 + Math.sqrt(count) * 0.55);
    const spreadZ = Math.min(6.0, 0.9 + Math.sqrt(count) * 0.85);
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      let type = 'walker';
      if (r < mix.exploder) type = 'exploder';
      else if (r < mix.exploder + mix.brute) type = 'brute';
      else if (r < mix.exploder + mix.brute + mix.runner) type = 'runner';

      const ox = Math.max(-GAME_CONSTANTS.ROAD_HALF + 0.9, Math.min(GAME_CONSTANTS.ROAD_HALF - 0.9, centerX + (Math.random() - 0.5) * spreadX * 2));
      const oz = centerZ + (Math.random() - 0.5) * spreadZ * 2;
      this.spawn(type, ox, oz, hpScale);
    }
  }

  damage(slot, amount) {
    if (!this.active[slot]) return null;
    this.hp[slot] -= amount;
    this.flash[slot] = 0.09;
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
    this.torsos.setMatrixAt(slot, _dummy.matrix);
    this.arms.setMatrixAt(slot, _dummy.matrix);
    this.legs.setMatrixAt(slot, _dummy.matrix);
    this.hats.setMatrixAt(slot, _dummy.matrix);
  }

  clear() {
    this.active.fill(0);
    this.activeCount = 0;
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < this.max; i++) {
      this.heads.setMatrixAt(i, _dummy.matrix);
      this.torsos.setMatrixAt(i, _dummy.matrix);
      this.arms.setMatrixAt(i, _dummy.matrix);
      this.legs.setMatrixAt(i, _dummy.matrix);
      this.hats.setMatrixAt(i, _dummy.matrix);
    }
    this._flagDirty();
  }

  _flagDirty() {
    this.heads.instanceMatrix.needsUpdate = true;
    this.torsos.instanceMatrix.needsUpdate = true;
    this.arms.instanceMatrix.needsUpdate = true;
    this.legs.instanceMatrix.needsUpdate = true;
    this.hats.instanceMatrix.needsUpdate = true;
  }

  update(dt, scrollSpeed, squadX) {
    this.elapsed += dt;
    let colorChanged = false;

    for (let i = 0; i < this.max; i++) {
      if (!this.active[i]) continue;

      this.pz[i] += (scrollSpeed * 0.45 + this.speed[i]) * dt;

      // Subtle homing toward squad once close so combat is tense
      if (this.pz[i] > -24 && this.pz[i] < 2) {
        const dx = squadX - this.px[i];
        this.px[i] += Math.sign(dx) * Math.min(Math.abs(dx), 2.3 * dt);
      }

      if (this.pz[i] > GAME_CONSTANTS.DESPAWN_Z) {
        this.kill(i);
        continue;
      }

      // Hit-flash white emissive simulation via instance color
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

      const w = Math.sin(this.elapsed * (this.typeIdx[i] === 1 ? 15 : 10) + this.phase[i]);
      const s = this.scale[i];
      _dummy.position.set(this.px[i], Math.abs(w) * 0.14 * s, this.pz[i]);
      _dummy.rotation.set(0.12, 0, w * 0.16);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();

      this.heads.setMatrixAt(i, _dummy.matrix);
      this.torsos.setMatrixAt(i, _dummy.matrix);
      this.arms.setMatrixAt(i, _dummy.matrix);
      this.legs.setMatrixAt(i, _dummy.matrix);

      if (this.hasHat[i]) {
        this.hats.setMatrixAt(i, _dummy.matrix);
      } else {
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.hats.setMatrixAt(i, _dummy.matrix);
      }
    }

    this._flagDirty();
    if (colorChanged) {
      if (this.heads.instanceColor) this.heads.instanceColor.needsUpdate = true;
      if (this.torsos.instanceColor) this.torsos.instanceColor.needsUpdate = true;
    }
  }
}

// ============================================================================
// 7. LEVEL BOSS MANAGER (with dodgeable telegraphed Ground Slams!)
// ============================================================================
export class BossManager {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.boss = null;
    this.name = '';
    this.hp = 0;
    this.maxHp = 1;
    this.x = 0;
    this.z = -75;
    this.targetZ = -18;
    this.hitFlash = 0;
    this.elapsed = 0;
    this.slamsEnabled = true;

    // Ground-slam telegraph ring (dodge left/right!)
    this.slamState = 'idle'; // 'idle' | 'telegraph' | 'impact'
    this.slamTimer = 3.2;
    this.slamX = 0;
    this.slamRadius = 2.65;
    const ringGeo = new THREE.RingGeometry(0.3, this.slamRadius, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.slamRingMat = new THREE.MeshBasicMaterial({
      color: 0xff2a55,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    this.slamRing = new THREE.Mesh(ringGeo, this.slamRingMat);
    this.slamRing.position.set(0, 0.08, 0);
    this.slamRing.visible = false;
    scene.add(this.slamRing);

    const innerGeo = new THREE.CircleGeometry(this.slamRadius, 28);
    innerGeo.rotateX(-Math.PI / 2);
    this.slamFillMat = new THREE.MeshBasicMaterial({
      color: 0xff2a55,
      transparent: true,
      opacity: 0.22,
    });
    this.slamFill = new THREE.Mesh(innerGeo, this.slamFillMat);
    this.slamFill.position.set(0, 0.06, 0);
    this.slamFill.visible = false;
    scene.add(this.slamFill);

    this.minionTimer = 4.5;
  }

  spawn(bossConfig) {
    this.clear();
    this.boss = createBossMesh(bossConfig);
    this.name = bossConfig.name || 'MEGA BOSS';
    this.maxHp = Math.round(bossConfig.hp);
    this.hp = this.maxHp;
    this.x = 0;
    this.z = -72;
    this.targetZ = -17.5;
    this.slamsEnabled = bossConfig.slams !== false;
    this.slamState = 'idle';
    this.slamTimer = 2.8;
    this.minionTimer = 4.2;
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
    this.active = false;
    this.slamRing.visible = false;
    this.slamFill.visible = false;
  }

  // Returns { slamImpactX, spawnMinions } events
  update(dt, squadX) {
    const events = { slamImpact: false, slamX: 0, spawnMinions: false, breached: false };
    if (!this.active || !this.boss) return events;

    this.elapsed += dt;

    // March in to combat distance, then slowly pressure forward
    if (this.z < this.targetZ) {
      this.z = Math.min(this.targetZ, this.z + 17 * dt);
    } else {
      // Slow creeping pressure so player must burn boss down!
      this.z += 0.95 * dt;
      if (this.z >= -1.8) {
        events.breached = true;
      }
    }

    // Track player laterally smoothly
    this.x += (squadX * 0.65 - this.x) * Math.min(1, dt * 1.4);
    this.x = Math.max(-3.3, Math.min(3.3, this.x));

    // Stomp animation
    const walk = Math.sin(this.elapsed * 5.2);
    this.boss.root.position.set(this.x, Math.abs(walk) * 0.25, this.z);
    this.boss.legL.rotation.x = walk * 0.35;
    this.boss.legR.rotation.x = -walk * 0.35;
    this.boss.armL.rotation.x = this.slamState === 'telegraph' ? -2.2 : -0.35 + walk * 0.25;
    this.boss.armR.rotation.x = this.slamState === 'telegraph' ? -2.2 : -0.35 - walk * 0.25;

    // Hit flash
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      this.boss.skinMat.emissive.setHex(0xffffff);
      this.boss.skinMat.emissiveIntensity = this.hitFlash > 0 ? 0.7 : 0;
    } else {
      this.boss.skinMat.emissiveIntensity = 0;
    }

    // Telegraphed dodgeable Ground Slam attack once engaged
    if (this.slamsEnabled && this.z >= this.targetZ - 2) {
      this.slamTimer -= dt;
      if (this.slamState === 'idle' && this.slamTimer <= 0) {
        this.slamState = 'telegraph';
        this.slamTimer = 1.35;
        this.slamX = Math.max(-3.6, Math.min(3.6, squadX));
        this.slamRing.position.set(this.slamX, 0.08, GAME_CONSTANTS.PLAYER_Z);
        this.slamFill.position.set(this.slamX, 0.06, GAME_CONSTANTS.PLAYER_Z);
        this.slamRing.visible = true;
        this.slamFill.visible = true;
      } else if (this.slamState === 'telegraph') {
        const progress = 1 - Math.max(0, this.slamTimer / 1.35);
        this.slamFill.scale.setScalar(0.15 + progress * 0.85);
        this.slamRingMat.opacity = 0.45 + Math.sin(this.elapsed * 22) * 0.3;
        if (this.slamTimer <= 0) {
          this.slamState = 'idle';
          this.slamTimer = 3.4;
          this.slamRing.visible = false;
          this.slamFill.visible = false;
          events.slamImpact = true;
          events.slamX = this.slamX;
        }
      }

      // Periodically summon flank zombies
      this.minionTimer -= dt;
      if (this.minionTimer <= 0) {
        this.minionTimer = 4.8;
        events.spawnMinions = true;
      }
    }

    return events;
  }
}
