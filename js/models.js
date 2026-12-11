// Stylized 3D procedural geometry & model factories for ZOMBORIE
// Designed for high-FPS InstancedMesh rendering + vibrant mobile-game silhouettes

import * as THREE from '../vendor/three.module.min.js';
import { createBarrelWoodTexture } from './textures.js';

// Lightweight pure-JS BufferGeometry merger (zero external addons, keeps draw calls minimal!)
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

// Shared stylized geometries (built once, zero per-frame allocations)
export function createSharedGeometries() {
  // Soldier Helmet: glossy rounded dome + flared rim visor
  const dome = new THREE.SphereGeometry(0.32, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  dome.translate(0, 1.32, 0);
  const rim = new THREE.CylinderGeometry(0.33, 0.36, 0.08, 12);
  rim.translate(0, 1.24, 0);
  const helmetGeo = mergeGeos([dome, rim]);

  const headGeo = new THREE.SphereGeometry(0.24, 10, 8);
  headGeo.translate(0, 1.16, 0);

  // Sculpted soldier torso + left/right sleeves + compact backpack
  const chest = new THREE.BoxGeometry(0.42, 0.48, 0.26);
  chest.translate(0, 0.80, 0);
  const shoulderL = new THREE.BoxGeometry(0.14, 0.36, 0.16);
  shoulderL.translate(-0.27, 0.80, -0.04);
  const shoulderR = new THREE.BoxGeometry(0.14, 0.36, 0.18);
  shoulderR.translate(0.26, 0.82, -0.10);
  const torsoGeo = mergeGeos([chest, shoulderL, shoulderR]);

  // Distinct left & right armored pants/legs + backpack pouch (navy tactical gear)
  const legL = new THREE.BoxGeometry(0.17, 0.52, 0.22);
  legL.translate(-0.11, 0.26, 0);
  const legR = new THREE.BoxGeometry(0.17, 0.52, 0.22);
  legR.translate(0.11, 0.26, 0);
  const pack = new THREE.BoxGeometry(0.28, 0.32, 0.14);
  pack.translate(0, 0.82, 0.19);
  const legsGeo = mergeGeos([legL, legR, pack]);

  // Stylized rifle with receiver + barrel + magazine
  const gBody = new THREE.BoxGeometry(0.10, 0.14, 0.48);
  gBody.translate(0.27, 0.84, -0.24);
  const gBarrel = new THREE.CylinderGeometry(0.032, 0.032, 0.38, 6);
  gBarrel.rotateX(Math.PI / 2);
  gBarrel.translate(0.27, 0.86, -0.58);
  const gunGeo = mergeGeos([gBody, gBarrel]);

  // Zombie parts (hunched green silhouette, outstretched dual arms, distinct legs, hat)
  const zHeadGeo = new THREE.SphereGeometry(0.29, 10, 8);
  zHeadGeo.translate(0, 1.24, 0.08);

  const zTorsoGeo = new THREE.BoxGeometry(0.48, 0.54, 0.30);
  zTorsoGeo.translate(0, 0.78, 0.02);

  const zArmL = new THREE.BoxGeometry(0.14, 0.14, 0.54);
  zArmL.translate(-0.30, 0.92, 0.30);
  const zArmR = new THREE.BoxGeometry(0.14, 0.14, 0.54);
  zArmR.translate(0.30, 0.92, 0.30);
  const zArmsGeo = mergeGeos([zArmL, zArmR]);

  const zLegL = new THREE.BoxGeometry(0.18, 0.52, 0.22);
  zLegL.translate(-0.12, 0.26, 0);
  const zLegR = new THREE.BoxGeometry(0.18, 0.52, 0.22);
  zLegR.translate(0.12, 0.26, 0);
  const zLegsGeo = mergeGeos([zLegL, zLegR]);

  const zHatBrim = new THREE.CylinderGeometry(0.38, 0.40, 0.05, 10);
  zHatBrim.translate(0, 1.46, 0.06);
  const zHatTop = new THREE.CylinderGeometry(0.20, 0.24, 0.16, 10);
  zHatTop.translate(0, 1.56, 0.06);
  const zHatGeo = mergeGeos([zHatBrim, zHatTop]);

  // Elongated plasma energy bolt (matches the glowing cyan teardrop bolts in the reference video!)
  const bulletGeo = new THREE.ConeGeometry(0.18, 1.15, 6);
  bulletGeo.rotateX(-Math.PI / 2);

  // Particle shard
  const particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);

  // Curved wooden barrel (LatheGeometry for real curved staves!)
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
    legsGeo,
    gunGeo,
    zHeadGeo,
    zTorsoGeo,
    zArmsGeo,
    zLegsGeo,
    zHatGeo,
    bulletGeo,
    particleGeo,
    barrelGeo,
  };
}

// Create a stylized 3D reward icon hovering on top of a barrel (rifle, minigun, plasma launcher, mini-troops, hero)
export function createBarrelRewardMesh(rewardType, rewardValue = 2) {
  const group = new THREE.Group();

  if (rewardType === 'troops') {
    const count = Math.min(3, Math.max(1, rewardValue >= 6 ? 3 : rewardValue >= 3 ? 2 : 1));
    const helmMat = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.25, metalness: 0.15 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd5b0, roughness: 0.6 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
    const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.6 });

    for (let i = 0; i < count; i++) {
      const m = new THREE.Group();
      const ox = count === 1 ? 0 : (i - (count - 1) / 2) * 0.55;
      m.position.set(ox, 0, count === 3 && i === 1 ? 0.2 : 0);

      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.22), pantMat);
      legs.position.y = 0.21;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.24), vestMat);
      torso.position.y = 0.62;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), skinMat);
      head.position.y = 0.96;
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), helmMat);
      helmet.position.y = 1.06;
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.52), gunMat);
      gun.position.set(0.22, 0.68, 0.18);

      m.add(legs, torso, head, helmet, gun);
      group.add(m);
    }
  } else if (rewardType === 'weapon') {
    // Stylized golden Assault Rifle / Heavy Weapon (just like the AK on top of barrel "60" in the video!)
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x92400e,
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.72,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: rewardValue >= 3 ? 0xff4d6d : rewardValue === 2 ? 0xff9f1c : 0x38e8ff,
      emissive: rewardValue >= 3 ? 0xff4d6d : rewardValue === 2 ? 0xff9f1c : 0x38e8ff,
      emissiveIntensity: 0.6,
    });

    const gun = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.24), goldMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8), darkMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.75, 0.04, 0);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.2), goldMat);
    stock.position.set(-0.68, -0.06, 0);
    stock.rotation.z = 0.15;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), darkMat);
    mag.position.set(0.14, -0.28, 0);
    mag.rotation.z = -0.25;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.14), accentMat);
    sight.position.set(0.05, 0.18, 0);

    gun.add(body, barrel, stock, mag, sight);
    gun.position.y = 0.65;
    gun.rotation.z = 0.18;
    group.add(gun);
  } else if (rewardType === 'hero') {
    // Golden Elite Mech/Captain trophy
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.3,
      roughness: 0.25,
      metalness: 0.75,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x38e8ff,
      emissive: 0x38e8ff,
      emissiveIntensity: 0.85,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.76, 0.48), armorMat);
    body.position.y = 0.52;
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), armorMat);
    helm.position.y = 1.08;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.22), visorMat);
    visor.position.set(0, 1.08, 0.24);
    const cannonL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.68, 8), visorMat);
    cannonL.rotation.x = Math.PI / 2;
    cannonL.position.set(-0.48, 0.64, 0.22);
    const cannonR = cannonL.clone();
    cannonR.position.x = 0.48;
    group.add(body, helm, visor, cannonL, cannonR);
  } else if (rewardType === 'explosive') {
    // Glowing danger flame icon
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const icon = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), flameMat);
    icon.position.y = 0.62;
    group.add(icon);
  }

  return group;
}

// Create a towering articulated 3D Level Boss (Mutant Juggernaut / Tyrant)
export function createBossMesh(bossConfig) {
  const root = new THREE.Group();
  const s = bossConfig.scale || 1.2;

  const skinMat = new THREE.MeshStandardMaterial({
    color: bossConfig.color || 0x4d7c0f,
    roughness: 0.55,
    metalness: 0.1,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.65,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xff2a55,
    emissive: 0xff1e42,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.3,
    metalness: 0.8,
  });

  const bodyGroup = new THREE.Group();

  // Heavy legs
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.3, 0.68), armorMat);
  legL.position.set(-0.58, 0.65, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = 0.58;

  // Massive hunched chest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.75, 1.3), skinMat);
  torso.position.set(0, 2.05, 0.08);
  torso.castShadow = true;

  // Chest plate & glowing reactor core
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.1, 1.38), armorMat);
  chestPlate.position.set(0, 2.15, 0.12);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glowMat);
  core.position.set(0, 2.18, 0.82);

  // Armored shoulder pauldrons with spikes
  const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.66, 10, 8), armorMat);
  pauldronL.position.set(-1.32, 2.7, 0.05);
  pauldronL.castShadow = true;
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 1.32;

  const spikeL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 6), spikeMat);
  spikeL.position.set(-1.45, 3.32, 0.05);
  spikeL.rotation.z = 0.3;
  const spikeR = spikeL.clone();
  spikeR.position.x = 1.45;
  spikeR.rotation.z = -0.3;

  // Head + glowing eyes + horns
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.92), skinMat);
  head.position.set(0, 3.25, 0.32);
  head.castShadow = true;

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.12), glowMat);
  eyeL.position.set(-0.22, 3.34, 0.78);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.22;

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.78), armorMat);
  jaw.position.set(0, 2.86, 0.42);

  // Articulated massive arms
  const armL = new THREE.Group();
  armL.position.set(-1.42, 2.45, 0.1);
  const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.75, 0.62), skinMat);
  armLMesh.position.y = -0.75;
  armLMesh.castShadow = true;
  const fistL = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.72, 0.82), armorMat);
  fistL.position.y = -1.55;
  fistL.castShadow = true;
  armL.add(armLMesh, fistL);

  const armR = new THREE.Group();
  armR.position.set(1.42, 2.45, 0.1);
  const armRMesh = armLMesh.clone();
  const fistR = fistL.clone();
  armR.add(armRMesh, fistR);

  bodyGroup.add(legL, legR, torso, chestPlate, core, pauldronL, pauldronR, spikeL, spikeR, head, eyeL, eyeR, jaw, armL, armR);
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
    baseColor: new THREE.Color(bossConfig.color || 0x4d7c0f),
  };
}

// Create a curved wooden barrel with front HP plate and 3D reward on top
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

  // Crisp front HP badge plane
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

  // Rotating 3D reward trophy on top of barrel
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
