// Studio Mobile UI Controller & Bootstrap for ZOMBORIE (Custom SVG icons, zero emojis)

import { LEVELS, MAPS, UPGRADES, GAME_CONSTANTS } from './config.js';
import { SaveManager } from './storage.js';
import { SoundEngine } from './audio.js';
import { ZomborieGame } from './game.js';

const $ = (id) => document.getElementById(id);

const UPGRADE_SVGS = {
  troops: `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4C7.2 4 4 7.4 4 12.2V14h16v-1.8C20 7.4 16.8 4 12 4zm-9 11.5h18a1.5 1.5 0 0 1 0 3H3a1.5 1.5 0 0 1 0-3z"/></svg>`,
  damage: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/></svg>`,
  rate: `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>`,
  coin: `<svg width="22" height="22" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#f59e0b" stroke="#78350f" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="#fde047"/></svg>`,
};

const LOCK_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-3a2 2 0 1 1 4 0v3h-4V7z"/></svg>`;

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

class ZomborieUI {
  constructor() {
    this.save = new SaveManager();
    this.sound = new SoundEngine(this.save.data.settings.sound);
    this.lastHud = {};
    this.bannerTimeout = null;
    this.resultAction = 'next';

    this.game = new ZomborieGame({
      canvas: $('game-canvas'),
      popupLayer: $('popup-layer'),
      save: this.save,
      sound: this.sound,
      onHudUpdate: (data) => this.updateHud(data),
      onEvent: (type, payload) => this.handleEvent(type, payload),
    });

    this._bindButtons();
    this.refreshMenu();
    this._registerServiceWorker();
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  _bindButtons() {
    $('btn-play-campaign').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      const lvlId = this.save.data.selectedLevel || this.save.data.unlockedLevel || 1;
      this.game.startCampaign(lvlId);
    });

    $('btn-play-endless').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      this._openModal('modal-endless');
      this._renderEndlessMapChoices();
    });

    $('btn-start-endless-go').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      this._closeAllModals();
      this.game.startEndless(this.save.data.endlessMapIndex);
    });

    $('btn-open-maps').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      this._renderCampaignMaps();
      this._openModal('modal-maps');
    });

    $('btn-open-armory').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      this._renderArmory();
      this._openModal('modal-armory');
    });

    $('btn-open-settings').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playClick();
      this._syncSettingsUI();
      this._openModal('modal-settings');
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this._closeAllModals();
      });
    });

    $('btn-pause').addEventListener('click', () => {
      this.sound.playClick();
      this.game.pause();
    });

    $('btn-resume').addEventListener('click', () => {
      this.sound.playClick();
      this.game.resume();
    });

    $('btn-restart').addEventListener('click', () => {
      this.sound.playClick();
      this._closeAllModals();
      if (this.game.mode === 'endless') {
        this.game.startEndless(this.save.data.endlessMapIndex);
      } else {
        this.game.startCampaign(this.game.currentLevel.id);
      }
    });

    $('btn-quit-menu').addEventListener('click', () => {
      this.sound.playClick();
      this._closeAllModals();
      this.game.returnToMenu();
      this.showScreen('screen-home');
      this.refreshMenu();
    });

    $('btn-result-primary').addEventListener('click', () => {
      this.sound.playClick();
      if (this.resultAction === 'next') {
        const nextId = Math.min(15, this.game.currentLevel.id + 1);
        this.save.data.selectedLevel = nextId;
        this.save.save();
        this.game.startCampaign(nextId);
      } else if (this.resultAction === 'retry-endless') {
        this.game.startEndless(this.save.data.endlessMapIndex);
      } else {
        this.game.startCampaign(this.game.currentLevel.id);
      }
    });

    $('btn-result-armory').addEventListener('click', () => {
      this.sound.playClick();
      this.game.returnToMenu();
      this.showScreen('screen-home');
      this.refreshMenu();
      this._renderArmory();
      this._openModal('modal-armory');
    });

    $('btn-result-home').addEventListener('click', () => {
      this.sound.playClick();
      this.game.returnToMenu();
      this.showScreen('screen-home');
      this.refreshMenu();
    });

    $('toggle-sound').addEventListener('click', () => {
      const next = !this.save.data.settings.sound;
      this.save.data.settings.sound = next;
      this.save.save();
      this.sound.setEnabled(next);
      this.sound.playClick();
      this._syncSettingsUI();
    });

    $('toggle-quality').addEventListener('click', () => {
      const next = this.save.data.settings.quality === 'high' ? 'medium' : 'high';
      this.save.data.settings.quality = next;
      this.save.save();
      this.game.applyQuality(next);
      this.sound.playClick();
      this._syncSettingsUI();
    });

    $('toggle-haptics').addEventListener('click', () => {
      const next = !this.save.data.settings.haptics;
      this.save.data.settings.haptics = next;
      this.save.save();
      this.sound.playClick();
      this._syncSettingsUI();
    });
  }

  showScreen(screenId) {
    ['screen-home', 'screen-hud', 'screen-result'].forEach((id) => {
      $(id).classList.toggle('active', id === screenId);
    });
  }

  _openModal(modalId) {
    this._closeAllModals();
    $(modalId).classList.add('active');
  }

  _closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.remove('active'));
  }

  refreshMenu() {
    const d = this.save.data;
    const selLvl = LEVELS[(d.selectedLevel || 1) - 1] || LEVELS[0];
    const map = MAPS[selLvl.mapIndex];

    $('home-coins').textContent = d.coins.toLocaleString();
    $('home-level-badge').textContent = `STAGE ${selLvl.id} • ${map.name.toUpperCase()}`;
    $('home-endless-best').textContent = d.endlessBestWave > 0
      ? `BEST W${d.endlessBestWave}`
      : `${GAME_CONSTANTS.ENDLESS_TROOP_CAP} CAP`;

    const canBuy = UPGRADES.some((u) => d.coins >= this.save.getUpgradeCost(u.id));
    $('armory-dot').style.display = canBuy ? 'block' : 'none';

    this.game.previewMap(selLvl.mapIndex);
  }

  _renderCampaignMaps() {
    const container = $('maps-list');
    container.innerHTML = '';
    const d = this.save.data;

    MAPS.forEach((map, mIdx) => {
      const card = document.createElement('div');
      card.className = 'world-card';

      const header = document.createElement('div');
      header.className = 'world-header';
      header.style.background = map.previewGradient;
      header.innerHTML = `
        <span class="world-badge">${map.badge}</span>
        <div class="world-title">${map.name}</div>
      `;
      card.appendChild(header);

      const row = document.createElement('div');
      row.className = 'level-grid';
      const worldLevels = LEVELS.filter((l) => l.mapIndex === mIdx);

      worldLevels.forEach((lvl) => {
        const unlocked = lvl.id <= d.unlockedLevel;
        const stars = Math.max(0, Math.min(3, Math.floor(Number(d.stars[lvl.id]) || 0)));
        const selected = lvl.id === d.selectedLevel;

        const btn = document.createElement('button');
        btn.className = `lvl-tile ${unlocked ? 'unlocked' : 'locked'} ${selected ? 'selected' : ''}`;
        btn.disabled = !unlocked;
        btn.innerHTML = `
          <div class="lvl-num">${unlocked ? lvl.id : LOCK_SVG}</div>
          <div class="lvl-name">${lvl.name}</div>
          <div class="lvl-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
        `;
        if (unlocked) {
          btn.addEventListener('click', () => {
            this.sound.playClick();
            this.save.data.selectedLevel = lvl.id;
            this.save.save();
            this._closeAllModals();
            this.refreshMenu();
            this.game.startCampaign(lvl.id);
          });
        }
        row.appendChild(btn);
      });

      card.appendChild(row);
      container.appendChild(card);
    });
  }

  _renderEndlessMapChoices() {
    const list = $('endless-map-grid');
    list.innerHTML = '';
    const currentSel = this.save.data.endlessMapIndex;

    const options = [
      { idx: -1, name: 'Cycle All', sub: 'ROTATE ON BOSS', grad: 'linear-gradient(135deg, #334155, #b91c1c, #0e7490)' },
      ...MAPS.map((m, idx) => ({ idx, name: m.name, sub: m.badge, grad: m.previewGradient })),
    ];

    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.className = `endless-map-chip ${currentSel === opt.idx ? 'selected' : ''}`;
      btn.style.background = opt.grad;
      btn.innerHTML = `<div class="chip-name">${opt.name}</div><div class="chip-sub">${opt.sub}</div>`;
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this.save.data.endlessMapIndex = opt.idx;
        this.save.save();
        if (opt.idx >= 0) this.game.previewMap(opt.idx);
        this._renderEndlessMapChoices();
      });
      list.appendChild(btn);
    });
  }

  _renderArmory() {
    const list = $('armory-list');
    list.innerHTML = '';
    $('armory-coins').textContent = this.save.data.coins.toLocaleString();

    UPGRADES.forEach((u) => {
      const lvl = Math.max(0, Math.min(u.maxLevel, Math.floor(Number(this.save.data.upgrades[u.id]) || 0)));
      const isMax = lvl >= u.maxLevel;
      const cost = this.save.getUpgradeCost(u.id);
      const affordable = !isMax && this.save.data.coins >= cost;

      const row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML = `
        <div class="upg-icon">${UPGRADE_SVGS[u.icon] || ''}</div>
        <div class="upg-info">
          <div class="upg-title">${u.name} <span class="upg-lvl">LV ${lvl}/${u.maxLevel}</span></div>
          <div class="upg-stat">${u.effectText(lvl)}</div>
        </div>
        <button class="upg-buy ${affordable ? 'can-buy' : ''}" ${affordable ? '' : 'disabled'}>
          ${isMax ? 'MAX' : `${cost}`}
        </button>
      `;

      row.querySelector('.upg-buy').addEventListener('click', () => {
        if (this.save.buyUpgrade(u.id)) {
          this.sound.playGateFlip();
          this._renderArmory();
          this.refreshMenu();
        }
      });
      list.appendChild(row);
    });
  }

  _syncSettingsUI() {
    const s = this.save.data.settings;
    $('toggle-sound').textContent = s.sound ? 'ON' : 'OFF';
    $('toggle-sound').classList.toggle('is-on', s.sound);
    $('toggle-sound').setAttribute('aria-pressed', String(Boolean(s.sound)));
    $('toggle-quality').textContent = s.quality === 'high' ? 'HIGH' : 'MED';
    $('toggle-quality').classList.toggle('is-on', s.quality === 'high');
    $('toggle-quality').setAttribute('aria-pressed', String(s.quality === 'high'));
    $('toggle-haptics').textContent = s.haptics ? 'ON' : 'OFF';
    $('toggle-haptics').classList.toggle('is-on', s.haptics);
    $('toggle-haptics').setAttribute('aria-pressed', String(Boolean(s.haptics)));
  }

  _showBanner(title, subtitle = '', tone = 'info') {
    const el = $('hud-banner');
    $('hud-banner-title').textContent = title;
    $('hud-banner-sub').textContent = subtitle;
    el.className = `hud-banner show tone-${tone}`;
    clearTimeout(this.bannerTimeout);
    this.bannerTimeout = setTimeout(() => {
      el.classList.remove('show');
    }, 2200);
  }

  handleEvent(type, payload = {}) {
    if (type === 'RUN_STARTED') {
      this._closeAllModals();
      this.showScreen('screen-hud');
      $('drag-hint').classList.remove('hidden');
      $('hud-boss-wrap').classList.remove('active');
      $('hud-progress-wrap').style.display = 'flex';
      if (payload.mode === 'campaign') {
        $('hud-stage-tag').textContent = `STAGE ${payload.level.id} • ${payload.map.name}`;
        this._showBanner(`STAGE ${payload.level.id}`, payload.level.name.toUpperCase(), 'info');
      } else {
        $('hud-stage-tag').textContent = `ENDLESS • ${payload.map.name}`;
        this._showBanner('ENDLESS', `CAP ${GAME_CONSTANTS.ENDLESS_TROOP_CAP} • SURVIVE`, 'endless');
      }
      return;
    }

    if (type === 'FIRST_MOVE') {
      $('drag-hint').classList.add('hidden');
      return;
    }

    if (type === 'BOSS_WARNING') {
      $('hud-boss-wrap').classList.add('active');
      $('hud-progress-wrap').style.display = 'none';
      this._showBanner('BOSS INCOMING', payload.name, 'boss');
      return;
    }

    if (type === 'THREAT_UP') {
      this._showBanner(`MINUTE ${payload.minute}`, 'HORDE THREAT ESCALATING', 'boss');
      return;
    }

    if (type === 'WAVE_BANNER') {
      this._showBanner(`WAVE ${payload.wave}`, 'DEFEND THE BRIDGE', 'endless');
      return;
    }

    if (type === 'MAP_SHIFT') {
      $('hud-stage-tag').textContent = `ENDLESS • ${payload.map.name}`;
      $('hud-boss-wrap').classList.remove('active');
      $('hud-progress-wrap').style.display = 'flex';
      this._showBanner('SECTOR CLEARED', payload.map.name.toUpperCase(), 'good');
      return;
    }

    if (type === 'PAUSED') {
      this._openModal('modal-pause');
      return;
    }

    if (type === 'RESUMED') {
      this._closeAllModals();
      return;
    }

    if (type === 'VICTORY') {
      this.showScreen('screen-result');
      $('result-card').className = 'result-card is-victory';
      $('result-title').textContent = 'VICTORY';
      $('result-sub').textContent = `STAGE ${payload.level.id} • ${payload.level.name}`;
      $('result-stars').style.display = 'flex';
      $('result-stars').innerHTML = [1, 2, 3].map((n) => `<span class="star ${n <= payload.stars ? 'earned' : ''}">★</span>`).join('');
      $('stat-a-label').textContent = 'KILLS';
      $('stat-a-val').textContent = payload.kills;
      $('stat-b-label').textContent = 'TROOPS';
      $('stat-b-val').textContent = payload.troopsLeft;
      $('stat-c-label').textContent = 'GOLD';
      $('stat-c-val').textContent = `+${payload.coins}`;

      this.resultAction = payload.level.id < 15 ? 'next' : 'retry';
      $('btn-result-primary').querySelector('.btn-label').textContent = payload.level.id < 15 ? `STAGE ${payload.level.id + 1}` : 'REPLAY';
      return;
    }

    if (type === 'DEFEAT') {
      this.showScreen('screen-result');
      $('result-card').className = 'result-card is-defeat';
      $('result-title').textContent = 'OVERRUN';
      $('result-sub').textContent = `STAGE ${payload.level.id} FAILED`;
      $('result-stars').style.display = 'none';
      $('stat-a-label').textContent = 'KILLS';
      $('stat-a-val').textContent = payload.kills;
      $('stat-b-label').textContent = 'STAGE';
      $('stat-b-val').textContent = payload.level.id;
      $('stat-c-label').textContent = 'GOLD';
      $('stat-c-val').textContent = `+${payload.coins}`;
      this.resultAction = 'retry';
      $('btn-result-primary').querySelector('.btn-label').textContent = 'RETRY';
      return;
    }

    if (type === 'ENDLESS_OVER') {
      this.showScreen('screen-result');
      $('result-card').className = 'result-card is-endless';
      $('result-title').textContent = payload.isNewBest ? 'NEW RECORD' : 'RUN OVER';
      $('result-sub').textContent = `TIME ${formatClock(payload.timeSec)} • WAVE ${payload.wave}`;
      $('result-stars').style.display = 'none';
      $('stat-a-label').textContent = 'SCORE';
      $('stat-a-val').textContent = payload.score.toLocaleString();
      $('stat-b-label').textContent = 'KILLS';
      $('stat-b-val').textContent = payload.kills;
      $('stat-c-label').textContent = 'GOLD';
      $('stat-c-val').textContent = `+${payload.coins}`;
      this.resultAction = 'retry-endless';
      $('btn-result-primary').querySelector('.btn-label').textContent = 'RUN AGAIN';
    }
  }

  updateHud(d) {
    const prev = this.lastHud;

    const isCapped = Number.isFinite(d.cap);
    const troopStr = isCapped ? `${d.troops}/${d.cap}` : `${d.troops}`;
    if (d.force || prev.troopStr !== troopStr) {
      $('hud-troops').textContent = troopStr;
      $('hud-troop-pill').classList.toggle('is-capped', isCapped && d.troops >= d.cap);
      prev.troopStr = troopStr;
    }

    const pwrStr = d.powerMult > 1.04 ? `PWR ×${d.powerMult.toFixed(1)}` : d.weaponName;
    if (d.force || prev.pwrStr !== pwrStr) {
      $('hud-power-tag').textContent = pwrStr;
      prev.pwrStr = pwrStr;
    }

    if (d.force || prev.coins !== d.coins) {
      $('hud-coins').textContent = d.coins;
      prev.coins = d.coins;
    }

    if (d.bossActive) {
      $('hud-boss-wrap').classList.add('active');
      $('hud-progress-wrap').style.display = 'none';
      if (prev.bossName !== d.bossName) {
        $('hud-boss-name').textContent = d.bossName;
        prev.bossName = d.bossName;
      }
      if (prev.bossHp !== d.bossHp) {
        $('hud-boss-hp-text').textContent = `${d.bossHp}`;
        const pct = Math.max(0, Math.min(100, (d.bossHp / Math.max(1, d.bossMaxHp)) * 100));
        $('hud-boss-fill').style.width = `${pct.toFixed(1)}%`;
        prev.bossHp = d.bossHp;
      }
    } else {
      const pct = Math.round(d.progress * 100);
      if (d.force || prev.pct !== pct || prev.wave !== d.wave || prev.runSec !== d.runSec) {
        $('hud-progress-fill').style.width = `${pct}%`;
        $('hud-progress-label').textContent = d.mode === 'endless'
          ? `${formatClock(d.runSec)} • W${d.wave}`
          : `${pct}%`;
        prev.pct = pct;
        prev.wave = d.wave;
        prev.runSec = d.runSec;
      }
    }
  }
}

function initViewportStability() {
  const root = document.documentElement;
  let lastWidth = window.innerWidth;
  let savedScrollY = 0;

  const isTextInput = (el) => {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  };

  const isCoarseMobile = () =>
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth <= 768;

  const setStableVh = () => {
    const h = window.innerHeight;
    if (h > 0) {
      root.style.setProperty('--stable-vh', `${h}px`);
    }
  };

  setStableVh();

  window.addEventListener('resize', () => {
    const curW = window.innerWidth;
    if (isTextInput(document.activeElement) && curW === lastWidth) return;
    if (isCoarseMobile() && curW === lastWidth) return;
    lastWidth = curW;
    setStableVh();
  }, { passive: true });

  window.addEventListener('orientationchange', () => {
    [120, 300].forEach((delay) => {
      setTimeout(() => {
        if (isTextInput(document.activeElement)) return;
        lastWidth = window.innerWidth;
        setStableVh();
        if (window.scrollY !== 0) window.scrollTo(0, 0);
      }, delay);
    });
  }, { passive: true });

  document.addEventListener('focusin', (e) => {
    if (!isTextInput(e.target)) return;
    savedScrollY = window.scrollY || 0;
  }, { passive: true });

  document.addEventListener('focusout', (e) => {
    if (!isTextInput(e.target)) return;
    [80, 250].forEach((delay) => {
      setTimeout(() => {
        if (!isTextInput(document.activeElement)) {
          window.scrollTo(0, savedScrollY);
        }
      }, delay);
    });
  }, { passive: true });

  if (window.visualViewport) {
    window.visualViewport.addEventListener('scroll', () => {
      if (!isTextInput(document.activeElement) && (window.scrollY !== 0 || window.scrollX !== 0)) {
        window.scrollTo(0, 0);
      }
    }, { passive: true });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  initViewportStability();
  new ZomborieUI();
});
