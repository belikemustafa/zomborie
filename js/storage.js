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
      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        upgrades: { ...DEFAULT_SAVE.upgrades, ...(parsed.upgrades || {}) },
        settings: { ...DEFAULT_SAVE.settings, ...(parsed.settings || {}) },
        stars: { ...(parsed.stars || {}) },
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
