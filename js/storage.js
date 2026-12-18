// Persistent localStorage state for ZOMBORIE

import { UPGRADES } from './config.js';

const STORAGE_KEY = 'zomborie_save_v1';

const DEFAULT_SAVE = {
  coins: 150,
  unlockedLevel: 1,
  stars: {}, // { [levelId]: 1|2|3 }
  upgrades: {
    startTroops: 0,
    damage: 0,
    fireRate: 0,
    coinBonus: 0,
  },
  endlessBestWave: 0,
  endlessBestScore: 0,
  endlessBestKills: 0,
  selectedLevel: 1,
  endlessMapIndex: 0, // 0..4 or -1 for Dynamic Cycle
  settings: {
    sound: true,
    quality: 'high', // 'high' | 'medium'
    haptics: true,
  },
};

export class SaveManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return structuredClone(DEFAULT_SAVE);
      }

      const clampInt = (val, min, max, fallback) => {
        if (val === undefined || val === null || val === '') return fallback;
        const n = Number(val);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(min, Math.min(max, Math.floor(n)));
      };

      const rawUpgrades = parsed.upgrades && typeof parsed.upgrades === 'object' && !Array.isArray(parsed.upgrades)
        ? parsed.upgrades
        : {};
      const upgrades = {};
      for (const key of Object.keys(DEFAULT_SAVE.upgrades)) {
        const def = UPGRADES.find((u) => u.id === key);
        const maxLvl = def ? def.maxLevel : 0;
        const rawVal = Object.prototype.hasOwnProperty.call(rawUpgrades, key)
          ? rawUpgrades[key]
          : DEFAULT_SAVE.upgrades[key];
        upgrades[key] = clampInt(rawVal, 0, maxLvl, DEFAULT_SAVE.upgrades[key]);
      }

      const rawStars = parsed.stars && typeof parsed.stars === 'object' && !Array.isArray(parsed.stars)
        ? parsed.stars
        : {};
      const stars = {};
      for (let lvl = 1; lvl <= 15; lvl++) {
        const key = String(lvl);
        if (Object.prototype.hasOwnProperty.call(rawStars, key)) {
          stars[lvl] = clampInt(rawStars[key], 0, 3, 0);
        }
      }

      const rawSettings = parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
        ? parsed.settings
        : {};
      const settings = {
        sound: typeof rawSettings.sound === 'boolean' ? rawSettings.sound : DEFAULT_SAVE.settings.sound,
        quality: rawSettings.quality === 'high' || rawSettings.quality === 'medium'
          ? rawSettings.quality
          : DEFAULT_SAVE.settings.quality,
        haptics: typeof rawSettings.haptics === 'boolean' ? rawSettings.haptics : DEFAULT_SAVE.settings.haptics,
      };

      const unlockedLevel = clampInt(parsed.unlockedLevel, 1, 15, DEFAULT_SAVE.unlockedLevel);
      const selectedLevel = clampInt(parsed.selectedLevel, 1, 15, DEFAULT_SAVE.selectedLevel);

      return {
        coins: clampInt(parsed.coins, 0, Number.MAX_SAFE_INTEGER, DEFAULT_SAVE.coins),
        unlockedLevel,
        stars,
        upgrades,
        endlessBestWave: clampInt(parsed.endlessBestWave, 0, Number.MAX_SAFE_INTEGER, DEFAULT_SAVE.endlessBestWave),
        endlessBestScore: clampInt(parsed.endlessBestScore, 0, Number.MAX_SAFE_INTEGER, DEFAULT_SAVE.endlessBestScore),
        endlessBestKills: clampInt(parsed.endlessBestKills, 0, Number.MAX_SAFE_INTEGER, DEFAULT_SAVE.endlessBestKills),
        selectedLevel,
        endlessMapIndex: clampInt(parsed.endlessMapIndex, -1, 4, DEFAULT_SAVE.endlessMapIndex),
        settings,
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // ignore private-mode quota issues
    }
  }

  addCoins(amount) {
    this.data.coins = Math.max(0, Math.floor(this.data.coins + amount));
    this.save();
  }

  getUpgradeCost(upgradeId) {
    const def = UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return Infinity;
    const lvl = this.data.upgrades[upgradeId] || 0;
    if (lvl >= def.maxLevel) return Infinity;
    return Math.round(def.baseCost * Math.pow(def.costMult, lvl) / 10) * 10;
  }

  buyUpgrade(upgradeId) {
    const def = UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return false;
    const lvl = this.data.upgrades[upgradeId] || 0;
    if (lvl >= def.maxLevel) return false;
    const cost = this.getUpgradeCost(upgradeId);
    if (this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.data.upgrades[upgradeId] = lvl + 1;
    this.save();
    return true;
  }

  getStartingTroops() {
    return 4 + (this.data.upgrades.startTroops || 0) * 2;
  }

  getDamageMultiplier() {
    return 1 + (this.data.upgrades.damage || 0) * 0.12;
  }

  getFireRateMultiplier() {
    return 1 + (this.data.upgrades.fireRate || 0) * 0.08;
  }

  getCoinMultiplier() {
    return 1 + (this.data.upgrades.coinBonus || 0) * 0.15;
  }

  completeLevel(levelId, starsEarned) {
    const prev = this.data.stars[levelId] || 0;
    if (starsEarned > prev) {
      this.data.stars[levelId] = starsEarned;
    }
    if (levelId >= this.data.unlockedLevel && levelId < 15) {
      this.data.unlockedLevel = levelId + 1;
    }
    this.data.selectedLevel = Math.min(15, Math.max(this.data.selectedLevel, levelId + 1));
    this.save();
  }

  recordEndless(wave, score, kills) {
    let isNewBest = false;
    if (score > this.data.endlessBestScore) {
      this.data.endlessBestScore = Math.floor(score);
      isNewBest = true;
    }
    if (wave > this.data.endlessBestWave) {
      this.data.endlessBestWave = wave;
    }
    if (kills > this.data.endlessBestKills) {
      this.data.endlessBestKills = kills;
    }
    this.save();
    return isNewBest;
  }
}
