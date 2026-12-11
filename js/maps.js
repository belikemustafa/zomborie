// Infinite 3D Scrolling Environment Manager supporting 5 distinct handcrafted Maps

import * as THREE from '../vendor/three.module.min.js';
import { GAME_CONSTANTS, MAPS } from './config.js';
import { createRoadTexture, createSurfaceTexture, createSkyGradientTexture } from './textures.js';

const ARCH_SPACING = 28;
const ARCH_COUNT = 6;
const SIDE_PROP_SPACING = 22;
const SIDE_PROP_COUNT = 7;

export class WorldEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.currentMapIndex = -1;
    this.roadTex = null;
    this.surfaceTex = null;
    this.arches = [];
    this.sideProps = [];
    this.ambientParticles = null;
    this.ambientPositions = null;
    this.ambientMode = 'none';
    this.elapsed = 0;

    // Lights
    this.hemiLight = new THREE.HemisphereLight(0x9bdcff, 0x3b4d6b, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff8eb, 2.05);
    this.sunLight.position.set(18, 34, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.camera.left = -18;
    this.sunLight.shadow.camera.right = 18;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -64;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.sunLight.target.position.set(0, 0, -24);

    // Sky backdrop dome
    this.skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(185, 16, 12), this.skyMat);
    this.scene.add(this.skyDome);

    // Road deck + underside structure
    const roadW = GAME_CONSTANTS.ROAD_WIDTH;
    const roadLen = 175;
    this.roadMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.06 });
    this.roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(roadW, roadLen), this.roadMat);
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.set(0, 0, -64);
    this.roadMesh.receiveShadow = true;
    this.group.add(this.roadMesh);

    // Thick deck slab beneath road so edges have 3D thickness
    this.slabMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
    this.slabMesh = new THREE.Mesh(new THREE.BoxGeometry(roadW + 1.2, 1.3, roadLen), this.slabMat);
    this.slabMesh.position.set(0, -0.68, -64);
    this.group.add(this.slabMesh);

    // Side curbs
    this.curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
    const curbGeo = new THREE.BoxGeometry(0.62, 0.34, roadLen);
    this.curbL = new THREE.Mesh(curbGeo, this.curbMat);
    this.curbL.position.set(-(roadW / 2 + 0.25), 0.16, -64);
    this.curbL.receiveShadow = true;
    this.curbR = this.curbL.clone();
    this.curbR.position.x = roadW / 2 + 0.25;
    this.group.add(this.curbL, this.curbR);

    // Continuous side railings
    this.railMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.45 });
    const topRailGeo = new THREE.BoxGeometry(0.22, 0.18, roadLen);
    const midRailGeo = new THREE.BoxGeometry(0.14, 0.12, roadLen);
    for (const side of [-1, 1]) {
      const rx = side * (roadW / 2 + 0.42);
      const topR = new THREE.Mesh(topRailGeo, this.railMat);
      topR.position.set(rx, 1.25, -64);
      topR.castShadow = true;
      const midR = new THREE.Mesh(midRailGeo, this.railMat);
      midR.position.set(rx, 0.72, -64);
      this.group.add(topR, midR);
    }

    // Water / canyon / lava / city-floor plane far below the bridge
    this.surfaceMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25 });
    this.surfaceMesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 260), this.surfaceMat);
    this.surfaceMesh.rotation.x = -Math.PI / 2;
    this.surfaceMesh.position.set(0, -7.5, -72);
    this.group.add(this.surfaceMesh);

    // Dynamic themed containers
    this.archContainer = new THREE.Group();
    this.sideContainer = new THREE.Group();
    this.group.add(this.archContainer, this.sideContainer);

    // Ambient weather particles (snow / rain / dust / embers)
    this._initAmbientParticles();

    // Load Map 0 initially
    this.setMap(0);
  }

  setShadowQuality(high) {
    this.sunLight.castShadow = true;
    const size = high ? 1024 : 512;
    if (this.sunLight.shadow.mapSize.width !== size) {
      this.sunLight.shadow.mapSize.width = size;
      this.sunLight.shadow.mapSize.height = size;
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  _initAmbientParticles() {
    const count = 140;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 32;
      pos[i * 3 + 1] = Math.random() * 18;
      pos[i * 3 + 2] = -Math.random() * 88 + 8;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.28,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    this.ambientPositions = pos;
    this.ambientParticles = new THREE.Points(geo, mat);
    this.ambientParticles.visible = false;
    this.scene.add(this.ambientParticles);
  }

  setMap(mapIndex) {
    const idx = ((mapIndex % MAPS.length) + MAPS.length) % MAPS.length;
    if (this.currentMapIndex === idx) return;
    this.currentMapIndex = idx;
    const theme = MAPS[idx];

    // Sky & Fog
    this.skyMat.map = createSkyGradientTexture(theme.skyTop, theme.skyBottom);
    this.skyMat.needsUpdate = true;
    this.scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);
    this.scene.background = new THREE.Color(theme.fogColor);

    // Lighting
    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;

    // Road & Bridge colors
    this.roadTex = createRoadTexture(theme);
    this.roadMat.map = this.roadTex;
    this.roadMat.needsUpdate = true;
    this.curbMat.color.setHex(theme.curbColor);
    this.railMat.color.setHex(theme.railColor);
    this.railMat.emissive.setHex(theme.id === 'neon_overpass' ? 0x06b6d4 : 0x000000);
    this.railMat.emissiveIntensity = theme.id === 'neon_overpass' ? 0.55 : 0;

    // Lower surface
    this.surfaceTex = createSurfaceTexture(theme.waterType);
    this.surfaceMat.map = this.surfaceTex;
    this.surfaceMat.color.setHex(theme.waterType === 'lava' ? 0xffffff : 0xdbeafe);
    this.surfaceMat.emissive.setHex(theme.waterEmissive);
    this.surfaceMat.emissiveIntensity = theme.waterType === 'lava' ? 0.85 : 0.25;
    this.surfaceMat.needsUpdate = true;

    // Rebuild scrolling towers/arches & off-road scenery props
    this._rebuildArchitecture(theme);
    this._configureAmbientParticles(theme.ambientParticle);
  }

  _configureAmbientParticles(mode) {
    this.ambientMode = mode;
    if (mode === 'none') {
      this.ambientParticles.visible = false;
      return;
    }
    this.ambientParticles.visible = true;
    const mat = this.ambientParticles.material;
    if (mode === 'snow') {
      mat.color.setHex(0xf0f9ff);
      mat.size = 0.32;
      mat.opacity = 0.85;
    } else if (mode === 'rain') {
      mat.color.setHex(0x67e8f9);
      mat.size = 0.22;
      mat.opacity = 0.65;
    } else if (mode === 'dust') {
      mat.color.setHex(0xfde68a);
      mat.size = 0.28;
      mat.opacity = 0.55;
    } else if (mode === 'embers') {
      mat.color.setHex(0xfb923c);
      mat.size = 0.34;
      mat.opacity = 0.9;
    }
  }

  _clearGroup(grp) {
    while (grp.children.length > 0) {
      const c = grp.children[0];
      grp.remove(c);
    }
  }

  _rebuildArchitecture(theme) {
    this._clearGroup(this.archContainer);
    this._clearGroup(this.sideContainer);
    this.arches = [];
    this.sideProps = [];

    const halfW = GAME_CONSTANTS.ROAD_HALF;
    const towerMat = new THREE.MeshStandardMaterial({
      color: theme.towerColor,
      roughness: 0.38,
      metalness: 0.42,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: theme.towerAccent,
      emissive: theme.id === 'neon_overpass' || theme.id === 'volcanic_citadel' ? theme.towerAccent : 0x000000,
      emissiveIntensity: theme.id === 'neon_overpass' ? 1.1 : theme.id === 'volcanic_citadel' ? 0.9 : 0,
      roughness: 0.3,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: theme.railColor, roughness: 0.45, metalness: 0.4 });

    for (let i = 0; i < ARCH_COUNT; i++) {
      const arch = new THREE.Group();
      const z = 12 - i * ARCH_SPACING;
      arch.position.z = z;

      // Iconic tall left & right bridge pylons (matching the huge red towers in the reference Short!)
      const pylonX = halfW + 1.15;
      const pylonGeo = new THREE.BoxGeometry(1.45, 22, 1.55);
      const pylonL = new THREE.Mesh(pylonGeo, towerMat);
      pylonL.position.set(-pylonX, 7.5, 0);
      pylonL.castShadow = true;
      const pylonR = pylonL.clone();
      pylonR.position.x = pylonX;

      // Grounded balcony/pedestal rings around each pylon base (seen right on the Crimson Bridge!)
      const baseGeo = new THREE.CylinderGeometry(1.35, 1.55, 0.8, 10);
      const baseL = new THREE.Mesh(baseGeo, accentMat);
      baseL.position.set(-pylonX, 0.25, 0);
      const baseR = baseL.clone();
      baseR.position.x = pylonX;

      // Overhead cross-beam connecting towers
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(pylonX * 2 + 1.6, 1.1, 1.1), towerMat);
      crossBeam.position.set(0, 15.8, 0);

      arch.add(pylonL, pylonR, baseL, baseR, crossBeam);

      // Style-specific details
      if (theme.archStyle === 'suspension') {
        // Golden Gate vertical cables & railing posts along span
        const cableMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, metalness: 0.5 });
        for (let k = 1; k <= 3; k++) {
          const cz = -k * (ARCH_SPACING / 4);
          for (const side of [-1, 1]) {
            const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 10.5, 6), cableMat);
            rope.position.set(side * (halfW + 0.55), 5.6, cz);
            arch.add(rope);
          }
        }
      } else if (theme.archStyle === 'neon') {
        // Glowing neon light strip under overhead arch & side vertical light strips
        const strip = new THREE.Mesh(new THREE.BoxGeometry(pylonX * 1.9, 0.22, 0.28), accentMat);
        strip.position.set(0, 15.1, 0);
        const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 12, 0.25), accentMat);
        stripL.position.set(-pylonX + 0.78, 6.5, 0);
        const stripR = stripL.clone();
        stripR.position.x = pylonX - 0.78;
        arch.add(strip, stripL, stripR);
      } else if (theme.archStyle === 'citadel') {
        // Flaming volcanic braziers perched on each bridge pillar
        const fireGeo = new THREE.OctahedronGeometry(0.65, 0);
        const fireL = new THREE.Mesh(fireGeo, accentMat);
        fireL.position.set(-pylonX + 0.5, 3.6, 0.7);
        const fireR = fireL.clone();
        fireR.position.x = pylonX - 0.5;
        arch.add(fireL, fireR);
      } else if (theme.archStyle === 'arctic') {
        // Snow caps on tower bases + icy diagonal struts
        const strutGeo = new THREE.BoxGeometry(0.28, 4.5, 0.28);
        const sL = new THREE.Mesh(strutGeo, accentMat);
        sL.position.set(-pylonX + 0.9, 13.6, 0);
        sL.rotation.z = -0.55;
        const sR = sL.clone();
        sR.position.x = pylonX - 0.9;
        sR.rotation.z = 0.55;
        arch.add(sL, sR);
      } else if (theme.archStyle === 'truss') {
        // Industrial yellow warning bands on canyon viaduct towers
        const band = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.85, 1.66), accentMat);
        band.position.set(-pylonX, 2.4, 0);
        const bandR = band.clone();
        bandR.position.x = pylonX;
        arch.add(band, bandR);
      }

      // Rail posts between towers
      for (let p = 0; p < 4; p++) {
        const pz = -p * (ARCH_SPACING / 4);
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.45, 0.22), postMat);
          post.position.set(side * (halfW + 0.42), 0.7, pz);
          arch.add(post);
        }
      }

      this.archContainer.add(arch);
      this.arches.push(arch);
    }

    // Off-bridge distant scenic props (skyscrapers, mesas, icebergs, basalt spires, ocean buoys/islands)
    for (let i = 0; i < SIDE_PROP_COUNT; i++) {
      const pair = new THREE.Group();
      pair.position.z = 8 - i * SIDE_PROP_SPACING;

      for (const side of [-1, 1]) {
        const dist = 16 + ((i * 7 + (side > 0 ? 5 : 2)) % 14);
        const prop = this._createSideSceneryProp(theme, i, side);
        if (prop) {
          prop.position.set(side * dist, -7.5, 0);
          pair.add(prop);
        }
      }
      this.sideContainer.add(pair);
      this.sideProps.push(pair);
    }
  }

  _createSideSceneryProp(theme, idx, side) {
    if (theme.waterType === 'city') {
      const h = 14 + ((idx * 13 + (side > 0 ? 7 : 3)) % 22);
      const w = 5 + ((idx * 5) % 5);
      const bldgMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.3 });
      const grp = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bldgMat);
      box.position.y = h / 2;
      const neonColor = (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? 0x22d3ee : 0xf43f5e;
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.2, 0.45, w + 0.2),
        new THREE.MeshBasicMaterial({ color: neonColor })
      );
      crown.position.y = h - 0.5;
      grp.add(box, crown);
      return grp;
    }
    if (theme.waterType === 'canyon') {
      const h = 12 + ((idx * 11) % 16);
      const r = 5 + ((idx * 3) % 5);
      const mesa = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.65, r, h, 7),
        new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xb45309 : 0x9a3412, roughness: 0.9 })
      );
      mesa.position.y = h / 2;
      return mesa;
    }
    if (theme.waterType === 'ice') {
      const h = 5 + ((idx * 7) % 10);
      const r = 4 + ((idx * 5) % 5);
      const berg = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 5),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.35, metalness: 0.1 })
      );
      berg.position.y = h / 2 - 1;
      return berg;
    }
    if (theme.waterType === 'lava') {
      const h = 11 + ((idx * 9) % 15);
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(3.4, h, 6),
        new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 })
      );
      spire.position.y = h / 2;
      return spire;
    }
    // Ocean: subtle distant rocky islets / ships silhouettes
    if (idx % 2 === 0) {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(3.5 + (idx % 3), 0),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
      );
      rock.scale.set(1.6, 0.55, 1.3);
      rock.position.y = 0.2;
      return rock;
    }
    return null;
  }

  update(dt, scrollSpeed) {
    this.elapsed += dt;

    // Scroll road texture smoothly (matching exact world units so it never slips!)
    if (this.roadTex) {
      // Road plane length is 175 with repeat.y = 14 => 12.5 world units per tile
      this.roadTex.offset.y += (scrollSpeed * dt) / 12.5;
    }
    if (this.surfaceTex) {
      this.surfaceTex.offset.y += (scrollSpeed * dt) / 22;
      this.surfaceTex.offset.x = Math.sin(this.elapsed * 0.35) * 0.06;
    }

    // Scroll bridge towers/arches
    const totalArchSpan = ARCH_COUNT * ARCH_SPACING;
    for (let i = 0; i < this.arches.length; i++) {
      const arch = this.arches[i];
      arch.position.z += scrollSpeed * dt;
      if (arch.position.z > 24) {
        arch.position.z -= totalArchSpan;
      }
    }

    // Scroll off-bridge scenery props
    const totalPropSpan = SIDE_PROP_COUNT * SIDE_PROP_SPACING;
    for (let i = 0; i < this.sideProps.length; i++) {
      const prop = this.sideProps[i];
      prop.position.z += scrollSpeed * 0.85 * dt;
      if (prop.position.z > 24) {
        prop.position.z -= totalPropSpan;
      }
    }

    // Animate ambient weather particles
    if (this.ambientParticles.visible && this.ambientPositions) {
      const pos = this.ambientPositions;
      const count = pos.length / 3;
      const mode = this.ambientMode;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        pos[i3 + 2] += scrollSpeed * 0.7 * dt;
        if (mode === 'snow') {
          pos[i3 + 1] -= 3.2 * dt;
          pos[i3] += Math.sin(this.elapsed * 2 + i) * 0.9 * dt;
        } else if (mode === 'rain') {
          pos[i3 + 1] -= 22 * dt;
        } else if (mode === 'embers') {
          pos[i3 + 1] += 3.8 * dt;
          pos[i3] += Math.cos(this.elapsed * 2.5 + i) * 1.1 * dt;
        } else if (mode === 'dust') {
          pos[i3] += 3.5 * dt;
        }

        if (pos[i3 + 2] > 14 || pos[i3 + 1] < -2 || pos[i3 + 1] > 20 || pos[i3] > 20) {
          pos[i3] = (Math.random() - 0.5) * 30;
          pos[i3 + 1] = mode === 'embers' ? Math.random() * 2 : 12 + Math.random() * 8;
          pos[i3 + 2] = -Math.random() * 84;
        }
      }
      this.ambientParticles.geometry.attributes.position.needsUpdate = true;
    }
  }
}
