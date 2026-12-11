// Detailed Stylized 3D Procedural Models & Articulated Character Parts for ZOMBORIE
// Pivot-aligned for smooth leg striding, arm lunging, recoil, and 5 distinct Boss archetypes

import * as THREE from '../vendor/three.module.min.js';
import { createBarrelWoodTexture } from './textures.js';

function mergeGeos(geometries) {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position.array;
    const norm = g.attributes.normal.array;
    positions.set(pos, offset);
    normals.set(norm, offset);
    offset += pos.length;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

export function createSharedGeometries() {
  // =========================================================================
  // 1. DETAILED ARTICULATED SOLDIER GEOMETRIES
  // =========================================================================

  // Tactical Combat Helmet (glossy rounded shell + flared visor brim + ear guards + strap band)
  const hDome = new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  hDome.translate(0, 1.34, 0);
  const hRim = new THREE.CylinderGeometry(0.32, 0.365, 0.085, 14);
  hRim.translate(0, 1.25, 0.01);
  const hEarL = new THREE.BoxGeometry(0.08, 0.14, 0.16);
  hEarL.translate(-0.31, 1.20, 0.02);
  const hEarR = new THREE.BoxGeometry(0.08, 0.14, 0.16);
  hEarR.translate(0.31, 1.20, 0.02);
  const hGoggleBand = new THREE.BoxGeometry(0.36, 0.09, 0.12);
  hGoggleBand.translate(0, 1.32, -0.28);
  const helmetGeo = mergeGeos([hDome, hRim, hEarL, hEarR, hGoggleBand]);

  // Head + neck
  const sHead = new THREE.SphereGeometry(0.23, 12, 10);
  sHead.translate(0, 1.17, 0);
  const sNeck = new THREE.CylinderGeometry(0.11, 0.13, 0.12, 8);
  sNeck.translate(0, 1.02, 0);
  const headGeo = mergeGeos([sHead, sNeck]);

  // Armored Tactical Vest + Shoulders + Forward Gripping Arms
  const sChest = new THREE.CylinderGeometry(0.24, 0.20, 0.48, 10);
  sChest.scale(1.12, 1.0, 0.78);
  sChest.translate(0, 0.78, 0);
  const sPlateF = new THREE.BoxGeometry(0.34, 0.34, 0.08);
  sPlateF.translate(0, 0.80, -0.17);
  const sShoulderL = new THREE.SphereGeometry(0.12, 8, 8);
  sShoulderL.translate(-0.27, 0.92, -0.02);
  const sShoulderR = new THREE.SphereGeometry(0.12, 8, 8);
  sShoulderR.translate(0.27, 0.92, -0.02);
  const sArmL = new THREE.CylinderGeometry(0.075, 0.068, 0.34, 8);
  sArmL.rotateX(Math.PI * 0.36);
  sArmL.rotateZ(-0.28);
  sArmL.translate(-0.20, 0.79, -0.18);
  const sArmR = new THREE.CylinderGeometry(0.075, 0.068, 0.34, 8);
  sArmR.rotateX(Math.PI * 0.42);
  sArmR.translate(0.24, 0.79, -0.18);
  const torsoGeo = mergeGeos([sChest, sPlateF, sShoulderL, sShoulderR, sArmL, sArmR]);

  // Tactical Backpack + Radio Antenna + Utility Belt (attached to upper body)
  const sPack = new THREE.BoxGeometry(0.30, 0.34, 0.16);
  sPack.translate(0, 0.82, 0.21);
  const sPackTop = new THREE.CylinderGeometry(0.06, 0.06, 0.26, 8);
  sPackTop.rotateZ(Math.PI / 2);
  sPackTop.translate(0, 1.01, 0.21);
  const sAnt = new THREE.CylinderGeometry(0.014, 0.018, 0.36, 5);
  sAnt.translate(-0.11, 1.18, 0.23);
  const sBelt = new THREE.BoxGeometry(0.46, 0.09, 0.32);
  sBelt.translate(0, 0.55, 0);
  const packGeo = mergeGeos([sPack, sPackTop, sAnt, sBelt]);

  // Articulated Soldier Left & Right Legs (PIVOTED AT HIP y = 0 so rotation.x swings leg naturally!)
  const makeSoldierLeg = () => {
    const thigh = new THREE.CylinderGeometry(0.095, 0.082, 0.28, 8);
    thigh.translate(0, -0.14, 0);
    const knee = new THREE.SphereGeometry(0.085, 8, 6);
    knee.translate(0, -0.28, -0.02);
    const shin = new THREE.CylinderGeometry(0.08, 0.075, 0.22, 8);
    shin.translate(0, -0.39, 0);
    const boot = new THREE.BoxGeometry(0.15, 0.11, 0.24);
    boot.translate(0, -0.48, -0.04);
    return mergeGeos([thigh, knee, shin, boot]);
  };
  const legLGeo = makeSoldierLeg();
  const legRGeo = makeSoldierLeg();

  // Detailed Tactical Rifle (stock + receiver + mag + handguard + barrel + optic)
  const rStock = new THREE.BoxGeometry(0.08, 0.13, 0.24);
  rStock.translate(0.24, 0.78, -0.04);
  const rBody = new THREE.BoxGeometry(0.10, 0.15, 0.42);
  rBody.translate(0.24, 0.81, -0.34);
  const rMag = new THREE.BoxGeometry(0.065, 0.20, 0.10);
  rMag.rotateX(0.24);
  rMag.translate(0.24, 0.67, -0.38);
  const rOptic = new THREE.BoxGeometry(0.06, 0.07, 0.16);
  rOptic.translate(0.24, 0.91, -0.32);
  const rBarrel = new THREE.CylinderGeometry(0.032, 0.036, 0.44, 7);
  rBarrel.rotateX(Math.PI / 2);
  rBarrel.translate(0.24, 0.83, -0.74);
  const gunGeo = mergeGeos([rStock, rBody, rMag, rOptic, rBarrel]);

  // =========================================================================
  // 2. DETAILED ARTICULATED ZOMBIE GEOMETRIES
  // =========================================================================

  // Sculpted Hunched Zombie Head + Prominent Brow + Jutting Jaw
  const zCranium = new THREE.SphereGeometry(0.27, 12, 9);
  zCranium.scale(0.95, 1.05, 1.05);
  zCranium.translate(0, 1.26, 0.10);
  const zBrow = new THREE.BoxGeometry(0.36, 0.08, 0.16);
  zBrow.translate(0, 1.33, 0.28);
  const zJaw = new THREE.BoxGeometry(0.24, 0.14, 0.20);
  zJaw.translate(0, 1.08, 0.22);
  const zHeadGeo = mergeGeos([zCranium, zBrow, zJaw]);

  // Glowing Sinister Zombie Eyes
  const zEyeL = new THREE.BoxGeometry(0.08, 0.055, 0.06);
  zEyeL.translate(-0.09, 1.27, 0.35);
  const zEyeR = new THREE.BoxGeometry(0.08, 0.055, 0.06);
  zEyeR.translate(0.09, 1.27, 0.35);
  const zEyesGeo = mergeGeos([zEyeL, zEyeR]);

  // Hunched Tattered Zombie Torso (crooked shoulders + ripped rib/jacket silhouette)
  const zChest = new THREE.CylinderGeometry(0.26, 0.19, 0.52, 9);
  zChest.scale(1.15, 1.0, 0.82);
  zChest.rotateX(0.22);
  zChest.translate(0, 0.78, 0.04);
  const zHump = new THREE.SphereGeometry(0.20, 8, 6);
  zHump.translate(0, 0.96, -0.10);
  const zPadL = new THREE.BoxGeometry(0.16, 0.14, 0.22);
  zPadL.rotateZ(0.22);
  zPadL.translate(-0.30, 0.98, 0.06);
  const zPadR = new THREE.BoxGeometry(0.16, 0.14, 0.22);
  zPadR.rotateZ(-0.18);
  zPadR.translate(0.30, 0.94, 0.06);
  const zTorsoGeo = mergeGeos([zChest, zHump, zPadL, zPadR]);

  // Articulated Outstretched Clawed Zombie Arms (PIVOTED AT SHOULDER y = 0!)
  const makeZombieArm = () => {
    const upper = new THREE.CylinderGeometry(0.075, 0.065, 0.32, 7);
    upper.rotateX(Math.PI * 0.44);
    upper.translate(0, -0.02, 0.16);
    const fore = new THREE.CylinderGeometry(0.065, 0.052, 0.30, 7);
    fore.rotateX(Math.PI * 0.52);
    fore.translate(0, -0.05, 0.44);
    const hand = new THREE.BoxGeometry(0.11, 0.08, 0.15);
    hand.translate(0, -0.06, 0.62);
    return mergeGeos([upper, fore, hand]);
  };
  const zArmLGeo = makeZombieArm();
  const zArmRGeo = makeZombieArm();

  // Articulated Shambling Zombie Legs (PIVOTED AT HIP y = 0!)
  const makeZombieLeg = () => {
    const thigh = new THREE.CylinderGeometry(0.09, 0.075, 0.28, 7);
    thigh.translate(0, -0.14, 0);
    const shin = new THREE.CylinderGeometry(0.075, 0.065, 0.24, 7);
    shin.translate(0, -0.39, 0);
    const foot = new THREE.BoxGeometry(0.14, 0.10, 0.24);
    foot.translate(0, -0.49, 0.04);
    return mergeGeos([thigh, shin, foot]);
  };
  const zLegLGeo = makeZombieLeg();
  const zLegRGeo = makeZombieLeg();

  // Weathered Zombie Hat / Hardhat
  const zHatBrim = new THREE.CylinderGeometry(0.39, 0.42, 0.055, 10);
  zHatBrim.translate(0, 1.48, 0.09);
  const zHatTop = new THREE.CylinderGeometry(0.19, 0.26, 0.18, 10);
  zHatTop.translate(0, 1.59, 0.09);
  const zHatGeo = mergeGeos([zHatBrim, zHatTop]);

  // Radioactive Bio-Canister for Exploder Zombies
  const zCanister = new THREE.CylinderGeometry(0.18, 0.18, 0.46, 10);
  zCanister.translate(0, 0.86, -0.26);
  const zTankGeo = zCanister;

  // =========================================================================
  // 3. HIGH-VISIBILITY DUAL-LAYER PLASMA BOLTS, MUZZLE FLASHES & BARRELS
  // =========================================================================

  // Tapered teardrop plasma energy bolt (big, vivid, unmistakable!)
  const bNose = new THREE.ConeGeometry(0.5, 1.0, 8);
  bNose.rotateX(-Math.PI / 2);
  bNose.translate(0, 0, -0.42);
  const bTail = new THREE.ConeGeometry(0.5, 1.45, 8);
  bTail.rotateX(Math.PI / 2);
  bTail.translate(0, 0, 0.8);
  const bulletGeo = mergeGeos([bNose, bTail]);

  // Bright muzzle flash starburst
  const muzzleGeo = new THREE.OctahedronGeometry(0.34, 0);

  // Soft ground contact shadow disc
  const shadowDiscGeo = new THREE.CircleGeometry(0.42, 10);
  shadowDiscGeo.rotateX(-Math.PI / 2);

  // Particle shard
  const particleGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);

  // Curved wooden barrel
  const barrelPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.74, 0.0),
    new THREE.Vector2(0.88, 0.45),
    new THREE.Vector2(0.92, 0.88),
    new THREE.Vector2(0.88, 1.32),
    new THREE.Vector2(0.74, 1.72),
    new THREE.Vector2(0.0, 1.72),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPoints, 16);

  return {
    helmetGeo,
    headGeo,
    torsoGeo,
    packGeo,
    legLGeo,
    legRGeo,
    gunGeo,
    zHeadGeo,
    zEyesGeo,
    zTorsoGeo,
    zArmLGeo,
    zArmRGeo,
    zLegLGeo,
    zLegRGeo,
    zHatGeo,
    zTankGeo,
    bulletGeo,
    muzzleGeo,
    shadowDiscGeo,
    particleGeo,
    barrelGeo,
  };
}

// Rotating 3D reward trophy perched on top of barrels
export function createBarrelRewardMesh(rewardType, rewardValue = 2) {
  const group = new THREE.Group();

  if (rewardType === 'troops') {
    const count = Math.min(3, Math.max(1, rewardValue >= 6 ? 3 : rewardValue >= 3 ? 2 : 1));
    const helmMat = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.22, metalness: 0.18 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd5b0, roughness: 0.6 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
    const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.6 });

    for (let i = 0; i < count; i++) {
      const m = new THREE.Group();
      const ox = count === 1 ? 0 : (i - (count - 1) / 2) * 0.56;
      m.position.set(ox, 0, count === 3 && i === 1 ? 0.2 : 0);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.18), pantMat);
      legL.position.set(-0.09, 0.21, 0);
      const legR = legL.clone();
      legR.position.x = 0.09;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.24), vestMat);
      torso.position.y = 0.62;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), skinMat);
      head.position.y = 0.96;
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), helmMat);
      helmet.position.y = 1.07;
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.55), gunMat);
      gun.position.set(0.22, 0.68, 0.18);

      m.add(legL, legR, torso, head, helmet, gun);
      group.add(m);
    }
  } else if (rewardType === 'weapon') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x92400e,
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.72,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: rewardValue >= 3 ? 0xff2e63 : rewardValue === 2 ? 0xff9f1c : 0x00e5ff,
      emissive: rewardValue >= 3 ? 0xff2e63 : rewardValue === 2 ? 0xff9f1c : 0x00e5ff,
      emissiveIntensity: 0.65,
    });

    const gun = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.26), goldMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.85, 8), darkMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.78, 0.04, 0);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.22), goldMat);
    stock.position.set(-0.7, -0.06, 0);
    stock.rotation.z = 0.15;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), darkMat);
    mag.position.set(0.14, -0.28, 0);
    mag.rotation.z = -0.25;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.15), accentMat);
    sight.position.set(0.05, 0.20, 0);
    gun.add(body, barrel, stock, mag, sight);
    gun.position.y = 0.68;
    gun.rotation.z = 0.18;
    group.add(gun);
  } else if (rewardType === 'hero') {
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.3,
      roughness: 0.25,
      metalness: 0.75,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.9,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.76, 0.48), armorMat);
    body.position.y = 0.54;
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), armorMat);
    helm.position.y = 1.1;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.22), visorMat);
    visor.position.set(0, 1.1, 0.25);
    const cannonL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.72, 8), visorMat);
    cannonL.rotation.x = Math.PI / 2;
    cannonL.position.set(-0.48, 0.66, 0.24);
    const cannonR = cannonL.clone();
    cannonR.position.x = 0.48;
    group.add(body, helm, visor, cannonL, cannonR);
  } else if (rewardType === 'explosive') {
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });
    const icon = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), flameMat);
    icon.position.y = 0.64;
    group.add(icon);
  }

  return group;
}

// =========================================================================
// 5 COMPLETELY DIFFERENT 3D ZOMBIE BOSS ARCHETYPES
// =========================================================================
export function createBossMesh(bossConfig) {
  const archetype = bossConfig.archetype || 'juggernaut';
  const root = new THREE.Group();
  const s = bossConfig.scale || 1.2;

  const skinMat = new THREE.MeshStandardMaterial({
    color: bossConfig.color || 0x4d7c0f,
    roughness: 0.52,
    metalness: 0.1,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.68,
  });
  const rustyMetal = new THREE.MeshStandardMaterial({
    color: 0x57534e,
    roughness: 0.55,
    metalness: 0.55,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.38,
    metalness: 0.15,
  });

  const bodyGroup = new THREE.Group();
  let glowColor = 0xff2a55;
  if (archetype === 'spitter') glowColor = 0x84cc16;
  else if (archetype === 'cryo') glowColor = 0x38e8ff;
  else if (archetype === 'butcher') glowColor = 0xf97316;
  else if (archetype === 'omega') glowColor = 0xff1e42;

  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  // Legs (articulated around hip)
  const legL = new THREE.Group();
  legL.position.set(-0.62, 1.35, 0);
  const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.35, 0.72), darkMetal);
  legLMesh.position.y = -0.68;
  legLMesh.castShadow = true;
  legL.add(legLMesh);

  const legR = new THREE.Group();
  legR.position.set(0.62, 1.35, 0);
  const legRMesh = legLMesh.clone();
  legR.add(legRMesh);

  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const extraAnimated = [];

  if (archetype === 'juggernaut') {
    // 1. RIOT JUGGERNAUT: Massive riot shield + spiked mace fist + armored riot helm
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.8, 1.35), skinMat);
    torso.position.set(0, 2.2, 0.06);
    torso.castShadow = true;
    const chestArmor = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 1.44), darkMetal);
    chestArmor.position.set(0, 2.25, 0.10);
    const hazard = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 1.48), glowMat);
    hazard.position.set(0, 2.2, 0.12);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.96, 0.96), darkMetal);
    head.position.set(0, 3.45, 0.22);
    head.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.16), glowMat);
    visor.position.set(0, 3.52, 0.70);

    // Shoulder pauldrons with steel spikes
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), darkMetal);
      p.position.set(side * 1.38, 2.9, 0.05);
      p.castShadow = true;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 6), boneMat);
      sp.position.set(side * 1.52, 3.55, 0.05);
      sp.rotation.z = -side * 0.32;
      bodyGroup.add(p, sp);
    }

    // Left arm carries a huge curved RIOT SHIELD
    armL.position.set(-1.48, 2.6, 0.1);
    const aL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 0.6), skinMat);
    aL.position.y = -0.65;
    aL.castShadow = true;
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.25, 0.24), darkMetal);
    shield.position.set(-0.32, -0.85, 0.78);
    shield.rotation.y = 0.24;
    shield.castShadow = true;
    const shieldStripe = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.28), glowMat);
    shieldStripe.position.set(-0.32, -0.35, 0.80);
    shieldStripe.rotation.y = 0.24;
    armL.add(aL, shield, shieldStripe);

    // Right arm wields a heavy SPIKED MACE FIST
    armR.position.set(1.48, 2.6, 0.1);
    const aR = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.65, 0.64), skinMat);
    aR.position.y = -0.75;
    aR.castShadow = true;
    const fistR = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), darkMetal);
    fistR.position.y = -1.65;
    fistR.castShadow = true;
    armR.add(aR, fistR);

    bodyGroup.add(torso, chestArmor, hazard, head, visor);
  } else if (archetype === 'spitter') {
    // 2. BIO-VENOM MATRIARCH: Tall arched toxic predator with 3 glowing acid sacs + mantis claws
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 2.1, 10), skinMat);
    torso.position.set(0, 2.25, 0.25);
    torso.rotation.x = 0.26;
    torso.castShadow = true;

    // 3 pulsing glowing green acid sacs down her back & shoulders
    for (let k = 0; k < 3; k++) {
      const sac = new THREE.Mesh(new THREE.SphereGeometry(0.54 - k * 0.06, 12, 10), glowMat);
      sac.position.set(k === 1 ? -0.45 : k === 2 ? 0.45 : 0, 2.95 - k * 0.28, -0.45 - k * 0.08);
      bodyGroup.add(sac);
      extraAnimated.push(sac);
    }

    // Elongated alien-zombie head + glowing venom maw
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), skinMat);
    head.scale.set(0.9, 1.15, 1.35);
    head.position.set(0, 3.45, 0.72);
    head.castShadow = true;
    const maw = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.45), glowMat);
    maw.position.set(0, 3.15, 1.18);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), glowMat);
    eyeL.position.set(-0.24, 3.6, 1.25);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.24;

    // Long scythe-clawed arms
    const buildScytheArm = (side) => {
      const g = side < 0 ? armL : armR;
      g.position.set(side * 1.15, 2.85, 0.35);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 1.45, 8), skinMat);
      upper.position.y = -0.65;
      upper.castShadow = true;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.65, 5), glowMat);
      blade.position.set(0, -1.75, 0.55);
      blade.rotation.x = 0.75;
      blade.castShadow = true;
      g.add(upper, blade);
    };
    buildScytheArm(-1);
    buildScytheArm(1);

    bodyGroup.add(torso, head, maw, eyeL, eyeR);
  } else if (archetype === 'butcher') {
    // 3. IRON BUTCHER: Wide hulking brute in apron + iron skull mask + GIANT CLEAVER BLADE
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1.32, 12, 10), skinMat);
    belly.scale.set(1.12, 1.0, 0.9);
    belly.position.set(0, 2.25, 0.12);
    belly.castShadow = true;

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 1.85, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.75 })
    );
    apron.position.set(0, 1.88, 1.05);

    // Welded iron skull mask head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.02, 0.92), rustyMetal);
    head.position.set(0, 3.55, 0.32);
    head.castShadow = true;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), glowMat);
    eyeL.position.set(-0.22, 3.65, 0.78);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.22;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75, 6), boneMat);
    hornL.position.set(-0.56, 4.0, 0.3);
    hornL.rotation.z = 0.55;
    const hornR = hornL.clone();
    hornR.position.x = 0.56;
    hornR.rotation.z = -0.55;

    // Left arm with heavy iron meat-hook
    armL.position.set(-1.55, 2.7, 0.12);
    const aL = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.65, 0.64), skinMat);
    aL.position.y = -0.75;
    aL.castShadow = true;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 8, 12, Math.PI * 1.4), rustyMetal);
    hook.position.set(0, -1.78, 0.28);
    hook.rotation.y = Math.PI / 2;
    armL.add(aL, hook);

    // Right arm holding GIANT CLEAVER BLADE
    armR.position.set(1.55, 2.7, 0.12);
    const aR = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.65, 0.64), skinMat);
    aR.position.y = -0.75;
    aR.castShadow = true;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 8), darkMetal);
    handle.position.set(0, -1.55, 0.55);
    handle.rotation.x = Math.PI / 2;
    const cleaver = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.92, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.82 })
    );
    cleaver.position.set(0, -1.65, 1.95);
    cleaver.castShadow = true;
    const cleaverEdge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.22), glowMat);
    cleaverEdge.position.set(0, -2.08, 1.95);
    armR.add(aR, handle, cleaver, cleaverEdge);

    bodyGroup.add(belly, apron, head, eyeL, eyeR, hornL, hornR);
  } else if (archetype === 'cryo') {
    // 4. FROST-BONE BEHEMOTH: Jagged crystal ice spires + glowing ribcage + horned frost crown
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.15,
      metalness: 0.2,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.85, 1.25), skinMat);
    torso.position.set(0, 2.25, 0.05);
    torso.castShadow = true;

    // Glowing ice-ribcage across front
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.55 - r * 0.14, 0.18, 1.36), boneMat);
      rib.position.set(0, 2.68 - r * 0.42, 0.10);
      bodyGroup.add(rib);
    }
    const frostHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glowMat);
    frostHeart.position.set(0, 2.32, 0.72);
    extraAnimated.push(frostHeart);

    // Jagged crystal ice spires jutting from back & shoulders
    const spireCoords = [
      [-1.3, 3.35, -0.1, 0.42, 1.75, 0.35],
      [1.3, 3.35, -0.1, 0.42, 1.75, -0.35],
      [-0.55, 3.6, -0.55, 0.36, 1.95, 0.15],
      [0.55, 3.6, -0.55, 0.36, 1.95, -0.15],
    ];
    for (const [sx, sy, sz, sr, sh, rz] of spireCoords) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 5), iceMat);
      spire.position.set(sx, sy, sz);
      spire.rotation.z = rz;
      spire.rotation.x = -0.22;
      spire.castShadow = true;
      bodyGroup.add(spire);
    }

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.96, 0.92), boneMat);
    head.position.set(0, 3.48, 0.26);
    head.castShadow = true;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), glowMat);
    eyeL.position.set(-0.22, 3.58, 0.74);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.22;

    // Massive frost-club arms
    for (const side of [-1, 1]) {
      const g = side < 0 ? armL : armR;
      g.position.set(side * 1.45, 2.65, 0.08);
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.6, 0.62), skinMat);
      a.position.y = -0.7;
      a.castShadow = true;
      const club = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), iceMat);
      club.position.y = -1.68;
      club.castShadow = true;
      g.add(a, club);
    }

    bodyGroup.add(torso, frostHeart, head, eyeL, eyeR);
  } else {
    // 5. OMEGA BIO-MECH TYRANT: Twin shoulder plasma cannons + 4 back tendrils + molten reactor core
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.95, 1.45), darkMetal);
    torso.position.set(0, 2.3, 0.05);
    torso.castShadow = true;

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 1), glowMat);
    core.position.set(0, 2.35, 0.85);
    extraAnimated.push(core);

    // Twin shoulder plasma cannons
    for (const side of [-1, 1]) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.85), darkMetal);
      mount.position.set(side * 1.38, 3.35, 0);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.55, 8), rustyMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(side * 1.38, 3.42, 0.75);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.24, 8), glowMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(side * 1.38, 3.42, 1.52);
      bodyGroup.add(mount, barrel, tip);

      // Cybernetic back tendrils
      for (const h of [0, 1]) {
        const tendril = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.1, 6), skinMat);
        tendril.position.set(side * (1.25 + h * 0.6), 2.85 + h * 0.55, -0.85);
        tendril.rotation.z = -side * (0.48 + h * 0.22);
        tendril.rotation.x = -0.35;
        bodyGroup.add(tendril);
      }
    }

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.98, 1.0), skinMat);
    head.position.set(0, 3.65, 0.25);
    head.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.2), glowMat);
    visor.position.set(0, 3.74, 0.76);
    const crownL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.92, 6), glowMat);
    crownL.position.set(-0.56, 4.32, 0.25);
    crownL.rotation.z = 0.28;
    const crownR = crownL.clone();
    crownR.position.x = 0.56;
    crownR.rotation.z = -0.28;

    for (const side of [-1, 1]) {
      const g = side < 0 ? armL : armR;
      g.position.set(side * 1.56, 2.55, 0.12);
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.7, 0.66), darkMetal);
      a.position.y = -0.75;
      a.castShadow = true;
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.82, 0.88), glowMat);
      fist.position.y = -1.68;
      g.add(a, fist);
    }

    bodyGroup.add(torso, core, head, visor, crownL, crownR);
  }

  bodyGroup.add(legL, legR, armL, armR);
  bodyGroup.scale.setScalar(s);
  root.add(bodyGroup);

  return {
    root,
    bodyGroup,
    armL,
    armR,
    legL,
    legR,
    skinMat,
    extraAnimated,
    archetype,
    glowColor,
  };
}

// Create curved wooden / explosive barrel with bold front HP plate & rotating 3D reward
export function createBarrelObject(sharedGeos, isExplosive, rewardType, rewardValue) {
  const group = new THREE.Group();

  const woodTex = createBarrelWoodTexture(isExplosive ? 'explosive' : 'wood');
  const mat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.55,
    metalness: 0.12,
  });
  const mesh = new THREE.Mesh(sharedGeos.barrelGeo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const hpCanvas = document.createElement('canvas');
  hpCanvas.width = 256;
  hpCanvas.height = 160;
  const hpTex = new THREE.CanvasTexture(hpCanvas);
  hpTex.colorSpace = THREE.SRGBColorSpace;
  const hpMat = new THREE.MeshBasicMaterial({
    map: hpTex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const hpPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.1), hpMat);
  hpPlate.position.set(0, 0.84, 0.98);
  group.add(hpPlate);

  const rewardMesh = createBarrelRewardMesh(rewardType, rewardValue);
  rewardMesh.position.set(0, 1.72, 0);
  group.add(rewardMesh);

  return {
    group,
    mesh,
    mat,
    hpCanvas,
    hpTex,
    hpPlate,
    rewardMesh,
  };
}
