
// ═══════════════════════════════════════
// GAME DATA & CONSTANTS
// ═══════════════════════════════════════

const GAME_VERSION = 'v3.1.1';

// ═══════════════════════════════════════
// SOUND ENGINE (Web Audio API - No files needed)
// ═══════════════════════════════════════

const SoundEngine = (() => {
  let ctx = null;
  let sfxVolume = 0.5;
  let musicVolume = 0.3;
  let sfxEnabled = true;
  let musicEnabled = true;
  let ambienceNode = null;
  let ambienceGain = null;
  let ambiencePlaying = false;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // Core tone builder
  function playTone({ freq = 440, type = 'sine', duration = 0.3, volume = 0.5,
    attack = 0.01, decay = 0.1, sustain = 0.3, release = 0.1,
    freqEnd = null, delay = 0 } = {}) {
    if (!sfxEnabled) return;
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    const master = c.createGain();
    master.gain.value = sfxVolume;
    osc.connect(gain);
    gain.connect(master);
    master.connect(c.destination);
    osc.type = type;
    const t = c.currentTime + delay;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + attack);
    gain.gain.linearRampToValueAtTime(volume * sustain, t + attack + decay);
    gain.gain.setValueAtTime(volume * sustain, t + duration - release);
    gain.gain.linearRampToValueAtTime(0, t + duration);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  // Noise burst (for hit thuds, rock sounds)
  function playNoise({ duration = 0.15, volume = 0.3, filterFreq = 800, delay = 0 } = {}) {
    if (!sfxEnabled) return;
    const c = getCtx();
    const bufSize = c.sampleRate * duration;
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    const master = c.createGain();
    master.gain.value = sfxVolume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    master.connect(c.destination);
    const t = c.currentTime + delay;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.start(t);
    src.stop(t + duration + 0.05);
  }

  // ── INDIVIDUAL SOUND EFFECTS ──────────────────────────────────────

  function sounds() {
    return {

      // Mining hit — dull metallic clank
      miningHit() {
        playNoise({ duration: 0.08, volume: 0.4, filterFreq: 300 });
        playTone({ freq: 180, type: 'triangle', duration: 0.12, volume: 0.25, attack: 0.005, decay: 0.05, sustain: 0.1, release: 0.05 });
      },

      // Ore pickup — bright magical chime
      orePickup() {
        playTone({ freq: 880, type: 'sine', duration: 0.15, volume: 0.4, attack: 0.005, decay: 0.05, sustain: 0.5, release: 0.1 });
        playTone({ freq: 1320, type: 'sine', duration: 0.2, volume: 0.25, attack: 0.01, decay: 0.05, sustain: 0.4, release: 0.1, delay: 0.06 });
        playTone({ freq: 1760, type: 'sine', duration: 0.25, volume: 0.15, attack: 0.01, decay: 0.05, sustain: 0.3, release: 0.1, delay: 0.12 });
      },

      // Oracle ore — special magical shimmer
      oracleOre() {
        [0, 0.07, 0.14, 0.21].forEach((delay, i) => {
          playTone({ freq: 660 * Math.pow(1.25, i), type: 'sine', duration: 0.4 - i * 0.05, volume: 0.35 - i * 0.05, attack: 0.01, decay: 0.1, sustain: 0.4, release: 0.2, delay });
        });
      },

      // Combat attack — sword swing + impact
      attackHit() {
        playNoise({ duration: 0.06, volume: 0.5, filterFreq: 2000 }); // swoosh
        playNoise({ duration: 0.1, volume: 0.45, filterFreq: 400, delay: 0.06 }); // thud
        playTone({ freq: 140, type: 'sawtooth', duration: 0.08, volume: 0.2, attack: 0.005, decay: 0.04, sustain: 0.1, release: 0.03, delay: 0.06 });
      },

      // Player takes damage — heavy impact grunt
      takeDamage() {
        playNoise({ duration: 0.12, volume: 0.5, filterFreq: 250 });
        playTone({ freq: 120, type: 'sawtooth', duration: 0.15, volume: 0.3, attack: 0.005, decay: 0.06, sustain: 0.1, release: 0.08, freqEnd: 80 });
      },

      // Magic / ability cast — mystical burst
      spellCast() {
        for (let i = 0; i < 5; i++) {
          playTone({ freq: 440 + i * 110, type: 'sine', duration: 0.25, volume: 0.2, attack: 0.01, decay: 0.08, sustain: 0.3, release: 0.15, delay: i * 0.04 });
        }
        playTone({ freq: 880, type: 'triangle', duration: 0.4, volume: 0.3, attack: 0.05, decay: 0.1, sustain: 0.5, release: 0.2, freqEnd: 1760, delay: 0.1 });
      },

      // Defend — shield block clang
      defend() {
        playNoise({ duration: 0.07, volume: 0.4, filterFreq: 1200 });
        playTone({ freq: 320, type: 'square', duration: 0.15, volume: 0.25, attack: 0.005, decay: 0.05, sustain: 0.2, release: 0.1, freqEnd: 240 });
      },

      // Flee — quick whoosh
      flee() {
        playNoise({ duration: 0.2, volume: 0.3, filterFreq: 3000 });
        playTone({ freq: 600, type: 'sine', duration: 0.25, volume: 0.2, attack: 0.01, decay: 0.05, sustain: 0.2, release: 0.15, freqEnd: 200 });
      },

      // Enemy death — dark descending tone
      enemyDeath() {
        playNoise({ duration: 0.15, volume: 0.4, filterFreq: 600 });
        playTone({ freq: 440, type: 'sawtooth', duration: 0.5, volume: 0.35, attack: 0.01, decay: 0.1, sustain: 0.4, release: 0.3, freqEnd: 110 });
        playTone({ freq: 220, type: 'triangle', duration: 0.6, volume: 0.2, attack: 0.02, decay: 0.1, sustain: 0.3, release: 0.4, freqEnd: 55, delay: 0.1 });
      },

      // Level up — triumphant fanfare
      levelUp() {
        const notes = [523, 659, 784, 1047];
        notes.forEach((freq, i) => {
          playTone({ freq, type: 'square', duration: 0.2, volume: 0.3, attack: 0.01, decay: 0.05, sustain: 0.5, release: 0.1, delay: i * 0.12 });
          playTone({ freq: freq * 1.5, type: 'sine', duration: 0.2, volume: 0.15, attack: 0.01, decay: 0.05, sustain: 0.5, release: 0.1, delay: i * 0.12 });
        });
        // Final chord swell
        [523, 659, 784, 1047].forEach((f, i) => {
          playTone({ freq: f, type: 'sine', duration: 0.8, volume: 0.25, attack: 0.05, decay: 0.1, sustain: 0.6, release: 0.5, delay: 0.5 + i * 0.02 });
        });
      },

      // Player death — dark ominous descent
      playerDeath() {
        playTone({ freq: 440, type: 'sawtooth', duration: 1.5, volume: 0.4, attack: 0.05, decay: 0.2, sustain: 0.5, release: 0.8, freqEnd: 55 });
        playTone({ freq: 330, type: 'triangle', duration: 1.8, volume: 0.25, attack: 0.1, decay: 0.2, sustain: 0.4, release: 1.0, freqEnd: 40, delay: 0.1 });
        playNoise({ duration: 0.3, volume: 0.2, filterFreq: 150, delay: 0.2 });
      },

      // Revival / church — ascending holy chime
      revive() {
        [330, 440, 554, 660, 880].forEach((freq, i) => {
          playTone({ freq, type: 'sine', duration: 0.3, volume: 0.3, attack: 0.02, decay: 0.08, sustain: 0.4, release: 0.2, delay: i * 0.1 });
        });
      },

      // Market buy — coin clink
      buy() {
        playTone({ freq: 1200, type: 'triangle', duration: 0.08, volume: 0.4, attack: 0.005, decay: 0.03, sustain: 0.2, release: 0.05 });
        playTone({ freq: 1600, type: 'triangle', duration: 0.1, volume: 0.35, attack: 0.005, decay: 0.03, sustain: 0.2, release: 0.06, delay: 0.04 });
      },

      // Market sell — deeper coin register
      sell() {
        playTone({ freq: 900, type: 'triangle', duration: 0.1, volume: 0.4, attack: 0.005, decay: 0.04, sustain: 0.2, release: 0.06 });
        playTone({ freq: 1200, type: 'triangle', duration: 0.12, volume: 0.3, attack: 0.005, decay: 0.04, sustain: 0.2, release: 0.07, delay: 0.05 });
        playTone({ freq: 750, type: 'sine', duration: 0.15, volume: 0.2, attack: 0.01, decay: 0.04, sustain: 0.2, release: 0.08, delay: 0.1 });
      },

      // Crafting success — forge ring
      craftSuccess() {
        playNoise({ duration: 0.1, volume: 0.35, filterFreq: 1800 });
        playTone({ freq: 660, type: 'triangle', duration: 0.3, volume: 0.35, attack: 0.01, decay: 0.08, sustain: 0.4, release: 0.2, delay: 0.05 });
        playTone({ freq: 990, type: 'sine', duration: 0.4, volume: 0.25, attack: 0.02, decay: 0.1, sustain: 0.4, release: 0.25, delay: 0.15 });
      },

      // Crafting masterwork — epic forge resonance
      craftMasterwork() {
        playNoise({ duration: 0.15, volume: 0.45, filterFreq: 2000 });
        [440, 554, 659, 880, 1100].forEach((freq, i) => {
          playTone({ freq, type: 'triangle', duration: 0.5, volume: 0.3, attack: 0.01, decay: 0.08, sustain: 0.5, release: 0.3, delay: i * 0.07 });
        });
      },

      // Craft skill level up — ringing upgrade
      craftLevelUp() {
        [440, 660, 880, 1320].forEach((freq, i) => {
          playTone({ freq, type: 'square', duration: 0.25, volume: 0.25, attack: 0.01, decay: 0.06, sustain: 0.4, release: 0.15, delay: i * 0.1 });
        });
      },

      // Equip item — metallic click
      equip() {
        playNoise({ duration: 0.06, volume: 0.35, filterFreq: 1500 });
        playTone({ freq: 500, type: 'triangle', duration: 0.12, volume: 0.3, attack: 0.005, decay: 0.04, sustain: 0.2, release: 0.07, freqEnd: 400 });
      },

      // Unequip item — softer click
      unequip() {
        playNoise({ duration: 0.05, volume: 0.25, filterFreq: 1000 });
        playTone({ freq: 380, type: 'triangle', duration: 0.1, volume: 0.22, attack: 0.005, decay: 0.03, sustain: 0.2, release: 0.06, freqEnd: 280 });
      },

      // UI button click — subtle tick
      uiClick() {
        playTone({ freq: 700, type: 'sine', duration: 0.07, volume: 0.2, attack: 0.005, decay: 0.02, sustain: 0.1, release: 0.04 });
      },

      // Notification pop — soft ping
      notify() {
        playTone({ freq: 880, type: 'sine', duration: 0.15, volume: 0.25, attack: 0.01, decay: 0.04, sustain: 0.3, release: 0.1 });
        playTone({ freq: 1100, type: 'sine', duration: 0.18, volume: 0.15, attack: 0.01, decay: 0.05, sustain: 0.3, release: 0.12, delay: 0.07 });
      },

      // Error / fail
      error() {
        playTone({ freq: 220, type: 'sawtooth', duration: 0.2, volume: 0.3, attack: 0.01, decay: 0.05, sustain: 0.3, release: 0.1, freqEnd: 150 });
        playTone({ freq: 180, type: 'sawtooth', duration: 0.25, volume: 0.25, attack: 0.01, decay: 0.06, sustain: 0.3, release: 0.15, freqEnd: 110, delay: 0.12 });
      },

      // Prayer / church
      prayer() {
        [330, 392, 494, 587].forEach((freq, i) => {
          playTone({ freq, type: 'sine', duration: 0.5, volume: 0.2, attack: 0.05, decay: 0.1, sustain: 0.5, release: 0.3, delay: i * 0.15 });
        });
      },

      // Loot drop
      lootDrop() {
        playTone({ freq: 660, type: 'sine', duration: 0.1, volume: 0.3, attack: 0.005, decay: 0.03, sustain: 0.2, release: 0.07 });
        playTone({ freq: 880, type: 'sine', duration: 0.15, volume: 0.25, attack: 0.005, decay: 0.04, sustain: 0.2, release: 0.1, delay: 0.08 });
      },

      // Whisper / message received
      whisper() {
        playTone({ freq: 1047, type: 'sine', duration: 0.12, volume: 0.2, attack: 0.01, decay: 0.04, sustain: 0.2, release: 0.07 });
        playTone({ freq: 784, type: 'sine', duration: 0.15, volume: 0.15, attack: 0.01, decay: 0.04, sustain: 0.2, release: 0.09, delay: 0.08 });
      },
    };
  }

  // ── AMBIENT MUSIC ─────────────────────────────────────────────────
  // Dark fantasy drone — layered oscillators

  function startAmbience() {
    if (!musicEnabled || ambiencePlaying) return;
    const c = getCtx();
    ambienceGain = c.createGain();
    ambienceGain.gain.setValueAtTime(0, c.currentTime);
    ambienceGain.gain.linearRampToValueAtTime(musicVolume * 0.4, c.currentTime + 3);
    ambienceGain.connect(c.destination);

    ambienceNode = [];

    // Bass drone
    const droneFreqs = [55, 82.4, 110, 130.8];
    droneFreqs.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'sine';
      osc.frequency.value = freq;
      // Slow LFO wobble
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      lfo.frequency.value = 0.05 + i * 0.03;
      lfoGain.gain.value = freq * 0.008;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start();
      g.gain.value = 0.12 - i * 0.02;
      osc.connect(g);
      g.connect(ambienceGain);
      osc.start();
      ambienceNode.push(osc, lfo);
    });

    // Mid shimmer — slow arpeggio feel
    const shimmerFreqs = [220, 277, 330, 370, 440];
    shimmerFreqs.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      lfo.frequency.value = 0.08 + i * 0.04;
      lfoGain.gain.value = 0.015;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      lfo.start();
      g.gain.value = 0.04;
      osc.connect(g);
      g.connect(ambienceGain);
      osc.start();
      ambienceNode.push(osc, lfo);
    });

    ambiencePlaying = true;
  }

  function stopAmbience() {
    if (!ambiencePlaying || !ambienceGain) return;
    const c = getCtx();
    ambienceGain.gain.linearRampToValueAtTime(0, c.currentTime + 2);
    setTimeout(() => {
      if (ambienceNode) ambienceNode.forEach(n => { try { n.stop(); } catch(e){} });
      ambiencePlaying = false;
    }, 2100);
  }

  function updateMusicVolume(vol) {
    musicVolume = vol;
    if (ambienceGain) ambienceGain.gain.setValueAtTime(vol * 0.4, getCtx().currentTime);
  }

  // ── PUBLIC API ────────────────────────────────────────────────────

  return {
    play(name) {
      try { sounds()[name] && sounds()[name](); } catch(e) {}
    },
    setSfxVolume(v) { sfxVolume = v; },
    setMusicVolume(v) { updateMusicVolume(v); },
    setSfxEnabled(v) { sfxEnabled = v; },
    setMusicEnabled(v) {
      musicEnabled = v;
      if (v) startAmbience(); else stopAmbience();
    },
    startAmbience,
    stopAmbience,
    get sfxVolume() { return sfxVolume; },
    get musicVolume() { return musicVolume; },
    get sfxEnabled() { return sfxEnabled; },
    get musicEnabled() { return musicEnabled; },
  };
})();

// ── SETTINGS MODAL ────────────────────────────────────────────────

function showSoundSettings() {
  SoundEngine.play('uiClick');
  const existing = document.getElementById('soundSettingsModal');
  if (existing) { existing.remove(); return; }

  const modal = document.createElement('div');
  modal.id = 'soundSettingsModal';
  modal.style.cssText = `
    position: fixed; top: 60px; right: 16px; z-index: 9999;
    background: var(--bg-panel); border: 2px solid var(--border-glow);
    border-radius: 12px; padding: 20px 24px; min-width: 280px;
    box-shadow: 0 0 30px rgba(109,82,255,0.35), 0 8px 32px rgba(0,0,0,0.6);
    font-family: var(--font-body); color: var(--text);
  `;
  modal.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
      <span style="font-family:var(--font-display);font-size:16px;color:var(--accent);letter-spacing:1px;">🔊 Sound Settings</span>
      <span onclick="document.getElementById('soundSettingsModal').remove()" style="cursor:pointer;color:var(--text-dim);font-size:18px;line-height:1;">✕</span>
    </div>

    <div style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <label style="font-size:13px;color:var(--text-dim);">Sound Effects</label>
        <button id="sfxToggle" onclick="toggleSfx()" style="
          padding:3px 12px;border-radius:20px;border:1px solid var(--border-glow);
          background:${SoundEngine.sfxEnabled ? 'var(--accent2)' : 'var(--bg-secondary)'};
          color:var(--text);font-size:11px;cursor:pointer;transition:all 0.2s;
        ">${SoundEngine.sfxEnabled ? 'ON' : 'OFF'}</button>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:12px;color:var(--text-dim);">🔇</span>
        <input type="range" id="sfxVolumeSlider" min="0" max="1" step="0.05"
          value="${SoundEngine.sfxVolume}"
          oninput="setSfxVol(this.value)"
          style="flex:1;accent-color:var(--accent);cursor:pointer;">
        <span style="font-size:12px;color:var(--text-dim);">🔊</span>
        <span id="sfxVolLabel" style="font-size:12px;width:32px;text-align:right;color:var(--accent);">${Math.round(SoundEngine.sfxVolume*100)}%</span>
      </div>
    </div>

    <div style="border-top:1px solid var(--border);padding-top:14px;margin-bottom:6px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <label style="font-size:13px;color:var(--text-dim);">Ambience Music</label>
        <button id="musicToggle" onclick="toggleMusic()" style="
          padding:3px 12px;border-radius:20px;border:1px solid var(--border-glow);
          background:${SoundEngine.musicEnabled ? 'var(--accent2)' : 'var(--bg-secondary)'};
          color:var(--text);font-size:11px;cursor:pointer;transition:all 0.2s;
        ">${SoundEngine.musicEnabled ? 'ON' : 'OFF'}</button>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:12px;color:var(--text-dim);">🔇</span>
        <input type="range" id="musicVolumeSlider" min="0" max="1" step="0.05"
          value="${SoundEngine.musicVolume}"
          oninput="setMusicVol(this.value)"
          style="flex:1;accent-color:var(--accent);cursor:pointer;">
        <span style="font-size:12px;color:var(--text-dim);">🔊</span>
        <span id="musicVolLabel" style="font-size:12px;width:32px;text-align:right;color:var(--accent);">${Math.round(SoundEngine.musicVolume*100)}%</span>
      </div>
    </div>

    <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px;">
      <button onclick="SoundEngine.play('levelUp')" style="
        width:100%;padding:7px;border-radius:8px;border:1px solid var(--border);
        background:var(--bg-secondary);color:var(--text-dim);font-size:12px;cursor:pointer;
      ">▶ Test Sounds</button>
    </div>
  `;

  document.body.appendChild(modal);
}

function toggleSfx() {
  SoundEngine.setSfxEnabled(!SoundEngine.sfxEnabled);
  const btn = document.getElementById('sfxToggle');
  if (btn) {
    btn.textContent = SoundEngine.sfxEnabled ? 'ON' : 'OFF';
    btn.style.background = SoundEngine.sfxEnabled ? 'var(--accent2)' : 'var(--bg-secondary)';
  }
  if (SoundEngine.sfxEnabled) SoundEngine.play('uiClick');
}

function toggleMusic() {
  SoundEngine.setMusicEnabled(!SoundEngine.musicEnabled);
  const btn = document.getElementById('musicToggle');
  if (btn) {
    btn.textContent = SoundEngine.musicEnabled ? 'ON' : 'OFF';
    btn.style.background = SoundEngine.musicEnabled ? 'var(--accent2)' : 'var(--bg-secondary)';
  }
}

function setSfxVol(val) {
  SoundEngine.setSfxVolume(parseFloat(val));
  const lbl = document.getElementById('sfxVolLabel');
  if (lbl) lbl.textContent = Math.round(val * 100) + '%';
}

function setMusicVol(val) {
  SoundEngine.setMusicVolume(parseFloat(val));
  const lbl = document.getElementById('musicVolLabel');
  if (lbl) lbl.textContent = Math.round(val * 100) + '%';
}

const CHANGELOG = {
  'v3.1.0': {
    date: '2026-02-19',
    title: 'Crafting System & Quality Update',
    changes: [
      '✅ Added comprehensive crafting system with 25+ recipes',
      '✅ 4 crafting skills: Blacksmithing, Tailoring, Alchemy, Jewelcrafting',
      '✅ Quality system: Normal/Fine/Exceptional/Masterwork items',
      '✅ Recipe discovery and progression system',
      '✅ Fixed itch.io embed popup issues (no more alert/confirm)',
      '✅ Added background artwork (embedded in HTML)',
      '✅ Added version numbering and changelog',
      '✅ Mining cooldown reduced to 0.5s (faster, more engaging)',
      '🔧 Improved UI notifications',
      '🔧 Fixed sell item confirmation dialog',
      '🔧 Better item tooltips'
    ]
  },
  'v3.0.0': {
    date: '2026-02-19',
    title: 'Full MMO Launch',
    changes: [
      '✅ Player market with buy/sell orders',
      '✅ Complete item & equipment system',
      '✅ 34 items with stat bonuses',
      '✅ Equipment slots with visual feedback',
      '✅ Friends list & whisper system',
      '✅ Death/church revival with prayers',
      '✅ Character creation with synergies'
    ]
  }
};

// ═══════════════════════════════════════
// IN-GAME NOTIFICATION SYSTEM
// (Replaces browser alert/confirm for itch.io compatibility)
// ═══════════════════════════════════════

function showNotification(message, type = 'info', duration = 3000) {
  if (type === 'error') SoundEngine.play('error');
  else SoundEngine.play('notify');
  const notification = document.createElement('div');
  notification.className = `game-notification ${type}`;
  notification.innerHTML = `
    <div style="font-size: 14px; line-height: 1.6;">
      ${message}
    </div>
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOutRight 0.3s ease';
    setTimeout(() => notification.remove(), 300);
  }, duration);
}

function showConfirmDialog(message, onConfirm, onCancel) {
  const dialogId = 'confirm-' + Date.now();
  
  // Store callbacks globally
  window[dialogId + '_confirm'] = onConfirm;
  window[dialogId + '_cancel'] = onCancel || function() {};
  
  const dialog = document.createElement('div');
  dialog.className = 'confirm-dialog';
  dialog.id = dialogId;
  dialog.innerHTML = `
    <div class="confirm-content">
      <div style="font-family: var(--font-display); font-size: 20px; margin-bottom: 20px; color: var(--accent);">
        Confirm Action
      </div>
      <div style="font-size: 14px; line-height: 1.6; margin-bottom: 24px; color: var(--text);">
        ${message}
      </div>
      <div style="display: flex; gap: 12px; justify-content: center;">
        <button class="btn" onclick="window['${dialogId}_confirm'](); document.getElementById('${dialogId}').remove();" style="background: var(--accent);">
          ✓ Confirm
        </button>
        <button class="btn" onclick="window['${dialogId}_cancel'](); document.getElementById('${dialogId}').remove();" style="background: var(--bg-secondary); border: 2px solid var(--border);">
          ✕ Cancel
        </button>
      </div>
    </div>
  `;
  
  document.body.appendChild(dialog);
}

// Backwards compatibility wrapper
function gameAlert(message) {
  showNotification(message, 'info');
}

function gameConfirm(message, callback) {
  return new Promise((resolve) => {
    showConfirmDialog(message, 
      () => { resolve(true); if(callback) callback(true); },
      () => { resolve(false); if(callback) callback(false); }
    );
  });
}

const RACES = {
  human: { 
    name: 'Human', icon: '👤', bonusAtk: 2, bonusHp: 10, 
    ability: 'Versatile: +10% XP gain',
    desc: 'Versatile and balanced. +10% XP gain. Good all-around choice for beginners.',
    playstyle: 'Adaptable to any situation with balanced stats across the board.',
    party: 'Flexible role that can fill any gap in party composition.'
  },
  elf: { 
    name: 'Elf', icon: '🧝', bonusMag: 4, bonusMana: 50, manaRegen: 2, 
    ability: '2x Ranged Damage, 2x Mana Pool',
    desc: 'Magical prowess and ranged combat. Double mana pool and ranged damage bonuses.',
    playstyle: 'Excels at magic-based combat with exceptional mana reserves for sustained casting.',
    party: 'Primary spellcaster with unmatched magical damage and utility spells.'
  },
  orc: { 
    name: 'Orc', icon: '🗿', bonusAtk: 5, bonusHp: 50, bonusDef: 3, 
    ability: 'Berserker: +50% HP, +5 ATK',
    desc: 'Massive HP pool and raw physical power. Natural born warriors.',
    playstyle: 'Overwhelming physical presence that can both deal and absorb tremendous damage.',
    party: 'Frontline bruiser who can initiate fights and survive extended combat.'
  },
  dwarf: { 
    name: 'Dwarf', icon: '🧔', bonusDef: 5, bonusHp: 30, 
    ability: 'Stoneborn: +5 DEF, Mining Yields +25%',
    desc: 'Sturdy defenders with superior crafting abilities. Best miners in the realm.',
    playstyle: 'Tanky and resilient with excellent resource gathering for crafting progression.',
    party: 'Defensive anchor who can protect allies while providing crafting materials.'
  },
  goblin: { 
    name: 'Goblin', icon: '👺', bonusSpd: 8, goldBonus: 1.5, 
    ability: 'Greed: +50% Gold drops',
    desc: 'Swift and cunning. Earn significantly more gold from all sources.',
    playstyle: 'Fast-paced hit-and-run tactics with excellent wealth accumulation.',
    party: 'Agile damage dealer who accelerates party\'s gold farming efficiency.'
  },
  demon: { 
    name: 'Demon', icon: '😈', bonusAtk: 4, bonusMag: 4, 
    ability: 'Dark Pact: Life Steal on attacks',
    desc: 'Dark powers grant life steal. Hybrid physical and magical damage.',
    playstyle: 'Self-sustaining fighter who grows stronger through combat.',
    party: 'Independent combatant who needs minimal healing support.'
  },
  succubus: { 
    name: 'Succubus', icon: '💋', bonusMag: 8, bonusMana: 100, 
    ability: 'Soul Drain: Heals allies, damages enemies, Scythe Mastery',
    desc: 'OWNER EXCLUSIVE: Master of life manipulation. Heals and harms simultaneously.',
    playstyle: 'Unique hybrid healer-mage with devastating scythe attacks.',
    party: 'Elite support that keeps allies alive while eliminating threats.'
  }
};

const CLASSES = {
  warrior: { 
    name: 'Warrior', icon: '⚔️', hpMult: 1.5, atkMult: 1.3, defMult: 1.2,
    desc: 'Balanced melee fighter with high damage and decent survivability.',
    playstyle: 'Well-rounded frontline combatant with consistent damage output.',
    party: 'Reliable DPS who can hold their own and off-tank when needed.'
  },
  tank: { 
    name: 'Tank', icon: '🛡️', hpMult: 2.0, defMult: 1.8, atkMult: 0.8,
    desc: 'Maximum survivability. Built to absorb damage and protect allies.',
    playstyle: 'Unbreakable wall that draws enemy attention and never falls.',
    party: 'Primary defender who keeps enemies focused away from vulnerable allies.'
  },
  assassin: { 
    name: 'Assassin', icon: '🗡️', atkMult: 1.4, spdMult: 1.6, critMult: 2.0,
    desc: 'High burst damage with critical strikes. Glass cannon playstyle.',
    playstyle: 'Lightning-fast striker who eliminates high-value targets instantly.',
    party: 'Burst DPS specialist who eliminates priority targets before they threaten the party.'
  },
  mage: { 
    name: 'Mage', icon: '🧙', magMult: 1.8, manaMult: 1.5, hpMult: 0.8,
    desc: 'Devastating magical damage from range. High mana pool.',
    playstyle: 'Powerful area-effect caster who controls the battlefield.',
    party: 'Primary magic DPS with crowd control capabilities.'
  },
  healer: { 
    name: 'Healer', icon: '💚', magMult: 1.3, manaMult: 1.8, healPower: 1.5,
    desc: 'Keeps the party alive. Essential for difficult content.',
    playstyle: 'Life-giver who ensures party survival through healing and buffs.',
    party: 'Critical support that enables extended fights and risky strategies.'
  },
  buffer: { 
    name: 'Buffer', icon: '✨', magMult: 1.2, manaMult: 1.4, buffPower: 1.5,
    desc: 'Enhances ally performance. Multiplicative force multiplier.',
    playstyle: 'Strategic enhancer who amplifies entire team\'s effectiveness.',
    party: 'Support specialist whose buffs turn a good party into an unstoppable force.'
  }
};

const ORE_TYPES = [
  { name: 'Copper Ore', icon: '🟤', rarity: 'common', value: 5, weight: 50, type: 'material' },
  { name: 'Iron Ore', icon: '⚫', rarity: 'common', value: 10, weight: 30, type: 'material' },
  { name: 'Silver Ore', icon: '⚪', rarity: 'uncommon', value: 25, weight: 15, type: 'material' },
  { name: 'Gold Ore', icon: '🟡', rarity: 'rare', value: 50, weight: 8, type: 'material' },
  { name: 'Platinum Ore', icon: '💠', rarity: 'epic', value: 100, weight: 3, type: 'material' },
  { name: 'Mithril Ore', icon: '💎', rarity: 'legendary', value: 250, weight: 1, type: 'material' },
  { name: 'Oracle Ore', icon: '💖', rarity: 'oracle', value: 1000, weight: 0.1, type: 'material' }
];

// Comprehensive Item Database
const ITEM_DATABASE = {
  // Weapons
  'Iron Sword': { icon: '⚔️', rarity: 'common', type: 'weapon', slot: 'weapon', atk: 10, value: 50, desc: 'A basic iron blade. Reliable and affordable.' },
  'Steel Sword': { icon: '🗡️', rarity: 'uncommon', type: 'weapon', slot: 'weapon', atk: 18, value: 150, desc: 'Forged from quality steel. Sharp and durable.' },
  'Mystic Staff': { icon: '🪄', rarity: 'rare', type: 'weapon', slot: 'weapon', mag: 25, mana: 20, value: 500, desc: 'Channels magical energy. Increases spell power.' },
  'Legendary Blade': { icon: '🗡️', rarity: 'legendary', type: 'weapon', slot: 'weapon', atk: 100, crit: 10, value: 5000, desc: 'A weapon of legend. Few can wield its power.' },
  'Oracle Scythe': { icon: '🪓', rarity: 'oracle', type: 'weapon', slot: 'weapon', atk: 50, mag: 50, hp: 100, value: 10000, desc: 'Reaps souls and magic alike. Only for the chosen.' },
  "Owner's Scythe": { icon: '🪓', rarity: 'oracle', type: 'weapon', slot: 'weapon', atk: 200, mag: 200, hp: 500, mana: 500, value: 999999, desc: 'The ultimate weapon. Owner exclusive.' },
  'Elven Bow': { icon: '🏹', rarity: 'rare', type: 'weapon', slot: 'weapon', atk: 45, spd: 10, value: 800, desc: 'Crafted by elven masters. Swift and precise.' },
  'Battle Axe': { icon: '🪓', rarity: 'uncommon', type: 'weapon', slot: 'weapon', atk: 22, value: 200, desc: 'Heavy but powerful. Cleaves through armor.' },
  
  // Armor
  'Leather Armor': { icon: '🦺', rarity: 'common', type: 'armor', slot: 'armor', def: 8, value: 40, desc: 'Light leather protection. Better than nothing.' },
  'Steel Armor': { icon: '🛡️', rarity: 'uncommon', type: 'armor', slot: 'armor', def: 15, hp: 30, value: 150, desc: 'Solid steel plating. Good protection.' },
  'Dragon Scale Armor': { icon: '🐉', rarity: 'epic', type: 'armor', slot: 'armor', def: 50, hp: 100, value: 2000, desc: 'Forged from dragon scales. Nearly impenetrable.' },
  'Mystic Robes': { icon: '👘', rarity: 'rare', type: 'armor', slot: 'armor', def: 10, mag: 20, mana: 50, value: 600, desc: 'Enchanted robes. Enhances magical abilities.' },
  'Oracle Plate': { icon: '🛡️', rarity: 'oracle', type: 'armor', slot: 'armor', def: 100, hp: 200, value: 15000, desc: 'Divine protection. Blessed by the gods.' },
  
  // Helms
  'Iron Helm': { icon: '⛑️', rarity: 'common', type: 'helm', slot: 'helm', def: 5, value: 30, desc: 'Basic iron helmet. Protects the head.' },
  'Steel Helm': { icon: '🪖', rarity: 'uncommon', type: 'helm', slot: 'helm', def: 10, hp: 20, value: 100, desc: 'Sturdy steel helmet with good coverage.' },
  'Crown of Wisdom': { icon: '👑', rarity: 'epic', type: 'helm', slot: 'helm', def: 15, mag: 30, mana: 40, value: 1500, desc: 'Ancient crown. Grants magical insight.' },
  'Assassin Hood': { icon: '🎭', rarity: 'rare', type: 'helm', slot: 'helm', def: 8, spd: 15, crit: 5, value: 800, desc: 'Conceals identity. Increases agility.' },
  
  // Boots
  'Leather Boots': { icon: '👢', rarity: 'common', type: 'boots', slot: 'boots', def: 3, spd: 5, value: 25, desc: 'Comfortable leather boots. Good for travel.' },
  'Steel Boots': { icon: '🥾', rarity: 'uncommon', type: 'boots', slot: 'boots', def: 8, hp: 15, value: 80, desc: 'Heavy steel boots. Solid footing.' },
  'Boots of Swiftness': { icon: '👟', rarity: 'rare', type: 'boots', slot: 'boots', def: 5, spd: 25, value: 600, desc: 'Enchanted for speed. Move like the wind.' },
  'Shadow Walkers': { icon: '👞', rarity: 'epic', type: 'boots', slot: 'boots', def: 10, spd: 20, crit: 8, value: 1200, desc: 'Step silently. Strike from nowhere.' },
  
  // Consumables
  'Health Potion': { icon: '❤️', rarity: 'common', type: 'consumable', restoreHp: 50, value: 15, desc: 'Restores 50 HP instantly.' },
  'Mana Potion': { icon: '🧪', rarity: 'common', type: 'consumable', restoreMana: 50, value: 20, desc: 'Restores 50 Mana instantly.' },
  'Greater Health Potion': { icon: '💗', rarity: 'uncommon', type: 'consumable', restoreHp: 150, value: 50, desc: 'Restores 150 HP instantly.' },
  'Greater Mana Potion': { icon: '🔮', rarity: 'uncommon', type: 'consumable', restoreMana: 150, value: 60, desc: 'Restores 150 Mana instantly.' },
  'Elixir of Life': { icon: '🍷', rarity: 'rare', type: 'consumable', restoreHp: 500, value: 200, desc: 'Powerful healing elixir. Full recovery.' },
  'Stat Boost Potion': { icon: '💪', rarity: 'epic', type: 'consumable', statBoost: true, value: 500, desc: 'Temporarily increases all stats by 20% for 5 minutes.' }
};

// Comprehensive Recipe Database
const RECIPE_DATABASE = {
  // === BLACKSMITHING - WEAPONS ===
  'Iron Sword': {
    skill: 'blacksmithing',
    skillLevel: 1,
    materials: { 'Iron Ore': 5, 'Copper Ore': 3 },
    result: 'Iron Sword',
    quantity: 1,
    expGain: 15,
    category: 'weapon',
    quality: true,
    desc: 'Forge a basic iron sword. Good for beginners.'
  },
  'Steel Sword': {
    skill: 'blacksmithing',
    skillLevel: 5,
    materials: { 'Iron Ore': 10, 'Silver Ore': 3 },
    result: 'Steel Sword',
    quantity: 1,
    expGain: 30,
    category: 'weapon',
    quality: true,
    desc: 'Craft a superior steel blade.'
  },
  'Battle Axe': {
    skill: 'blacksmithing',
    skillLevel: 8,
    materials: { 'Iron Ore': 12, 'Gold Ore': 2 },
    result: 'Battle Axe',
    quantity: 1,
    expGain: 40,
    category: 'weapon',
    quality: true,
    desc: 'Forge a heavy battle axe.'
  },
  'Elven Bow': {
    skill: 'blacksmithing',
    skillLevel: 12,
    materials: { 'Silver Ore': 8, 'Gold Ore': 5, 'Mithril Ore': 1 },
    result: 'Elven Bow',
    quantity: 1,
    expGain: 60,
    category: 'weapon',
    quality: true,
    desc: 'Craft an elegant elven bow.'
  },
  'Legendary Blade': {
    skill: 'blacksmithing',
    skillLevel: 20,
    materials: { 'Platinum Ore': 5, 'Mithril Ore': 3, 'Gold Ore': 10 },
    result: 'Legendary Blade',
    quantity: 1,
    expGain: 150,
    category: 'weapon',
    quality: true,
    desc: 'Master craft a legendary weapon.'
  },
  'Oracle Scythe': {
    skill: 'blacksmithing',
    skillLevel: 30,
    materials: { 'Oracle Ore': 3, 'Mithril Ore': 5, 'Platinum Ore': 5 },
    result: 'Oracle Scythe',
    quantity: 1,
    expGain: 500,
    category: 'weapon',
    quality: true,
    desc: 'Forge a divine weapon from oracle ore.'
  },
  
  // === BLACKSMITHING - ARMOR ===
  'Leather Armor': {
    skill: 'blacksmithing',
    skillLevel: 1,
    materials: { 'Copper Ore': 5, 'Iron Ore': 2 },
    result: 'Leather Armor',
    quantity: 1,
    expGain: 12,
    category: 'armor',
    quality: true,
    desc: 'Craft basic leather armor.'
  },
  'Steel Armor': {
    skill: 'blacksmithing',
    skillLevel: 6,
    materials: { 'Iron Ore': 15, 'Silver Ore': 5 },
    result: 'Steel Armor',
    quantity: 1,
    expGain: 35,
    category: 'armor',
    quality: true,
    desc: 'Forge solid steel armor plating.'
  },
  'Dragon Scale Armor': {
    skill: 'blacksmithing',
    skillLevel: 18,
    materials: { 'Platinum Ore': 8, 'Mithril Ore': 3, 'Gold Ore': 10 },
    result: 'Dragon Scale Armor',
    quantity: 1,
    expGain: 120,
    category: 'armor',
    quality: true,
    desc: 'Legendary armor from dragon scales.'
  },
  'Oracle Plate': {
    skill: 'blacksmithing',
    skillLevel: 35,
    materials: { 'Oracle Ore': 5, 'Platinum Ore': 10, 'Mithril Ore': 5 },
    result: 'Oracle Plate',
    quantity: 1,
    expGain: 600,
    category: 'armor',
    quality: true,
    desc: 'Divine plate armor blessed by oracles.'
  },
  
  // === BLACKSMITHING - HELMS ===
  'Iron Helm': {
    skill: 'blacksmithing',
    skillLevel: 2,
    materials: { 'Iron Ore': 4, 'Copper Ore': 2 },
    result: 'Iron Helm',
    quantity: 1,
    expGain: 10,
    category: 'helm',
    quality: true,
    desc: 'Forge a basic iron helmet.'
  },
  'Steel Helm': {
    skill: 'blacksmithing',
    skillLevel: 7,
    materials: { 'Iron Ore': 8, 'Silver Ore': 3 },
    result: 'Steel Helm',
    quantity: 1,
    expGain: 30,
    category: 'helm',
    quality: true,
    desc: 'Craft a sturdy steel helmet.'
  },
  
  // === BLACKSMITHING - BOOTS ===
  'Leather Boots': {
    skill: 'blacksmithing',
    skillLevel: 1,
    materials: { 'Copper Ore': 3, 'Iron Ore': 1 },
    result: 'Leather Boots',
    quantity: 1,
    expGain: 8,
    category: 'boots',
    quality: true,
    desc: 'Craft comfortable leather boots.'
  },
  'Steel Boots': {
    skill: 'blacksmithing',
    skillLevel: 5,
    materials: { 'Iron Ore': 6, 'Silver Ore': 2 },
    result: 'Steel Boots',
    quantity: 1,
    expGain: 25,
    category: 'boots',
    quality: true,
    desc: 'Forge heavy steel boots.'
  },
  
  // === TAILORING ===
  'Mystic Robes': {
    skill: 'tailoring',
    skillLevel: 10,
    materials: { 'Silver Ore': 8, 'Gold Ore': 3 },
    result: 'Mystic Robes',
    quantity: 1,
    expGain: 50,
    category: 'armor',
    quality: true,
    desc: 'Weave enchanted robes for mages.'
  },
  'Assassin Hood': {
    skill: 'tailoring',
    skillLevel: 12,
    materials: { 'Silver Ore': 6, 'Gold Ore': 4, 'Mithril Ore': 1 },
    result: 'Assassin Hood',
    quantity: 1,
    expGain: 55,
    category: 'helm',
    quality: true,
    desc: 'Craft a stealthy assassin hood.'
  },
  'Boots of Swiftness': {
    skill: 'tailoring',
    skillLevel: 14,
    materials: { 'Gold Ore': 5, 'Mithril Ore': 2, 'Silver Ore': 8 },
    result: 'Boots of Swiftness',
    quantity: 1,
    expGain: 70,
    category: 'boots',
    quality: true,
    desc: 'Enchant boots with speed magic.'
  },
  'Shadow Walkers': {
    skill: 'tailoring',
    skillLevel: 20,
    materials: { 'Platinum Ore': 3, 'Mithril Ore': 4, 'Gold Ore': 8 },
    result: 'Shadow Walkers',
    quantity: 1,
    expGain: 130,
    category: 'boots',
    quality: true,
    desc: 'Masterwork boots for silent movement.'
  },
  
  // === JEWELCRAFTING ===
  'Crown of Wisdom': {
    skill: 'jewelcrafting',
    skillLevel: 16,
    materials: { 'Platinum Ore': 5, 'Mithril Ore': 3, 'Gold Ore': 10 },
    result: 'Crown of Wisdom',
    quantity: 1,
    expGain: 100,
    category: 'helm',
    quality: true,
    desc: 'Craft a crown infused with magic.'
  },
  
  // === ALCHEMY - POTIONS ===
  'Health Potion': {
    skill: 'alchemy',
    skillLevel: 1,
    materials: { 'Copper Ore': 2 },
    result: 'Health Potion',
    quantity: 3,
    expGain: 5,
    category: 'consumable',
    quality: false,
    desc: 'Brew basic healing potions.'
  },
  'Mana Potion': {
    skill: 'alchemy',
    skillLevel: 1,
    materials: { 'Copper Ore': 2 },
    result: 'Mana Potion',
    quantity: 3,
    expGain: 5,
    category: 'consumable',
    quality: false,
    desc: 'Brew basic mana potions.'
  },
  'Greater Health Potion': {
    skill: 'alchemy',
    skillLevel: 8,
    materials: { 'Iron Ore': 3, 'Silver Ore': 2 },
    result: 'Greater Health Potion',
    quantity: 2,
    expGain: 20,
    category: 'consumable',
    quality: false,
    desc: 'Brew potent healing potions.'
  },
  'Greater Mana Potion': {
    skill: 'alchemy',
    skillLevel: 8,
    materials: { 'Iron Ore': 3, 'Silver Ore': 2 },
    result: 'Greater Mana Potion',
    quantity: 2,
    expGain: 20,
    category: 'consumable',
    quality: false,
    desc: 'Brew potent mana potions.'
  },
  'Elixir of Life': {
    skill: 'alchemy',
    skillLevel: 15,
    materials: { 'Gold Ore': 5, 'Platinum Ore': 2, 'Mithril Ore': 1 },
    result: 'Elixir of Life',
    quantity: 1,
    expGain: 80,
    category: 'consumable',
    quality: false,
    desc: 'Brew a legendary healing elixir.'
  },
  'Stat Boost Potion': {
    skill: 'alchemy',
    skillLevel: 25,
    materials: { 'Platinum Ore': 3, 'Mithril Ore': 2, 'Oracle Ore': 1 },
    result: 'Stat Boost Potion',
    quantity: 1,
    expGain: 200,
    category: 'consumable',
    quality: false,
    desc: 'Brew a powerful stat enhancement potion.'
  }
};

const ENEMY_TYPES = [
  { name: 'Shadow Wolf', icon: '🐺', level: 2, hp: 120, atk: 8, exp: 25, gold: 15 },
  { name: 'Goblin Scout', icon: '👺', level: 3, hp: 90, atk: 12, exp: 30, gold: 20 },
  { name: 'Skeleton Warrior', icon: '💀', level: 5, hp: 180, atk: 15, exp: 50, gold: 35 },
  { name: 'Dark Cultist', icon: '🧙‍♂️', level: 7, hp: 200, atk: 20, exp: 75, gold: 50 },
  { name: 'Lesser Dragon', icon: '🐉', level: 10, hp: 500, atk: 35, exp: 200, gold: 150 }
];

const BOSS_TYPES = [
  { name: 'Ancient Dread Wyrm', icon: '🐉', level: 50, hp: 100000, atk: 80, exp: 5000, gold: 10000 },
  { name: 'Lich King Mortis', icon: '☠️', level: 60, hp: 150000, atk: 100, exp: 8000, gold: 15000 },
  { name: 'Primordial Titan', icon: '🗿', level: 75, hp: 250000, atk: 150, exp: 15000, gold: 25000 }
];

const SHOP_ITEMS_POOL = [
  { name: 'Iron Sword', price: 50 },
  { name: 'Steel Sword', price: 150 },
  { name: 'Battle Axe', price: 200 },
  { name: 'Elven Bow', price: 800 },
  { name: 'Mystic Staff', price: 500 },
  { name: 'Legendary Blade', price: 5000 },
  { name: 'Leather Armor', price: 40 },
  { name: 'Steel Armor', price: 150 },
  { name: 'Mystic Robes', price: 600 },
  { name: 'Dragon Scale Armor', price: 2000 },
  { name: 'Iron Helm', price: 30 },
  { name: 'Steel Helm', price: 100 },
  { name: 'Crown of Wisdom', price: 1500 },
  { name: 'Assassin Hood', price: 800 },
  { name: 'Leather Boots', price: 25 },
  { name: 'Steel Boots', price: 80 },
  { name: 'Boots of Swiftness', price: 600 },
  { name: 'Shadow Walkers', price: 1200 },
  { name: 'Greater Health Potion', price: 50 },
  { name: 'Greater Mana Potion', price: 60 },
  { name: 'Elixir of Life', price: 200 }
];

// ═══════════════════════════════════════
// GAME STATE
// ═══════════════════════════════════════

let currentUser = null;
let playerData = {
  username: '',
  race: 'human',
  class: 'warrior',
  level: 1,
  exp: 0,
  expToNext: 100,
  hp: 100,
  maxHp: 100,
  mana: 50,
  maxMana: 50,
  gold: 0,
  oracleCurrency: 0,
  atk: 10,
  def: 5,
  mag: 8,
  spd: 12,
  crit: 15,
  inventory: {},
  vault: {},
  equipment: {},
  isDonor: false,
  isDead: false,
  deathTime: 0,
  friendsList: [],
  whisperTabs: {},
  marketListings: [],
  marketHistory: [],
  craftingSkills: {
    blacksmithing: { level: 1, exp: 0, expToNext: 100 },
    tailoring: { level: 1, exp: 0, expToNext: 100 },
    alchemy: { level: 1, exp: 0, expToNext: 100 },
    jewelcrafting: { level: 1, exp: 0, expToNext: 100 }
  },
  unlockedRecipes: []
};

let currentEnemy = null;
let currentBoss = null;
let chatChannel = 'global';
let partyMembers = [];
let onlinePlayers = ['owner', 'Arthas', 'Sylvanas', 'Thrall', 'Jaina'];
let playerTabIndex = 0;
let miningCooldown = false;
let shopItems = [];
let playerMarket = [];
let shopRefreshInterval = null;
let shopTimeRemaining = 900; // 15 minutes in seconds
let deathTimerInterval = null;
let prayersReceived = [];

let adminConfig = {
  dropRate: 1.0,
  miningYield: 1.0,
  oracleDrop: 0.001
};

const DB_USERS = 'etherfall_users';

const DB_MARKET = 'etherfall_market';
const DB_PRICE_HISTORY = 'etherfall_price_history';

let globalMarket = [];
let marketPriceHistory = {};
let marketFilter = 'all';
let marketSort = 'newest';

// ═══════════════════════════════════════
// DATABASE & INITIALIZATION
// ═══════════════════════════════════════

function initDB() {
  if (!localStorage.getItem(DB_USERS)) {
    const users = {
      owner: {
        username: 'owner',
        password: 'admin',
        race: 'succubus',
        class: 'healer',
        level: 99,
        exp: 0,
        expToNext: 999999,
        hp: 9999,
        maxHp: 9999,
        mana: 5000,
        maxMana: 5000,
        gold: 999999,
        oracleCurrency: 999999,
        atk: 150,
        def: 100,
        mag: 200,
        spd: 100,
        crit: 50,
        inventory: {
          'Health Potion': 999,
          'Mana Potion': 999
        },
        vault: {},
        equipment: { weapon: "Owner's Scythe" },
        isDonor: true,
        isOwner: true,
        isDead: false,
        deathTime: 0,
        friendsList: [],
        whisperTabs: {}
      }
    };
    localStorage.setItem(DB_USERS, JSON.stringify(users));
  }

  
  // Initialize market system
  if (!localStorage.getItem(DB_MARKET)) {
    localStorage.setItem(DB_MARKET, JSON.stringify([]));
  }
  if (!localStorage.getItem(DB_PRICE_HISTORY)) {
    localStorage.setItem(DB_PRICE_HISTORY, JSON.stringify({}));
  }

}

function saveUserData() {
  const users = JSON.parse(localStorage.getItem(DB_USERS));
  users[currentUser] = playerData;
  localStorage.setItem(DB_USERS, JSON.stringify(users));
}

function loadUserData(username) {
  const users = JSON.parse(localStorage.getItem(DB_USERS));
  if (users[username]) {
    playerData = { ...users[username] };
    currentUser = username;
    return true;
  }
  return false;
}

// ═══════════════════════════════════════
// CHARACTER CREATION
// ═══════════════════════════════════════

function showCharacterCreation() {
  document.getElementById('loginView').style.display = 'none';
  document.getElementById('characterCreation').style.display = 'block';
  updateCharPreview();
}

function backToLogin() {
  document.getElementById('loginView').style.display = 'block';
  document.getElementById('characterCreation').style.display = 'none';
}

function updateCharPreview() {
  const raceKey = document.getElementById('raceSelect').value;
  const classKey = document.getElementById('classSelect').value;
  const race = RACES[raceKey];
  const cls = CLASSES[classKey];

  // Update descriptions
  document.getElementById('raceDesc').textContent = race.desc;
  document.getElementById('classDesc').textContent = cls.desc;

  // Update preview title
  document.getElementById('previewIcon').textContent = race.icon + cls.icon;
  document.getElementById('previewTitle').textContent = race.name + ' ' + cls.name;

  // Combined playstyle
  let playstyle = cls.playstyle + ' ' + race.playstyle;
  document.getElementById('previewPlaystyle').textContent = playstyle;

  // Party role
  let partyRole = cls.party + ' ' + race.party;
  document.getElementById('previewParty').textContent = partyRole;

  // Calculate stats
  const baseHp = Math.floor(100 * (cls.hpMult || 1)) + (race.bonusHp || 0);
  const baseMana = Math.floor(50 * (cls.manaMult || 1)) + (race.bonusMana || 0);
  const baseAtk = Math.floor(10 * (cls.atkMult || 1)) + (race.bonusAtk || 0);
  const baseDef = Math.floor(5 * (cls.defMult || 1)) + (race.bonusDef || 0);
  const baseMag = Math.floor(8 * (cls.magMult || 1)) + (race.bonusMag || 0);

  document.getElementById('previewHP').textContent = baseHp;
  document.getElementById('previewMana').textContent = baseMana;
  document.getElementById('previewAtk').textContent = baseAtk;
  document.getElementById('previewDef').textContent = baseDef;
  document.getElementById('previewMag').textContent = baseMag;
}

function finalizeCharacter() {
  const username = document.getElementById('createUsername').value.trim();
  const password = document.getElementById('createPassword').value;
  
  if (!username || !password) {
    showNotification('Please enter both username and password!', 'error');
    return;
  }
  
  const users = JSON.parse(localStorage.getItem(DB_USERS));
  
  if (users[username]) {
    showNotification('Username already taken!', 'error');
    return;
  }
  
  const raceKey = document.getElementById('raceSelect').value;
  const classKey = document.getElementById('classSelect').value;
  const race = RACES[raceKey];
  const cls = CLASSES[classKey];
  
  users[username] = {
    username,
    password,
    race: raceKey,
    class: classKey,
    level: 1,
    exp: 0,
    expToNext: 100,
    hp: Math.floor(100 * (cls.hpMult || 1)) + (race.bonusHp || 0),
    maxHp: Math.floor(100 * (cls.hpMult || 1)) + (race.bonusHp || 0),
    mana: Math.floor(50 * (cls.manaMult || 1)) + (race.bonusMana || 0),
    maxMana: Math.floor(50 * (cls.manaMult || 1)) + (race.bonusMana || 0),
    gold: 100,
    oracleCurrency: 0,
    atk: Math.floor(10 * (cls.atkMult || 1)) + (race.bonusAtk || 0),
    def: Math.floor(5 * (cls.defMult || 1)) + (race.bonusDef || 0),
    mag: Math.floor(8 * (cls.magMult || 1)) + (race.bonusMag || 0),
    spd: 12 + (race.bonusSpd || 0),
    crit: 15 * (cls.critMult || 1),
    inventory: {
      'Health Potion': 3,
      'Mana Potion': 3
    },
    vault: {},
    equipment: {},
    isDonor: false,
    isOwner: false,
    isDead: false,
    deathTime: 0,
    friendsList: [],
    whisperTabs: {}
  };
  
  localStorage.setItem(DB_USERS, JSON.stringify(users));
  showNotification('Character created! You may now log in.', 'error');
  backToLogin();
}

// ═══════════════════════════════════════
// LOGIN & AUTH
// ═══════════════════════════════════════

function attemptLogin() {
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  
  const users = JSON.parse(localStorage.getItem(DB_USERS));
  
  if (users[username] && users[username].password === password) {
    loadUserData(username);
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('gameScreen').style.display = 'block';
    initGame();
    addChatMessage(`🌟 ${playerData.username} has entered the realm!`, 'system');
  } else {
    document.getElementById('loginError').style.display = 'block';
  }
}

function logout() {
  saveUserData();
  if (shopRefreshInterval) clearInterval(shopRefreshInterval);
  if (deathTimerInterval) clearInterval(deathTimerInterval);
  location.reload();
}

// ═══════════════════════════════════════
// GAME INITIALIZATION
// ═══════════════════════════════════════

function initGame() {
  // Recalculate stats first (includes equipment bonuses)
  recalculateStats();
  
  updateUI();
  spawnEnemy();
  refreshShop();
  updateResourceInventory();
  updateInventoryUI();
  updateFriendsList();
  updateOnlinePlayersList();
  initMarketSystem();
  initCraftingSystem();
  
  if (playerData.isOwner) {
    document.getElementById('adminNavBtn').style.display = 'flex';
  }

  // Inject sound settings button into top bar
  if (!document.getElementById('soundSettingsBtn')) {
    const topBar = document.querySelector('.top-bar') || document.querySelector('#topBar') || document.querySelector('header');
    if (topBar) {
      const btn = document.createElement('button');
      btn.id = 'soundSettingsBtn';
      btn.innerHTML = '🔊';
      btn.title = 'Sound Settings';
      btn.style.cssText = 'background:transparent;border:1px solid var(--border);border-radius:8px;color:var(--text-dim);font-size:16px;padding:4px 10px;cursor:pointer;transition:all 0.2s;';
      btn.onmouseenter = () => btn.style.borderColor = 'var(--accent)';
      btn.onmouseleave = () => btn.style.borderColor = 'var(--border)';
      btn.onclick = showSoundSettings;
      topBar.appendChild(btn);
    }
  }

  // Start dark fantasy ambience music
  setTimeout(() => SoundEngine.startAmbience(), 800);
  
  // Start shop refresh timer
  shopRefreshInterval = setInterval(() => {
    shopTimeRemaining--;
    const mins = Math.floor(shopTimeRemaining / 60);
    const secs = shopTimeRemaining % 60;
    document.getElementById('shopTimer').textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    
    if (shopTimeRemaining <= 0) {
      refreshShop();
      shopTimeRemaining = 900;
    }
  }, 1000);
  
  setInterval(saveUserData, 30000); // Auto-save every 30s
}

function updateUI() {
  document.getElementById('topLevel').textContent = playerData.level;
  document.getElementById('topGold').textContent = formatNumber(playerData.gold);
  document.getElementById('topOracle').textContent = formatNumber(playerData.oracleCurrency);
  
  const race = RACES[playerData.race];
  const cls = CLASSES[playerData.class];
  document.getElementById('charPortraitIcon').textContent = race.icon;
  document.getElementById('charLevel').textContent = playerData.level;
  document.getElementById('charName').innerHTML = playerData.username + (playerData.isDonor ? '<span class="donor-badge">DONOR</span>' : '');
  document.getElementById('charClass').textContent = `${cls.name} • ${race.name}`;
  
  updateStatBars();
  document.getElementById('statAtk').textContent = playerData.atk;
  document.getElementById('statDef').textContent = playerData.def;
  document.getElementById('statMag').textContent = playerData.mag;
  document.getElementById('statSpd').textContent = playerData.spd;
  document.getElementById('statCrit').textContent = playerData.crit + '%';
  
  // Update potion counts
  document.getElementById('healthPotCount').textContent = playerData.inventory['Health Potion'] || 0;
  document.getElementById('manaPotCount').textContent = playerData.inventory['Mana Potion'] || 0;
  
  // Update equipped items display
  updateEquippedDisplay();
}

function updateStatBars() {
  const hpPercent = (playerData.hp / playerData.maxHp) * 100;
  const manaPercent = (playerData.mana / playerData.maxMana) * 100;
  const expPercent = (playerData.exp / playerData.expToNext) * 100;
  
  document.getElementById('hpBar').style.width = hpPercent + '%';
  document.getElementById('hpBar').textContent = Math.floor(hpPercent) + '%';
  document.getElementById('hpText').textContent = `${playerData.hp} / ${playerData.maxHp}`;
  
  document.getElementById('manaBar').style.width = manaPercent + '%';
  document.getElementById('manaBar').textContent = Math.floor(manaPercent) + '%';
  document.getElementById('manaText').textContent = `${playerData.mana} / ${playerData.maxMana}`;
  
  document.getElementById('expBar').style.width = expPercent + '%';
  document.getElementById('expBar').textContent = Math.floor(expPercent) + '%';
  document.getElementById('expText').textContent = `${playerData.exp} / ${playerData.expToNext}`;
}

function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return Math.floor(num);
}

// ═══════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════

function navigateTo(page) {
  document.querySelectorAll('.content-page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  
  document.getElementById(`page-${page}`).classList.add('active');
  event.target.closest('.nav-btn').classList.add('active');
  
  saveUserData();
}

// ═══════════════════════════════════════
// COMBAT SYSTEM
// ═══════════════════════════════════════

function spawnEnemy() {
  const possibleEnemies = ENEMY_TYPES.filter(e => Math.abs(e.level - playerData.level) <= 3);
  currentEnemy = { ...possibleEnemies[Math.floor(Math.random() * possibleEnemies.length)] };
  currentEnemy.currentHp = currentEnemy.hp;
  
  document.getElementById('enemyIcon').textContent = currentEnemy.icon;
  document.getElementById('enemyName').textContent = currentEnemy.name;
  document.getElementById('enemyLevel').textContent = `Level ${currentEnemy.level}`;
  updateEnemyHp();
}

function updateEnemyHp() {
  const percent = (currentEnemy.currentHp / currentEnemy.hp) * 100;
  document.getElementById('enemyHpBar').style.width = percent + '%';
  document.getElementById('enemyHpText').textContent = `${Math.max(0, Math.floor(currentEnemy.currentHp))} / ${currentEnemy.hp} HP`;
}

function attackEnemy() {
  SoundEngine.play('attackHit');
  if (!currentEnemy || currentEnemy.currentHp <= 0 || playerData.isDead) return;
  
  const damage = calculateDamage(playerData.atk, currentEnemy.level);
  const isCrit = Math.random() * 100 < playerData.crit;
  const finalDamage = isCrit ? damage * 2 : damage;
  
  currentEnemy.currentHp -= finalDamage;
  addCombatLog(`⚔️ You strike for <span class="log-damage">${finalDamage}${isCrit ? ' CRIT!' : ''}</span>`, 'player');
  
  updateEnemyHp();
  
  if (currentEnemy.currentHp <= 0) {
    defeatEnemy();
  } else {
    enemyCounterAttack();
  }
}

function enemyCounterAttack() {
  SoundEngine.play('takeDamage');
  setTimeout(() => {
    if (playerData.isDead) return;
    
    const damage = Math.max(1, currentEnemy.atk - Math.floor(playerData.def / 2));
    playerData.hp -= damage;
    
    if (playerData.hp <= 0) {
      playerData.hp = 0;
      playerDeath();
    }
    
    addCombatLog(`🗡️ ${currentEnemy.name} strikes you for <span class="log-damage">${damage}</span>`, 'enemy');
    updateUI();
  }, 800);
}

function defendTurn() {
  SoundEngine.play('defend');
  addCombatLog(`🛡️ You brace for impact! Defense increased temporarily.`, 'player');
  playerData.def += 5;
  setTimeout(() => {
    playerData.def -= 5;
    enemyCounterAttack();
  }, 1000);
}

function useAbility() {
  SoundEngine.play('spellCast');
  if (playerData.mana < 20) {
    addCombatLog(`❌ Not enough mana!`, 'system');
    return;
  }
  
  playerData.mana -= 20;
  const damage = calculateDamage(playerData.mag * 2, currentEnemy.level);
  currentEnemy.currentHp -= damage;
  
  addCombatLog(`✨ You unleash a magical ability for <span class="log-damage">${damage}</span>!`, 'player');
  updateEnemyHp();
  updateUI();
  
  if (currentEnemy.currentHp <= 0) {
    defeatEnemy();
  } else {
    enemyCounterAttack();
  }
}

function flee() {
  SoundEngine.play('flee');
  if (Math.random() < 0.7) {
    addCombatLog(`🏃 You successfully fled from combat!`, 'system');
    spawnEnemy();
  } else {
    addCombatLog(`❌ Failed to escape!`, 'system');
    enemyCounterAttack();
  }
}

function defeatEnemy() {
  SoundEngine.play('enemyDeath');
  const expGain = Math.floor(currentEnemy.exp * (1 + (playerData.isDonor ? 0.2 : 0)));
  const goldGain = Math.floor(currentEnemy.gold * (RACES[playerData.race].goldBonus || 1) * (1 + (playerData.isDonor ? 0.3 : 0)));
  
  playerData.exp += expGain;
  playerData.gold += goldGain;
  
  addCombatLog(`<span class="log-reward">💀 Enemy defeated! +${expGain} EXP, +${goldGain} Gold</span>`, 'system');
  
  checkLevelUp();
  rollLoot();
  
  setTimeout(() => {
    spawnEnemy();
  }, 1500);
  
  updateUI();
}

function checkLevelUp() {
  if (playerData.exp >= playerData.expToNext) {
    playerData.level++;
    playerData.exp = 0;
    playerData.expToNext = Math.floor(playerData.expToNext * 1.5);
    
    // Recalculate all stats (includes level bonuses and equipment)
    const oldHp = playerData.hp;
    const oldMana = playerData.mana;
    recalculateStats();
    
    // Full heal on level up
    playerData.hp = playerData.maxHp;
    playerData.mana = playerData.maxMana;
    
    addCombatLog(`🎉 LEVEL UP! You are now level ${playerData.level}!`, 'system');
    SoundEngine.play('levelUp');
    addChatMessage(`🎊 ${playerData.username} has reached level ${playerData.level}!`, 'system');
  }
}

function rollLoot() {
  if (Math.random() < 0.3 * (1 + (playerData.isDonor ? 0.5 : 0)) * adminConfig.dropRate) {
    const loot = ORE_TYPES[Math.floor(Math.random() * ORE_TYPES.length)];
    addToInventory(loot.name, 1);
    SoundEngine.play('lootDrop');
    addCombatLog(`📦 Found: ${loot.icon} ${loot.name}`, 'reward');
  }
}

function calculateDamage(baseDmg, enemyLevel) {
  const variance = 0.8 + Math.random() * 0.4;
  return Math.floor(baseDmg * variance * (1 + playerData.level / 10));
}

function addCombatLog(msg, type) {
  const log = document.getElementById('combatLog');
  const div = document.createElement('div');
  div.innerHTML = msg;
  div.className = 'log-' + type;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
  
  while (log.children.length > 20) {
    log.removeChild(log.firstChild);
  }
}

// ═══════════════════════════════════════
// DEATH & CHURCH SYSTEM
// ═══════════════════════════════════════

function playerDeath() {
  SoundEngine.play('playerDeath');
  playerData.isDead = true;
  playerData.deathTime = 30; // 30 seconds
  prayersReceived = [];
  
  document.getElementById('deathOverlay').classList.add('active');
  document.getElementById('reviveTimer').textContent = playerData.deathTime;
  document.getElementById('prayerCount').textContent = 0;
  
  addChatMessage(`💀 ${playerData.username} has fallen in battle!`, 'system');
  
  deathTimerInterval = setInterval(() => {
    playerData.deathTime--;
    document.getElementById('reviveTimer').textContent = playerData.deathTime;
    
    if (playerData.deathTime <= 0) {
      revivePlayer();
    }
  }, 1000);
}

function revivePlayer() {
  SoundEngine.play('revive');
  clearInterval(deathTimerInterval);
  playerData.isDead = false;
  playerData.hp = Math.floor(playerData.maxHp * 0.5);
  document.getElementById('deathOverlay').classList.remove('active');
  updateUI();
  addChatMessage(`✨ ${playerData.username} has been revived!`, 'system');
}

function prayForPlayer(playerName) {
  SoundEngine.play('prayer');
  if (prayersReceived.includes(currentUser)) {
    addChatMessage('You have already prayed for this player!', 'system');
    return;
  }
  
  prayersReceived.push(currentUser);
  playerData.deathTime = Math.max(0, playerData.deathTime - 3);
  
  document.getElementById('prayerCount').textContent = prayersReceived.length;
  const prayerList = document.getElementById('prayerList');
  prayerList.innerHTML = prayersReceived.map(p => `🙏 ${p}`).join('<br>');
  
  addChatMessage(`🙏 ${currentUser} prayed for ${playerName}'s revival!`, 'system');
}

// ═══════════════════════════════════════
// MINING & GATHERING (with 10s cooldown)
// ═══════════════════════════════════════

function gatherResource() {
  if (miningCooldown) return;
  
  const roll = Math.random() * 100;
  let cumulative = 0;
  let found = null;
  
  for (let ore of ORE_TYPES) {
    cumulative += ore.weight * (ore.name === 'Oracle Ore' ? adminConfig.oracleDrop * 100 : 1);
    if (roll <= cumulative) {
      found = ore;
      break;
    }
  }
  
  if (!found) found = ORE_TYPES[0];
  
  const dwarfBonus = playerData.race === 'dwarf' ? 1.25 : 1;
  const amount = Math.floor((1 + Math.random() * 3) * adminConfig.miningYield * (1 + (playerData.isDonor ? 0.5 : 0)) * dwarfBonus);
  addToInventory(found.name, amount);
  SoundEngine.play(found.name === 'Oracle Ore' ? 'oracleOre' : 'miningHit');
  setTimeout(() => SoundEngine.play('orePickup'), 120);
  
  const result = document.getElementById('gatherResult');
  result.innerHTML = `⛏️ You mined <strong style="color: var(--${found.rarity})">${amount}x ${found.icon} ${found.name}</strong>!`;
  
  if (found.name === 'Oracle Ore') {
    addChatMessage(`💖 ${playerData.username} has discovered a legendary Oracle Ore!`, 'system');
  }
  
  playerData.exp += 5;
  updateUI();
  updateResourceInventory();
  updateInventoryUI();
  saveUserData();
  
  // Start 0.5s cooldown
  miningCooldown = true;
  document.getElementById('mineBtn').disabled = true;
  document.getElementById('mineCooldown').style.display = 'block';
  let cooldown = 0.5;
  
  const cooldownInterval = setInterval(() => {
    cooldown -= 0.1;
    document.getElementById('cooldownTimer').textContent = cooldown.toFixed(1);
    
    if (cooldown <= 0) {
      clearInterval(cooldownInterval);
      miningCooldown = false;
      document.getElementById('mineBtn').disabled = false;
      document.getElementById('mineCooldown').style.display = 'none';
    }
  }, 100);
}

function updateResourceInventory() {
  const container = document.getElementById('resourceInventory');
  container.innerHTML = '';
  
  for (let [item, count] of Object.entries(playerData.inventory)) {
    const ore = ORE_TYPES.find(o => o.name === item);
    if (!ore) continue;
    
    const div = document.createElement('div');
    div.className = `inventory-item item-rarity-${ore.rarity}`;
    div.innerHTML = `
      <div class="item-icon">${ore.icon}</div>
      <div class="item-name">${item}</div>
      <div class="item-count">x${count}</div>
    `;
    div.onclick = () => showItemMenu(item, count);
    container.appendChild(div);
  }
}

function addToInventory(itemName, amount) {
  playerData.inventory[itemName] = (playerData.inventory[itemName] || 0) + amount;
}

function showItemMenu(item, count) {
  const ore = ORE_TYPES.find(o => o.name === item);
  if (!ore) return;
  showConfirmDialog(
    `Sell all <strong>${count}x ${ore.icon} ${item}</strong> for <strong style="color:var(--gold)">${ore.value * count} gold</strong>?`,
    () => {
      playerData.gold += ore.value * count;
      delete playerData.inventory[item];
      updateUI();
      updateResourceInventory();
      updateInventoryUI();
      addChatMessage(`💰 Sold ${count}x ${item} for ${ore.value * count} gold!`, 'system');
      saveUserData();
    }
  );
}

// ═══════════════════════════════════════
// INVENTORY SYSTEM
// ═══════════════════════════════════════

function updateInventoryUI() {
  const grid = document.getElementById('mainInventoryGrid');
  grid.innerHTML = '';
  
  const items = Object.entries(playerData.inventory);
  if (items.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--text-dim); padding: 40px;">Empty inventory</div>';
    return;
  }
  
  items.forEach(([name, count]) => {
    const itemData = getItemData(name);
    
    const div = document.createElement('div');
    div.className = `inventory-item item-rarity-${itemData.rarity}`;
    div.innerHTML = `
      <div class="item-icon">${itemData.icon}</div>
      <div class="item-name">${name}</div>
      <div class="item-count">x${count}</div>
    `;
    div.onclick = () => showItemContextMenu(name, count);
    div.style.cursor = 'pointer';
    grid.appendChild(div);
  });
  
  // Update stats
  const totalItems = items.reduce((sum, [_, count]) => sum + count, 0);
  const totalValue = items.reduce((sum, [name, count]) => {
    const itemData = getItemData(name);
    return sum + (itemData.value * count);
  }, 0);
  
  document.getElementById('invTotalItems').textContent = totalItems;
  document.getElementById('invTotalValue').textContent = totalValue + 'g';
  document.getElementById('invWeight').textContent = `${totalItems} / 500`;
  
  // Update equipped display
  updateEquippedDisplay();
}

function filterInventory(type) {
  // Update tab active state
  document.querySelectorAll('.town-tab').forEach(t => t.classList.remove('active'));
  event.target.classList.add('active');
  
  updateInventoryUI(); // In full version, would filter by type
}

function usePotion(type) {
  const potionName = type === 'health' ? 'Health Potion' : 'Mana Potion';
  
  if (!playerData.inventory[potionName] || playerData.inventory[potionName] <= 0) {
    addChatMessage('❌ You don\'t have any ' + potionName + 's!', 'system');
    return;
  }
  
  playerData.inventory[potionName]--;
  if (playerData.inventory[potionName] <= 0) delete playerData.inventory[potionName];
  
  if (type === 'health') {
    playerData.hp = Math.min(playerData.maxHp, playerData.hp + 50);
    addChatMessage('❤️ Restored 50 HP!', 'system');
  } else {
    playerData.mana = Math.min(playerData.maxMana, playerData.mana + 50);
    addChatMessage('🧪 Restored 50 Mana!', 'system');
  }
  
  updateUI();
  updateInventoryUI();
}

// ═══════════════════════════════════════
// TOWN SYSTEMS
// ═══════════════════════════════════════

function showTownTab(tab) {
  document.querySelectorAll('.town-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.town-section').forEach(s => s.classList.remove('active'));
  
  event.target.classList.add('active');
  document.getElementById(`town-${tab}`).classList.add('active');
  
  if (tab === 'market') {
    refreshMarketUI();
  } else if (tab === 'craft') {
    displayCraftingUI();
  }
}

function refreshShop() {
  shopItems = [];
  
  // Always include potions
  shopItems.push({ name: 'Health Potion', price: 15 });
  shopItems.push({ name: 'Mana Potion', price: 20 });
  
  // Random items from pool
  const shuffled = [...SHOP_ITEMS_POOL].sort(() => Math.random() - 0.5);
  shopItems.push(...shuffled.slice(0, 6));
  
  const container = document.getElementById('shopListings');
  container.innerHTML = '';
  
  shopItems.forEach(shopItem => {
    const itemData = getItemData(shopItem.name);
    
    const div = document.createElement('div');
    div.className = 'market-item';
    div.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <div style="font-family: var(--font-display); font-size: 16px; font-weight: 700; color: var(--${itemData.rarity});">${shopItem.name}</div>
        <div style="font-size: 36px;">${itemData.icon}</div>
      </div>
      ${itemData.atk || itemData.def || itemData.mag || itemData.restoreHp || itemData.restoreMana ? `
        <div style="font-size: 12px; color: var(--text-dim); margin-bottom: 8px;">
          ${itemData.atk ? `⚔️ +${itemData.atk} ATK ` : ''}
          ${itemData.def ? `🛡️ +${itemData.def} DEF ` : ''}
          ${itemData.mag ? `✨ +${itemData.mag} MAG ` : ''}
          ${itemData.restoreHp ? `❤️ +${itemData.restoreHp} HP ` : ''}
          ${itemData.restoreMana ? `🧪 +${itemData.restoreMana} Mana ` : ''}
        </div>
      ` : ''}
      <div style="font-size: 18px; font-weight: 700; color: var(--gold); margin-bottom: 12px;">🪙 ${shopItem.price} Gold</div>
      <button class="btn" onclick="buyShopItem('${shopItem.name}', ${shopItem.price})" style="width: 100%;">Purchase</button>
    `;
    container.appendChild(div);
  });
}

function buyShopItem(name, price) {
  SoundEngine.play('buy');
  if (playerData.gold >= price) {
    playerData.gold -= price;
    addToInventory(name, 1);
    addChatMessage(`🛒 Purchased ${name} for ${price} gold!`, 'system');
    updateUI();
    updateInventoryUI();
  } else {
    showNotification('Not enough gold!', 'error');
  }
}

function showCreateListing() {
  const html = `
    <div class="modal active" onclick="if(event.target.classList.contains('modal'))closeModal()">
      <div class="modal-content" style="max-width: 440px;" onclick="event.stopPropagation()">
        <span class="modal-close" onclick="closeModal()">✕</span>
        <div style="font-family: var(--font-display); font-size: 22px; margin-bottom: 20px; color: var(--accent);">
          ➕ Create Market Listing
        </div>
        <div style="display: flex; flex-direction: column; gap: 14px;">
          <input id="listingItemInput" class="login-input" placeholder="Item name" style="margin-bottom:0;" />
          <input id="listingQtyInput" class="login-input" type="number" min="1" placeholder="Quantity" style="margin-bottom:0;" />
          <input id="listingPriceInput" class="login-input" type="number" min="1" placeholder="Price per unit (gold)" style="margin-bottom:0;" />
          <button class="btn" onclick="submitCreateListing()" style="width:100%; padding:14px; font-family:var(--font-display); letter-spacing:1px;">
            📋 Post Listing
          </button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
}

function submitCreateListing() {
  const item = document.getElementById('listingItemInput').value.trim();
  const qty = parseInt(document.getElementById('listingQtyInput').value);
  const price = parseInt(document.getElementById('listingPriceInput').value);

  if (!item || !qty || !price) {
    showNotification('Please fill in all fields!', 'error');
    return;
  }
  if (!playerData.inventory[item] || playerData.inventory[item] < qty) {
    showNotification(`You don't have ${qty}x ${item}!`, 'error');
    return;
  }

  playerData.inventory[item] -= qty;
  if (playerData.inventory[item] <= 0) delete playerData.inventory[item];

  addChatMessage(`📋 Created listing: ${qty}x ${item} @ ${price}g each`, 'system');
  closeModal();
  updateInventoryUI();
  saveUserData();
}

// ═══════════════════════════════════════
// FRIENDS SYSTEM
// ═══════════════════════════════════════

function addFriend() {
  const name = document.getElementById('friendAddInput').value.trim();
  if (!name) return;
  
  if (playerData.friendsList.includes(name)) {
    addChatMessage('Already friends with ' + name, 'system');
    return;
  }
  
  playerData.friendsList.push(name);
  document.getElementById('friendAddInput').value = '';
  updateFriendsList();
  addChatMessage(`✅ Added ${name} to friends list!`, 'system');
  saveUserData();
}

function updateFriendsList() {
  const container = document.getElementById('friendsList');
  document.getElementById('friendsCount').textContent = playerData.friendsList.length;
  
  if (playerData.friendsList.length === 0) {
    container.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--text-dim); font-size: 13px;">No friends added yet</div>';
    return;
  }
  
  container.innerHTML = playerData.friendsList.map(friend => {
    const isOnline = onlinePlayers.includes(friend);
    return `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; margin-bottom: 8px;">
        <div>
          <div style="font-weight: 700; font-size: 14px;">${isOnline ? '🟢' : '⚫'} ${friend}</div>
          <div style="font-size: 11px; color: var(--text-dim);">${isOnline ? 'Online' : 'Offline'}</div>
        </div>
        <button class="btn" onclick="whisperPlayer('${friend}')" style="padding: 6px 12px; font-size: 12px;">Whisper</button>
      </div>
    `;
  }).join('');
}

function updateOnlinePlayersList() {
  const container = document.getElementById('onlinePlayersList');
  container.innerHTML = onlinePlayers.map(player => `
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; margin-bottom: 8px;">
      <div style="font-weight: 700; font-size: 14px;">🟢 ${player}</div>
      <button class="btn" onclick="whisperPlayer('${player}')" style="padding: 6px 12px; font-size: 12px;">Whisper</button>
    </div>
  `).join('');
}

// ═══════════════════════════════════════
// CHAT SYSTEM (with whisper tabs & tab completion)
// ═══════════════════════════════════════

function switchChatTab(channel, element) {
  chatChannel = channel;
  document.querySelectorAll('.chat-tab').forEach(t => t.classList.remove('active'));
  element.classList.add('active');
}

function handleChatKeypress(e) {
  const input = document.getElementById('chatInput');
  
  // TAB key for player name completion
  if (e.key === 'Tab') {
    e.preventDefault();
    
    const text = input.value;
    if (text.startsWith('/tell ')) {
      const parts = text.split(' ');
      if (parts.length === 2) {
        // Cycle through online players
        playerTabIndex = (playerTabIndex + 1) % onlinePlayers.length;
        input.value = '/tell ' + onlinePlayers[playerTabIndex] + ' ';
      }
    }
  }
}

function sendChat() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;
  
  // Check for /tell command
  if (msg.startsWith('/tell ')) {
    const parts = msg.substring(6).trim().split(' ');
    const targetPlayer = parts[0];
    const whisperMsg = parts.slice(1).join(' ');
    
    if (!whisperMsg) {
      addChatMessage('❌ Usage: /tell <player> <message>', 'system');
      input.value = '';
      return;
    }
    
    // Create whisper tab if doesn't exist
    if (!playerData.whisperTabs[targetPlayer]) {
      createWhisperTab(targetPlayer);
    }
    
    addChatMessage(`[WHISPER to ${targetPlayer}] ${whisperMsg}`, 'whisper');
    SoundEngine.play('whisper');
    input.value = '';
    return;
  }
  
  const msgClass = playerData.isOwner ? 'owner' : 'player';
  const prefix = playerData.isDonor ? '⭐ ' : '';
  addChatMessage(`${prefix}[${chatChannel.toUpperCase()}] <strong>${playerData.username}</strong>: ${msg}`, msgClass);
  
  input.value = '';
}

function createWhisperTab(playerName) {
  playerData.whisperTabs[playerName] = true;
  
  const tabsContainer = document.getElementById('chatTabsContainer');
  const tab = document.createElement('button');
  tab.className = 'chat-tab';
  tab.dataset.channel = 'whisper-' + playerName;
  tab.innerHTML = `${playerName} <span class="chat-tab-close" onclick="closeWhisperTab('${playerName}', event)">✕</span>`;
  tab.onclick = () => switchChatTab('whisper-' + playerName, tab);
  tabsContainer.appendChild(tab);
}

function closeWhisperTab(playerName, e) {
  e.stopPropagation();
  delete playerData.whisperTabs[playerName];
  
  const tabs = document.querySelectorAll('.chat-tab');
  tabs.forEach(tab => {
    if (tab.dataset.channel === 'whisper-' + playerName) {
      tab.remove();
    }
  });
  
  // Switch back to global
  chatChannel = 'global';
  document.querySelector('[data-channel="global"]').classList.add('active');
}

function whisperPlayer(playerName) {
  document.getElementById('chatInput').value = `/tell ${playerName} `;
  document.getElementById('chatInput').focus();
}

function addChatMessage(msg, type) {
  const chat = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = 'chat-msg chat-msg-' + type;
  div.innerHTML = msg;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  
  while (chat.children.length > 100) {
    chat.removeChild(chat.firstChild);
  }
}

// ═══════════════════════════════════════
// PARTY SYSTEM
// ═══════════════════════════════════════

function inviteToParty() {
  const input = document.getElementById('partyInviteInput');
  const name = input.value.trim();
  if (!name) return;
  
  addChatMessage(`📨 Party invitation sent to ${name}`, 'system');
  input.value = '';
}

// ═══════════════════════════════════════
// BOSS RAID
// ═══════════════════════════════════════

function attackBoss() {
  if (!currentBoss) {
    currentBoss = { ...BOSS_TYPES[0] };
    currentBoss.currentHp = currentBoss.hp;
  }
  
  const damage = calculateDamage(playerData.atk + playerData.mag, currentBoss.level);
  currentBoss.currentHp -= damage;
  
  updateBossHp();
  addChatMessage(`⚔️ ${playerData.username} struck the boss for ${damage} damage!`, 'party');
  
  if (currentBoss.currentHp <= 0) {
    defeatBoss();
  }
}

function updateBossHp() {
  const percent = (currentBoss.currentHp / currentBoss.hp) * 100;
  document.getElementById('bossHpBar').style.width = percent + '%';
  document.getElementById('bossHpBar').textContent = `${Math.max(0, Math.floor(currentBoss.currentHp))} / ${currentBoss.hp}`;
}

function defeatBoss() {
  const reward = Math.floor(currentBoss.gold / 10);
  playerData.gold += reward;
  playerData.exp += currentBoss.exp;
  
  addChatMessage(`🏆 ${currentBoss.name} has been vanquished! All raiders receive rewards!`, 'system');
  checkLevelUp();
  updateUI();
  
  currentBoss = null;
}

function useBossAbility() {
  if (playerData.mana < 50) {
    addChatMessage('❌ Not enough mana for ultimate ability!', 'system');
    return;
  }
  
  playerData.mana -= 50;
  const damage = calculateDamage(playerData.mag * 3, currentBoss.level);
  currentBoss.currentHp -= damage;
  
  addChatMessage(`💥 ${playerData.username} unleashed an ULTIMATE ability for ${damage} damage!`, 'party');
  updateBossHp();
  updateUI();
}

// ═══════════════════════════════════════
// ADMIN PANEL
// ═══════════════════════════════════════

function sendBroadcast() {
  const msg = document.getElementById('broadcastInput').value.trim();
  if (!msg) return;
  
  addChatMessage(`👑 [BROADCAST] ${msg}`, 'owner');
  document.getElementById('broadcastInput').value = '';
}

// ═══════════════════════════════════════
// PLAYER MARKET SYSTEM
// ═══════════════════════════════════════

function initMarketSystem() {
  loadGlobalMarket();
  loadPriceHistory();
  
  if (globalMarket.length === 0) {
    generateInitialMarketListings();
  }
}

function loadGlobalMarket() {
  const saved = localStorage.getItem(DB_MARKET);
  if (saved) {
    globalMarket = JSON.parse(saved);
    const now = Date.now();
    globalMarket = globalMarket.filter(listing => {
      return (now - listing.timestamp) < (7 * 24 * 60 * 60 * 1000);
    });
    saveGlobalMarket();
  }
}

function saveGlobalMarket() {
  localStorage.setItem(DB_MARKET, JSON.stringify(globalMarket));
}

function loadPriceHistory() {
  const saved = localStorage.getItem(DB_PRICE_HISTORY);
  if (saved) {
    marketPriceHistory = JSON.parse(saved);
  }
}

function savePriceHistory() {
  localStorage.setItem(DB_PRICE_HISTORY, JSON.stringify(marketPriceHistory));
}

function generateInitialMarketListings() {
  const npcListings = [
    { item: 'Iron Ore', quantity: 50, pricePerUnit: 12, seller: 'Merchant_Guild', type: 'sell' },
    { item: 'Silver Ore', quantity: 20, pricePerUnit: 28, seller: 'Dwarven_Trader', type: 'sell' },
    { item: 'Health Potion', quantity: 100, pricePerUnit: 18, seller: 'Alchemist_Shop', type: 'sell' },
    { item: 'Mana Potion', quantity: 100, pricePerUnit: 22, seller: 'Mystic_Emporium', type: 'sell' },
    { item: 'Iron Sword', quantity: 5, pricePerUnit: 55, seller: 'Blacksmith_Guild', type: 'sell' },
    { item: 'Gold Ore', quantity: 10, pricePerUnit: 55, seller: 'Mining_Consortium', type: 'sell' },
    { item: 'Copper Ore', quantity: 200, pricePerUnit: 7, seller: 'Resource_Buyer', type: 'buy' },
    { item: 'Iron Ore', quantity: 100, pricePerUnit: 9, seller: 'Forge_Master', type: 'buy' }
  ];
  
  npcListings.forEach(listing => {
    const newListing = {
      id: Date.now() + Math.random(),
      item: listing.item,
      quantity: listing.quantity,
      pricePerUnit: listing.pricePerUnit,
      totalPrice: listing.quantity * listing.pricePerUnit,
      type: listing.type,
      seller: listing.seller,
      isNPC: true,
      timestamp: Date.now(),
      status: 'active'
    };
    globalMarket.push(newListing);
  });
  
  saveGlobalMarket();
}

function getMarketDataForItem(itemName) {
  const listings = globalMarket.filter(l => l.item === itemName && l.status === 'active');
  
  const sellOrders = listings.filter(l => l.type === 'sell');
  const buyOrders = listings.filter(l => l.type === 'buy');
  
  const lowestSell = sellOrders.length > 0 ? Math.min(...sellOrders.map(l => l.pricePerUnit)) : null;
  const highestBuy = buyOrders.length > 0 ? Math.max(...buyOrders.map(l => l.pricePerUnit)) : null;
  
  const history = marketPriceHistory[itemName] || [];
  const recent24h = history.filter(h => (Date.now() - h.timestamp) < (24 * 60 * 60 * 1000));
  
  const avgPrice = recent24h.length > 0
    ? Math.floor(recent24h.reduce((sum, h) => sum + h.price, 0) / recent24h.length)
    : null;
  
  const volume24h = recent24h.reduce((sum, h) => sum + h.quantity, 0);
  
  return { lowestSell, highestBuy, avgPrice, volume24h, sellOrders: sellOrders.length, buyOrders: buyOrders.length };
}

function recordTransaction(itemName, quantity, pricePerUnit) {
  if (!marketPriceHistory[itemName]) {
    marketPriceHistory[itemName] = [];
  }
  
  marketPriceHistory[itemName].push({
    price: pricePerUnit,
    quantity: quantity,
    timestamp: Date.now()
  });
  
  if (marketPriceHistory[itemName].length > 100) {
    marketPriceHistory[itemName] = marketPriceHistory[itemName].slice(-100);
  }
  
  savePriceHistory();
}

function showCreateMarketListing() {
  const html = `
    <div class="modal active" id="createListingModal" onclick="if(event.target.id==='createListingModal')closeCreateListing()">
      <div class="modal-content" style="max-width: 700px;" onclick="event.stopPropagation()">
        <span class="modal-close" onclick="closeCreateListing()">✕</span>
        <div style="font-family: var(--font-display); font-size: 24px; margin-bottom: 20px; color: var(--accent);">
          Create Market Listing
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
          <div>
            <label style="display: block; font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--text-dim); margin-bottom: 8px;">
              Listing Type
            </label>
            <select id="listingType" onchange="updateListingForm()" style="width: 100%; padding: 12px; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 6px; color: var(--text); font-size: 14px; margin-bottom: 16px;">
              <option value="sell">🔴 SELL Order (I want to sell)</option>
              <option value="buy">🟢 BUY Order (I want to buy)</option>
            </select>
            
            <label style="display: block; font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--text-dim); margin-bottom: 8px;">
              Item
            </label>
            <select id="listingItem" onchange="updateItemPreview()" style="width: 100%; padding: 12px; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 6px; color: var(--text); font-size: 14px; margin-bottom: 16px;">
            </select>
            
            <label style="display: block; font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--text-dim); margin-bottom: 8px;">
              Quantity
            </label>
            <input type="number" id="listingQuantity" min="1" value="1" oninput="updateListingPreview()" style="width: 100%; padding: 12px; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 6px; color: var(--text); font-size: 14px; margin-bottom: 16px;">
            
            <label style="display: block; font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--text-dim); margin-bottom: 8px;">
              Price Per Unit (Gold)
            </label>
            <input type="number" id="listingPrice" min="1" value="10" oninput="updateListingPreview()" style="width: 100%; padding: 12px; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 6px; color: var(--text); font-size: 14px; margin-bottom: 16px;">
          </div>
          
          <div>
            <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 12px; padding: 20px; margin-bottom: 16px;">
              <div style="font-size: 14px; font-weight: 700; color: var(--accent); margin-bottom: 12px;">Market Info</div>
              <div style="font-size: 13px; line-height: 2;">
                <div style="display: flex; justify-content: space-between;">
                  <span>Current Avg:</span>
                  <strong id="avgPrice">--</strong>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span>Lowest Sell:</span>
                  <strong id="lowestSell" style="color: var(--hp);">--</strong>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span>Highest Buy:</span>
                  <strong id="highestBuy" style="color: var(--exp);">--</strong>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span>24h Volume:</span>
                  <strong id="volume24h">--</strong>
                </div>
              </div>
            </div>
            
            <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 12px; padding: 20px;">
              <div style="font-size: 14px; font-weight: 700; color: var(--gold); margin-bottom: 12px;">Order Summary</div>
              <div style="font-size: 13px; line-height: 2;">
                <div style="display: flex; justify-content: space-between;">
                  <span>Order Type:</span>
                  <strong id="summaryType">SELL</strong>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span>Quantity:</span>
                  <strong id="summaryQty">1</strong>
                </div>
                <div style="display: flex; justify-content: space-between;">
                  <span>Price Each:</span>
                  <strong id="summaryPrice">10g</strong>
                </div>
                <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px solid var(--border); margin-top: 8px;">
                  <span style="font-size: 15px;">Total:</span>
                  <strong id="summaryTotal" style="color: var(--gold); font-size: 16px;">10g</strong>
                </div>
              </div>
            </div>
            
            <div id="listingWarning" style="display: none; background: rgba(255, 71, 87, 0.1); border: 1px solid var(--hp); border-radius: 8px; padding: 12px; margin-top: 12px; font-size: 12px; color: var(--hp);"></div>
          </div>
        </div>
        
        <button class="btn" onclick="confirmCreateListing()" style="width: 100%; margin-top: 20px; padding: 16px; font-size: 16px; font-family: var(--font-display); letter-spacing: 1px;">
          CREATE LISTING
        </button>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', html);
  populateItemDropdown();
  updateListingForm();
}

function populateItemDropdown() {
  const select = document.getElementById('listingItem');
  select.innerHTML = '';
  
  Object.keys(playerData.inventory).forEach(itemName => {
    const option = document.createElement('option');
    option.value = itemName;
    option.textContent = `${itemName} (Own: ${playerData.inventory[itemName]})`;
    select.appendChild(option);
  });
  
  if (select.options.length === 0) {
    select.innerHTML = '<option value="">No items in inventory</option>';
  }
  
  updateItemPreview();
}

function updateListingForm() {
  const type = document.getElementById('listingType').value;
  
  if (type === 'buy') {
    const select = document.getElementById('listingItem');
    select.innerHTML = '';
    
    const commonItems = ['Copper Ore', 'Iron Ore', 'Silver Ore', 'Gold Ore', 'Platinum Ore', 'Mithril Ore', 'Oracle Ore', 
                         'Health Potion', 'Mana Potion', 'Iron Sword', 'Steel Armor', 'Mystic Staff', 'Legendary Blade'];
    
    commonItems.forEach(item => {
      const option = document.createElement('option');
      option.value = item;
      option.textContent = item;
      select.appendChild(option);
    });
  } else {
    populateItemDropdown();
  }
  
  updateItemPreview();
}

function updateItemPreview() {
  const itemName = document.getElementById('listingItem').value;
  if (!itemName) return;
  
  const marketData = getMarketDataForItem(itemName);
  
  document.getElementById('avgPrice').textContent = marketData.avgPrice ? marketData.avgPrice + 'g' : '--';
  document.getElementById('lowestSell').textContent = marketData.lowestSell ? marketData.lowestSell + 'g' : '--';
  document.getElementById('highestBuy').textContent = marketData.highestBuy ? marketData.highestBuy + 'g' : '--';
  document.getElementById('volume24h').textContent = marketData.volume24h || '0';
  
  updateListingPreview();
}

function updateListingPreview() {
  const type = document.getElementById('listingType').value;
  const qty = parseInt(document.getElementById('listingQuantity').value) || 0;
  const price = parseInt(document.getElementById('listingPrice').value) || 0;
  const itemName = document.getElementById('listingItem').value;
  
  document.getElementById('summaryType').textContent = type.toUpperCase();
  document.getElementById('summaryQty').textContent = qty;
  document.getElementById('summaryPrice').textContent = price + 'g';
  document.getElementById('summaryTotal').textContent = (qty * price) + 'g';
  
  const warning = document.getElementById('listingWarning');
  
  if (type === 'sell' && (!playerData.inventory[itemName] || playerData.inventory[itemName] < qty)) {
    warning.style.display = 'block';
    warning.textContent = '⚠️ You don\'t have enough of this item in your inventory!';
  } else if (type === 'buy' && playerData.gold < (qty * price)) {
    warning.style.display = 'block';
    warning.textContent = '⚠️ You don\'t have enough gold to place this buy order!';
  } else {
    warning.style.display = 'none';
  }
}

function confirmCreateListing() {
  const type = document.getElementById('listingType').value;
  const itemName = document.getElementById('listingItem').value;
  const qty = parseInt(document.getElementById('listingQuantity').value) || 0;
  const price = parseInt(document.getElementById('listingPrice').value) || 0;
  
  if (!itemName || qty <= 0 || price <= 0) {
    showNotification('Please fill in all fields correctly!', 'error');
    return;
  }
  
  if (type === 'sell') {
    if (!playerData.inventory[itemName] || playerData.inventory[itemName] < qty) {
      showNotification('You don\'t have enough of this item!', 'error');
      return;
    }
    playerData.inventory[itemName] -= qty;
    if (playerData.inventory[itemName] <= 0) {
      delete playerData.inventory[itemName];
    }
  } else {
    if (playerData.gold < (qty * price)) {
      showNotification('You don\'t have enough gold!', 'error');
      return;
    }
    playerData.gold -= (qty * price);
  }
  
  const listing = {
    id: Date.now() + Math.random(),
    item: itemName,
    quantity: qty,
    pricePerUnit: price,
    totalPrice: qty * price,
    type: type,
    seller: playerData.username,
    isNPC: false,
    timestamp: Date.now(),
    status: 'active'
  };
  
  globalMarket.push(listing);
  
  if (!playerData.marketListings) playerData.marketListings = [];
  playerData.marketListings.push(listing.id);
  
  addChatMessage(`📋 Created ${type.toUpperCase()} order: ${qty}x ${itemName} @ ${price}g each`, 'system');
  
  saveGlobalMarket();
  saveUserData();
  updateUI();
  updateInventoryUI();
  closeCreateListing();
  refreshMarketUI();
}

function closeCreateListing() {
  const modal = document.getElementById('createListingModal');
  if (modal) modal.remove();
}

function refreshMarketUI() {
  const container = document.getElementById('playerMarketListings');
  if (!container) return;
  
  const searchTerm = document.getElementById('marketSearchInput')?.value.toLowerCase() || '';
  const sortBy = document.getElementById('marketSortSelect')?.value || 'newest';
  
  let activeListings = globalMarket.filter(l => l.status === 'active');
  
  if (searchTerm) {
    activeListings = activeListings.filter(l => l.item.toLowerCase().includes(searchTerm));
  }
  
  if (activeListings.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 60px; color: var(--text-dim);">
        <div style="font-size: 48px; margin-bottom: 16px;">📦</div>
        <div style="font-size: 18px; font-weight: 700; margin-bottom: 8px;">No Listings Found</div>
        <div style="font-size: 14px;">${searchTerm ? 'Try a different search term' : 'Be the first to create a listing!'}</div>
      </div>
    `;
    return;
  }
  
  const groupedListings = {};
  activeListings.forEach(listing => {
    if (!groupedListings[listing.item]) {
      groupedListings[listing.item] = { sell: [], buy: [] };
    }
    groupedListings[listing.item][listing.type].push(listing);
  });
  
  Object.keys(groupedListings).forEach(item => {
    groupedListings[item].sell.sort((a, b) => a.pricePerUnit - b.pricePerUnit);
    groupedListings[item].buy.sort((a, b) => b.pricePerUnit - a.pricePerUnit);
  });
  
  let html = '';
  
  Object.keys(groupedListings).forEach(itemName => {
    const data = groupedListings[itemName];
    const marketData = getMarketDataForItem(itemName);
    
    const ore = ORE_TYPES.find(o => o.name === itemName);
    const rarity = ore ? ore.rarity : 'common';
    
    html += `
      <div style="background: var(--bg-panel); border: 2px solid var(--border); border-radius: 12px; padding: 24px; margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
          <div>
            <div style="font-family: var(--font-display); font-size: 20px; font-weight: 700; color: var(--${rarity});">${itemName}</div>
            <div style="font-size: 12px; color: var(--text-dim); margin-top: 4px;">
              Avg: ${marketData.avgPrice ? marketData.avgPrice + 'g' : '--'} | 
              Vol 24h: ${marketData.volume24h || 0} |
              ${marketData.sellOrders} sells, ${marketData.buyOrders} buys
            </div>
          </div>
          <button class="btn" onclick="showItemMarketDetails('${itemName}')" style="padding: 8px 16px; font-size: 13px;">
            📊 Details
          </button>
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div>
            <div style="font-size: 13px; font-weight: 700; color: var(--hp); margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.5px;">
              🔴 Sell Orders (${data.sell.length})
            </div>
            <div style="max-height: 200px; overflow-y: auto;">
              ${data.sell.slice(0, 5).map(listing => `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 6px; margin-bottom: 6px;">
                  <div style="font-size: 13px;">
                    <strong>${listing.quantity}x</strong> @ <strong style="color: var(--gold);">${listing.pricePerUnit}g</strong>
                    <div style="font-size: 11px; color: var(--text-dim);">by ${listing.seller}</div>
                  </div>
                  ${listing.seller !== playerData.username ? `
                    <button class="btn" onclick="buyFromMarket(${listing.id})" style="padding: 6px 12px; font-size: 11px;">
                      Buy
                    </button>
                  ` : `
                    <button class="btn" onclick="cancelMarketListing(${listing.id})" style="padding: 6px 12px; font-size: 11px; background: var(--hp);">
                      Cancel
                    </button>
                  `}
                </div>
              `).join('')}
              ${data.sell.length === 0 ? '<div style="text-align: center; padding: 20px; color: var(--text-dim); font-size: 12px;">No sell orders</div>' : ''}
              ${data.sell.length > 5 ? `<div style="text-align: center; padding: 8px; font-size: 11px; color: var(--text-dim);">+${data.sell.length - 5} more</div>` : ''}
            </div>
          </div>
          
          <div>
            <div style="font-size: 13px; font-weight: 700; color: var(--exp); margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.5px;">
              🟢 Buy Orders (${data.buy.length})
            </div>
            <div style="max-height: 200px; overflow-y: auto;">
              ${data.buy.slice(0, 5).map(listing => `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 6px; margin-bottom: 6px;">
                  <div style="font-size: 13px;">
                    <strong>${listing.quantity}x</strong> @ <strong style="color: var(--gold);">${listing.pricePerUnit}g</strong>
                    <div style="font-size: 11px; color: var(--text-dim);">by ${listing.seller}</div>
                  </div>
                  ${listing.seller !== playerData.username ? `
                    <button class="btn" onclick="sellToMarket(${listing.id})" style="padding: 6px 12px; font-size: 11px;">
                      Sell
                    </button>
                  ` : `
                    <button class="btn" onclick="cancelMarketListing(${listing.id})" style="padding: 6px 12px; font-size: 11px; background: var(--hp);">
                      Cancel
                    </button>
                  `}
                </div>
              `).join('')}
              ${data.buy.length === 0 ? '<div style="text-align: center; padding: 20px; color: var(--text-dim); font-size: 12px;">No buy orders</div>' : ''}
              ${data.buy.length > 5 ? `<div style="text-align: center; padding: 8px; font-size: 11px; color: var(--text-dim);">+${data.buy.length - 5} more</div>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

function buyFromMarket(listingId) {
  SoundEngine.play('buy');
  const listing = globalMarket.find(l => l.id === listingId);
  if (!listing || listing.status !== 'active') {
    showNotification('This listing is no longer available!', 'error');
    return;
  }
  
  const totalCost = listing.totalPrice;
  
  if (playerData.gold < totalCost) {
    showNotification(`Not enough gold! Need ${totalCost}g, have ${playerData.gold}g.`, 'error');
    return;
  }
  
  playerData.gold -= totalCost;
  addToInventory(listing.item, listing.quantity);
  
  listing.status = 'sold';
  
  recordTransaction(listing.item, listing.quantity, listing.pricePerUnit);
  
  if (!playerData.marketHistory) playerData.marketHistory = [];
  playerData.marketHistory.push({
    type: 'purchase',
    item: listing.item,
    quantity: listing.quantity,
    price: listing.pricePerUnit,
    totalCost: totalCost,
    from: listing.seller,
    timestamp: Date.now()
  });
  
  addChatMessage(`✅ Purchased ${listing.quantity}x ${listing.item} for ${totalCost}g from ${listing.seller}`, 'system');
  
  saveGlobalMarket();
  saveUserData();
  updateUI();
  updateInventoryUI();
  refreshMarketUI();
}

function sellToMarket(listingId) {
  SoundEngine.play('sell');
  const listing = globalMarket.find(l => l.id === listingId);
  if (!listing || listing.status !== 'active') {
    showNotification('This listing is no longer available!', 'error');
    return;
  }
  
  if (!playerData.inventory[listing.item] || playerData.inventory[listing.item] < listing.quantity) {
    showNotification(`You don't have enough ${listing.item}! Need ${listing.quantity}, have ${playerData.inventory[listing.item] || 0}.`, 'error');
    return;
  }
  
  playerData.inventory[listing.item] -= listing.quantity;
  if (playerData.inventory[listing.item] <= 0) {
    delete playerData.inventory[listing.item];
  }
  
  const totalEarned = listing.totalPrice;
  playerData.gold += totalEarned;
  
  listing.status = 'fulfilled';
  
  recordTransaction(listing.item, listing.quantity, listing.pricePerUnit);
  
  if (!playerData.marketHistory) playerData.marketHistory = [];
  playerData.marketHistory.push({
    type: 'sale',
    item: listing.item,
    quantity: listing.quantity,
    price: listing.pricePerUnit,
    totalEarned: totalEarned,
    to: listing.seller,
    timestamp: Date.now()
  });
  
  addChatMessage(`✅ Sold ${listing.quantity}x ${listing.item} for ${totalEarned}g to ${listing.seller}`, 'system');
  
  saveGlobalMarket();
  saveUserData();
  updateUI();
  updateInventoryUI();
  refreshMarketUI();
}

function cancelMarketListing(listingId) {
  const listing = globalMarket.find(l => l.id === listingId);
  if (!listing || listing.seller !== playerData.username) {
    showNotification('Cannot cancel this listing!', 'error');
    return;
  }
  
  if (listing.type === 'sell') {
    addToInventory(listing.item, listing.quantity);
    addChatMessage(`📦 Returned ${listing.quantity}x ${listing.item} to your inventory`, 'system');
  } else {
    playerData.gold += listing.totalPrice;
    addChatMessage(`💰 Returned ${listing.totalPrice}g to your account`, 'system');
  }
  
  listing.status = 'cancelled';
  
  saveGlobalMarket();
  saveUserData();
  updateUI();
  updateInventoryUI();
  refreshMarketUI();
}

function showItemMarketDetails(itemName) {
  const marketData = getMarketDataForItem(itemName);
  const history = (marketPriceHistory[itemName] || [])
    .filter(h => (Date.now() - h.timestamp) < (24 * 60 * 60 * 1000))
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 10);
  
  const html = `
    <div class="modal active" onclick="if(event.target.classList.contains('modal'))closeModal()">
      <div class="modal-content" style="max-width: 800px;" onclick="event.stopPropagation()">
        <span class="modal-close" onclick="closeModal()">✕</span>
        <div style="font-family: var(--font-display); font-size: 28px; margin-bottom: 20px; color: var(--accent);">
          ${itemName} - Market Analysis
        </div>
        
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px;">
          <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; padding: 16px; text-align: center;">
            <div style="font-size: 11px; color: var(--text-dim); text-transform: uppercase; margin-bottom: 4px;">Avg Price</div>
            <div style="font-size: 24px; font-weight: 700; color: var(--gold);">${marketData.avgPrice || '--'}g</div>
          </div>
          <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; padding: 16px; text-align: center;">
            <div style="font-size: 11px; color: var(--text-dim); text-transform: uppercase; margin-bottom: 4px;">Lowest Sell</div>
            <div style="font-size: 24px; font-weight: 700; color: var(--hp);">${marketData.lowestSell || '--'}g</div>
          </div>
          <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; padding: 16px; text-align: center;">
            <div style="font-size: 11px; color: var(--text-dim); text-transform: uppercase; margin-bottom: 4px;">Highest Buy</div>
            <div style="font-size: 24px; font-weight: 700; color: var(--exp);">${marketData.highestBuy || '--'}g</div>
          </div>
          <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; padding: 16px; text-align: center;">
            <div style="font-size: 11px; color: var(--text-dim); text-transform: uppercase; margin-bottom: 4px;">24h Volume</div>
            <div style="font-size: 24px; font-weight: 700;">${marketData.volume24h}</div>
          </div>
        </div>
        
        <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 12px; padding: 20px;">
          <div style="font-size: 16px; font-weight: 700; margin-bottom: 16px; color: var(--accent);">Recent Transactions</div>
          ${history.length > 0 ? history.map(h => {
            const timeAgo = Math.floor((Date.now() - h.timestamp) / 60000);
            return `
              <div style="display: flex; justify-content: space-between; padding: 10px; background: var(--bg-primary); border-radius: 6px; margin-bottom: 6px;">
                <span style="font-size: 13px;">${h.quantity}x sold</span>
                <span style="font-size: 13px; color: var(--gold);">${h.price}g each</span>
                <span style="font-size: 11px; color: var(--text-dim);">${timeAgo}m ago</span>
              </div>
            `;
          }).join('') : '<div style="text-align: center; padding: 40px; color: var(--text-dim);">No recent transactions</div>'}
        </div>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', html);
}

function showMyListings() {
  const myListings = globalMarket.filter(l => l.seller === playerData.username && l.status === 'active');
  
  const html = `
    <div class="modal active" onclick="if(event.target.classList.contains('modal'))closeModal()">
      <div class="modal-content" style="max-width: 700px;" onclick="event.stopPropagation()">
        <span class="modal-close" onclick="closeModal()">✕</span>
        <div style="font-family: var(--font-display); font-size: 24px; margin-bottom: 20px; color: var(--accent);">
          My Active Listings (${myListings.length})
        </div>
        
        ${myListings.length > 0 ? myListings.map(listing => `
          <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; padding: 16px; margin-bottom: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div>
                <div style="font-size: 16px; font-weight: 700; margin-bottom: 4px;">${listing.item}</div>
                <div style="font-size: 13px; color: var(--text-dim);">
                  ${listing.type === 'sell' ? '🔴 SELL' : '🟢 BUY'}: ${listing.quantity}x @ ${listing.pricePerUnit}g each
                </div>
                <div style="font-size: 11px; color: var(--text-dim); margin-top: 4px;">
                  Total: ${listing.totalPrice}g | Listed ${Math.floor((Date.now() - listing.timestamp) / 60000)}m ago
                </div>
              </div>
              <button class="btn" onclick="cancelMarketListing(${listing.id});closeModal();refreshMarketUI()" style="padding: 8px 16px; font-size: 13px; background: var(--hp);">
                Cancel
              </button>
            </div>
          </div>
        `).join('') : '<div style="text-align: center; padding: 60px; color: var(--text-dim);">No active listings</div>'}
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', html);
}

function showMarketHistory() {
  if (!playerData.marketHistory) playerData.marketHistory = [];
  const history = playerData.marketHistory.slice().reverse().slice(0, 20);
  
  const html = `
    <div class="modal active" onclick="if(event.target.classList.contains('modal'))closeModal()">
      <div class="modal-content" style="max-width: 700px;" onclick="event.stopPropagation()">
        <span class="modal-close" onclick="closeModal()">✕</span>
        <div style="font-family: var(--font-display); font-size: 24px; margin-bottom: 20px; color: var(--accent);">
          Transaction History
        </div>
        
        ${history.length > 0 ? history.map(txn => {
          const timeAgo = Math.floor((Date.now() - txn.timestamp) / 60000);
          const isPurchase = txn.type === 'purchase';
          return `
            <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; padding: 16px; margin-bottom: 12px;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                  <div style="font-size: 14px; font-weight: 700; margin-bottom: 4px;">
                    ${isPurchase ? '📥 Purchased' : '📤 Sold'}: ${txn.quantity}x ${txn.item}
                  </div>
                  <div style="font-size: 12px; color: var(--text-dim);">
                    ${txn.price}g each • ${isPurchase ? 'from ' + txn.from : 'to ' + txn.to} • ${timeAgo}m ago
                  </div>
                </div>
                <div style="font-size: 18px; font-weight: 700; color: ${isPurchase ? 'var(--hp)' : 'var(--exp)'};">
                  ${isPurchase ? '-' : '+'}${isPurchase ? txn.totalCost : txn.totalEarned}g
                </div>
              </div>
            </div>
          `;
        }).join('') : '<div style="text-align: center; padding: 60px; color: var(--text-dim);">No transaction history</div>'}
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', html);
}

function closeModal() {
  document.querySelectorAll('.modal').forEach(m => m.remove());
}

function showChangelog() {
  let html = `
    <div class="modal active" onclick="if(event.target.classList.contains('modal'))closeModal()">
      <div class="modal-content" style="max-width: 800px;" onclick="event.stopPropagation()">
        <span class="modal-close" onclick="closeModal()">✕</span>
        <div style="font-family: var(--font-display); font-size: 32px; margin-bottom: 8px; color: var(--accent); text-align: center;">
          📋 Changelog & Updates
        </div>
        <div style="text-align: center; font-size: 13px; color: var(--text-dim); margin-bottom: 32px;">
          Current Version: <strong style="color: var(--accent);">${GAME_VERSION}</strong>
        </div>
  `;
  
  Object.entries(CHANGELOG).forEach(([version, data]) => {
    const isCurrentVersion = version === GAME_VERSION;
    html += `
      <div style="background: var(--bg-secondary); border: 2px solid ${isCurrentVersion ? 'var(--accent)' : 'var(--border)'}; border-radius: 12px; padding: 24px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
          <div>
            <div style="font-family: var(--font-display); font-size: 20px; font-weight: 700; color: ${isCurrentVersion ? 'var(--accent)' : 'var(--text)'};">
              ${version} ${isCurrentVersion ? '(Current)' : ''}
            </div>
            <div style="font-size: 18px; color: var(--text-dim); margin-top: 4px;">
              ${data.title}
            </div>
          </div>
          <div style="font-size: 12px; color: var(--text-dim); font-family: var(--font-tech);">
            ${data.date}
          </div>
        </div>
        <div style="font-size: 13px; line-height: 2;">
          ${data.changes.map(change => `<div>${change}</div>`).join('')}
        </div>
      </div>
    `;
  });
  
  html += `
        <div style="text-align: center; padding: 20px; color: var(--text-dim); font-size: 13px;">
          <div style="margin-bottom: 8px;">💜 Thank you for playing Etherfall Online!</div>
          <div>Report bugs or suggest features in the chat</div>
        </div>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', html);
}

// ═══════════════════════════════════════
// ITEM & EQUIPMENT SYSTEM
// ═══════════════════════════════════════

function getItemData(itemName) {
  // Check item database first
  if (ITEM_DATABASE[itemName]) {
    return ITEM_DATABASE[itemName];
  }
  
  // Check ore types
  const ore = ORE_TYPES.find(o => o.name === itemName);
  if (ore) {
    return ore;
  }
  
  // Default unknown item
  return { icon: '📦', rarity: 'common', type: 'unknown', value: 1, desc: 'Unknown item' };
}

function showItemContextMenu(itemName, quantity) {
  const itemData = getItemData(itemName);
  
  const html = `
    <div class="modal active" onclick="if(event.target.classList.contains('modal'))closeModal()">
      <div class="modal-content" style="max-width: 500px;" onclick="event.stopPropagation()">
        <span class="modal-close" onclick="closeModal()">✕</span>
        
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="font-size: 80px; margin-bottom: 12px;">${itemData.icon}</div>
          <div style="font-family: var(--font-display); font-size: 24px; font-weight: 700; color: var(--${itemData.rarity}); margin-bottom: 8px;">
            ${itemName}
          </div>
          <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: var(--${itemData.rarity}); margin-bottom: 16px;">
            ${itemData.rarity} ${itemData.type || 'item'}
          </div>
          <div style="font-size: 13px; color: var(--text-dim); line-height: 1.6; margin-bottom: 16px;">
            ${itemData.desc || 'No description available.'}
          </div>
          <div style="font-size: 14px; color: var(--text-dim);">
            You have: <strong style="color: var(--text);">${quantity}</strong>
          </div>
        </div>
        
        ${itemData.atk || itemData.def || itemData.mag || itemData.hp || itemData.mana || itemData.spd || itemData.crit ? `
          <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 8px; padding: 16px; margin-bottom: 20px;">
            <div style="font-size: 13px; font-weight: 700; color: var(--accent); margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Stats</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 13px;">
              ${itemData.atk ? `<div>⚔️ Attack: <strong style="color: var(--accent);">+${itemData.atk}</strong></div>` : ''}
              ${itemData.def ? `<div>🛡️ Defense: <strong style="color: var(--accent);">+${itemData.def}</strong></div>` : ''}
              ${itemData.mag ? `<div>✨ Magic: <strong style="color: var(--accent);">+${itemData.mag}</strong></div>` : ''}
              ${itemData.hp ? `<div>❤️ HP: <strong style="color: var(--hp);">+${itemData.hp}</strong></div>` : ''}
              ${itemData.mana ? `<div>🔮 Mana: <strong style="color: var(--mana);">+${itemData.mana}</strong></div>` : ''}
              ${itemData.spd ? `<div>⚡ Speed: <strong style="color: var(--exp);">+${itemData.spd}</strong></div>` : ''}
              ${itemData.crit ? `<div>💥 Crit: <strong style="color: var(--gold);">+${itemData.crit}%</strong></div>` : ''}
            </div>
          </div>
        ` : ''}
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          ${itemData.type === 'weapon' || itemData.type === 'armor' || itemData.type === 'helm' || itemData.type === 'boots' ? `
            ${playerData.equipment[itemData.slot] === itemName ? `
              <button class="btn" onclick="unequipItem('${itemData.slot}'); closeModal(); updateInventoryUI(); updateUI();" style="background: var(--hp);">
                ⬇️ Unequip
              </button>
            ` : `
              <button class="btn" onclick="equipItem('${itemName}'); closeModal(); updateInventoryUI(); updateUI();">
                ⬆️ Equip
              </button>
            `}
          ` : ''}
          
          ${itemData.type === 'consumable' ? `
            <button class="btn" onclick="useConsumable('${itemName}'); closeModal(); updateInventoryUI(); updateUI();">
              💊 Use
            </button>
          ` : ''}
          
          ${itemData.type === 'material' ? `
            <button class="btn" onclick="sellAllOre('${itemName}', ${quantity});">
              💰 Sell All (${itemData.value * quantity}g)
            </button>
          ` : ''}
          
          <button class="btn" onclick="closeModal()" style="background: var(--bg-panel); border: 2px solid var(--border);">
            ❌ Close
          </button>
        </div>
      </div>
    </div>
  `;
  
  document.body.insertAdjacentHTML('beforeend', html);
}

function equipItem(itemName) {
  SoundEngine.play('equip');
  const itemData = getItemData(itemName);
  
  if (!itemData.slot) {
    addChatMessage('❌ This item cannot be equipped!', 'system');
    return;
  }
  
  if (!playerData.inventory[itemName] || playerData.inventory[itemName] <= 0) {
    addChatMessage('❌ You don\'t have this item!', 'system');
    return;
  }
  
  // Unequip current item in this slot if any
  if (playerData.equipment[itemData.slot]) {
    const oldItem = playerData.equipment[itemData.slot];
    addToInventory(oldItem, 1);
  }
  
  // Equip new item
  playerData.equipment[itemData.slot] = itemName;
  playerData.inventory[itemName] -= 1;
  if (playerData.inventory[itemName] <= 0) {
    delete playerData.inventory[itemName];
  }
  
  // Recalculate stats
  recalculateStats();
  
  addChatMessage(`✅ Equipped ${itemName}!`, 'system');
  saveUserData();
}

function unequipItem(slot) {
  SoundEngine.play('unequip');
  if (!playerData.equipment[slot]) {
    addChatMessage('❌ Nothing equipped in that slot!', 'system');
    return;
  }
  
  const itemName = playerData.equipment[slot];
  addToInventory(itemName, 1);
  delete playerData.equipment[slot];
  
  // Recalculate stats
  recalculateStats();
  
  addChatMessage(`⬇️ Unequipped ${itemName}!`, 'system');
  saveUserData();
}

function recalculateStats() {
  // Get base stats from race and class
  const race = RACES[playerData.race];
  const cls = CLASSES[playerData.class];
  
  // Base stats
  const baseHp = Math.floor(100 * (cls.hpMult || 1)) + (race.bonusHp || 0);
  const baseMana = Math.floor(50 * (cls.manaMult || 1)) + (race.bonusMana || 0);
  const baseAtk = Math.floor(10 * (cls.atkMult || 1)) + (race.bonusAtk || 0);
  const baseDef = Math.floor(5 * (cls.defMult || 1)) + (race.bonusDef || 0);
  const baseMag = Math.floor(8 * (cls.magMult || 1)) + (race.bonusMag || 0);
  const baseSpd = 12 + (race.bonusSpd || 0);
  const baseCrit = 15 * (cls.critMult || 1);
  
  // Level bonuses
  const levelBonus = (playerData.level - 1);
  
  // Equipment bonuses
  let equipHp = 0, equipMana = 0, equipAtk = 0, equipDef = 0, equipMag = 0, equipSpd = 0, equipCrit = 0;
  
  Object.values(playerData.equipment).forEach(itemName => {
    const itemData = getItemData(itemName);
    equipHp += itemData.hp || 0;
    equipMana += itemData.mana || 0;
    equipAtk += itemData.atk || 0;
    equipDef += itemData.def || 0;
    equipMag += itemData.mag || 0;
    equipSpd += itemData.spd || 0;
    equipCrit += itemData.crit || 0;
  });
  
  // Calculate final stats
  const oldMaxHp = playerData.maxHp;
  const oldMaxMana = playerData.maxMana;
  
  playerData.maxHp = baseHp + (levelBonus * 20) + equipHp;
  playerData.maxMana = baseMana + (levelBonus * 10) + equipMana;
  playerData.atk = baseAtk + (levelBonus * 3) + equipAtk;
  playerData.def = baseDef + (levelBonus * 2) + equipDef;
  playerData.mag = baseMag + (levelBonus * 2) + equipMag;
  playerData.spd = baseSpd + equipSpd;
  playerData.crit = baseCrit + equipCrit;
  
  // Adjust current HP/Mana proportionally if max changed
  if (oldMaxHp > 0) {
    const hpRatio = playerData.hp / oldMaxHp;
    playerData.hp = Math.floor(playerData.maxHp * hpRatio);
  } else {
    playerData.hp = playerData.maxHp;
  }
  
  if (oldMaxMana > 0) {
    const manaRatio = playerData.mana / oldMaxMana;
    playerData.mana = Math.floor(playerData.maxMana * manaRatio);
  } else {
    playerData.mana = playerData.maxMana;
  }
}

function useConsumable(itemName) {
  if (!playerData.inventory[itemName] || playerData.inventory[itemName] <= 0) {
    addChatMessage('❌ You don\'t have this item!', 'system');
    return;
  }
  
  const itemData = getItemData(itemName);
  
  if (itemData.type !== 'consumable') {
    addChatMessage('❌ This item cannot be used!', 'system');
    return;
  }
  
  // Use the item
  playerData.inventory[itemName] -= 1;
  if (playerData.inventory[itemName] <= 0) {
    delete playerData.inventory[itemName];
  }
  
  // Apply effects
  if (itemData.restoreHp) {
    const hpBefore = playerData.hp;
    playerData.hp = Math.min(playerData.maxHp, playerData.hp + itemData.restoreHp);
    const healed = playerData.hp - hpBefore;
    addChatMessage(`❤️ Restored ${healed} HP!`, 'system');
  }
  
  if (itemData.restoreMana) {
    const manaBefore = playerData.mana;
    playerData.mana = Math.min(playerData.maxMana, playerData.mana + itemData.restoreMana);
    const restored = playerData.mana - manaBefore;
    addChatMessage(`🧪 Restored ${restored} Mana!`, 'system');
  }
  
  if (itemData.statBoost) {
    addChatMessage(`💪 All stats increased by 20% for 5 minutes! (Not yet implemented)`, 'system');
  }
  
  saveUserData();
}

function sellAllOre(itemName, quantity) {
  const itemData = getItemData(itemName);
  const totalValue = itemData.value * quantity;
  
  if (!playerData.inventory[itemName] || playerData.inventory[itemName] < quantity) {
    showNotification('You don\'t have enough of this item!', 'error');
    return;
  }
  
  showConfirmDialog(
    `Sell ${quantity}x ${itemName} for ${totalValue} gold?`,
    () => {
      playerData.inventory[itemName] -= quantity;
      if (playerData.inventory[itemName] <= 0) {
        delete playerData.inventory[itemName];
      }
      
      playerData.gold += totalValue;
      addChatMessage(`💰 Sold ${quantity}x ${itemName} for ${totalValue} gold!`, 'system');
      saveUserData();
      updateUI();
      updateInventoryUI();
      closeModal();
    }
  );
}

function updateEquippedDisplay() {
  const slots = ['weapon', 'armor', 'helm', 'boots'];
  
  slots.forEach(slot => {
    const slotElement = document.getElementById(slot + 'Slot');
    const nameElement = document.getElementById('equipped' + slot.charAt(0).toUpperCase() + slot.slice(1));
    
    if (slotElement && nameElement) {
      if (playerData.equipment[slot]) {
        const itemData = getItemData(playerData.equipment[slot]);
        
        // Update icon
        const iconElement = slotElement.querySelector('.item-icon');
        if (iconElement) {
          iconElement.textContent = itemData.icon;
        }
        
        // Update name with shortened text
        const itemName = playerData.equipment[slot];
        const shortName = itemName.length > 12 ? itemName.substring(0, 11) + '...' : itemName;
        nameElement.textContent = shortName;
        nameElement.title = itemName; // Show full name on hover
        nameElement.style.color = `var(--${itemData.rarity})`;
        
        // Make clickable to show context menu
        slotElement.style.borderColor = `var(--${itemData.rarity})`;
        slotElement.onclick = () => showItemContextMenu(playerData.equipment[slot], 1);
      } else {
        // Empty slot
        const iconElement = slotElement.querySelector('.item-icon');
        if (iconElement) {
          const defaultIcons = { weapon: '⚔️', armor: '🛡️', helm: '👑', boots: '🥾' };
          iconElement.textContent = defaultIcons[slot];
        }
        
        nameElement.textContent = 'None';
        nameElement.title = '';
        nameElement.style.color = 'var(--text-dim)';
        slotElement.style.borderColor = 'var(--border)';
        slotElement.onclick = null;
      }
    }
  });
}

// ═══════════════════════════════════════
// CRAFTING & FORGE SYSTEM
// ═══════════════════════════════════════

function initCraftingSystem() {
  // Ensure crafting skills exist
  if (!playerData.craftingSkills) {
    playerData.craftingSkills = {
      blacksmithing: { level: 1, exp: 0, expToNext: 100 },
      tailoring: { level: 1, exp: 0, expToNext: 100 },
      alchemy: { level: 1, exp: 0, expToNext: 100 },
      jewelcrafting: { level: 1, exp: 0, expToNext: 100 }
    };
  }
  
  // Ensure unlocked recipes exist
  if (!playerData.unlockedRecipes) {
    playerData.unlockedRecipes = [];
  }
  
  // Auto-unlock starter recipes
  unlockStarterRecipes();
  
  saveUserData();
}

function unlockStarterRecipes() {
  const starterRecipes = [
    'Iron Sword', 'Leather Armor', 'Iron Helm', 'Leather Boots',
    'Health Potion', 'Mana Potion'
  ];
  
  starterRecipes.forEach(recipe => {
    if (!playerData.unlockedRecipes.includes(recipe)) {
      playerData.unlockedRecipes.push(recipe);
    }
  });
}

function isRecipeUnlocked(recipeName) {
  return playerData.unlockedRecipes.includes(recipeName);
}

function unlockRecipe(recipeName) {
  if (!playerData.unlockedRecipes.includes(recipeName)) {
    playerData.unlockedRecipes.push(recipeName);
    addChatMessage(`📜 Unlocked recipe: ${recipeName}!`, 'system');
    saveUserData();
  }
}

function checkRecipeDiscovery(recipeName) {
  const recipe = RECIPE_DATABASE[recipeName];
  if (!recipe) return;
  
  // Discovery system: crafting certain items unlocks others
  const discoveries = {
    'Iron Sword': ['Steel Sword'],
    'Steel Sword': ['Battle Axe'],
    'Battle Axe': ['Elven Bow'],
    'Elven Bow': ['Legendary Blade'],
    'Leather Armor': ['Steel Armor'],
    'Steel Armor': ['Dragon Scale Armor'],
    'Health Potion': ['Greater Health Potion'],
    'Mana Potion': ['Greater Mana Potion'],
    'Greater Health Potion': ['Elixir of Life'],
    'Iron Helm': ['Steel Helm'],
    'Leather Boots': ['Steel Boots', 'Boots of Swiftness']
  };
  
  if (discoveries[recipeName]) {
    discoveries[recipeName].forEach(newRecipe => {
      const recipeData = RECIPE_DATABASE[newRecipe];
      if (recipeData && playerData.craftingSkills[recipeData.skill].level >= recipeData.skillLevel) {
        unlockRecipe(newRecipe);
      }
    });
  }
}

function displayCraftingUI() {
  const container = document.getElementById('craftRecipes');
  if (!container) return;
  
  container.innerHTML = '';
  
  // Create skill tabs
  const skillsHTML = `
    <div style="display: flex; gap: 12px; margin-bottom: 24px; flex-wrap: wrap;">
      <button class="town-tab active" onclick="filterCraftingRecipes('all')" data-filter="all">All Recipes</button>
      <button class="town-tab" onclick="filterCraftingRecipes('blacksmithing')" data-filter="blacksmithing">
        ⚒️ Blacksmithing (Lv ${playerData.craftingSkills.blacksmithing.level})
      </button>
      <button class="town-tab" onclick="filterCraftingRecipes('tailoring')" data-filter="tailoring">
        🧵 Tailoring (Lv ${playerData.craftingSkills.tailoring.level})
      </button>
      <button class="town-tab" onclick="filterCraftingRecipes('alchemy')" data-filter="alchemy">
        ⚗️ Alchemy (Lv ${playerData.craftingSkills.alchemy.level})
      </button>
      <button class="town-tab" onclick="filterCraftingRecipes('jewelcrafting')" data-filter="jewelcrafting">
        💎 Jewelcrafting (Lv ${playerData.craftingSkills.jewelcrafting.level})
      </button>
    </div>
    <div id="recipeListContainer"></div>
  `;
  
  container.innerHTML = skillsHTML;
  filterCraftingRecipes('all');
}

function filterCraftingRecipes(skillFilter) {
  // Update tab active state
  document.querySelectorAll('[data-filter]').forEach(tab => {
    if (tab.dataset.filter === skillFilter) {
      tab.classList.add('active');
    } else {
      tab.classList.remove('active');
    }
  });
  
  const container = document.getElementById('recipeListContainer');
  if (!container) return;
  
  const recipes = Object.entries(RECIPE_DATABASE).filter(([name, recipe]) => {
    if (skillFilter === 'all') return true;
    return recipe.skill === skillFilter;
  });
  
  if (recipes.length === 0) {
    container.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--text-dim);">No recipes in this category</div>';
    return;
  }
  
  let html = '<div class="market-listings">';
  
  recipes.forEach(([recipeName, recipe]) => {
    const itemData = getItemData(recipe.result);
    const isUnlocked = isRecipeUnlocked(recipeName);
    const hasSkillLevel = playerData.craftingSkills[recipe.skill].level >= recipe.skillLevel;
    const canCraft = isUnlocked && hasSkillLevel && checkHasMaterials(recipe.materials);
    
    // Check materials
    const materialsHTML = Object.entries(recipe.materials).map(([mat, qty]) => {
      const has = playerData.inventory[mat] || 0;
      const hasEnough = has >= qty;
      return `<div style="color: ${hasEnough ? 'var(--exp)' : 'var(--hp)'};">
        ${getItemData(mat).icon} ${mat}: ${has}/${qty}
      </div>`;
    }).join('');
    
    const qualityChance = recipe.quality ? calculateQualityChance(recipe.skill) : null;
    
    html += `
      <div class="market-item" style="opacity: ${isUnlocked ? 1 : 0.6}; ${!isUnlocked ? 'border: 2px solid var(--border);' : ''}">
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 12px;">
          <div>
            <div style="font-family: var(--font-display); font-size: 18px; font-weight: 700; color: var(--${itemData.rarity}); margin-bottom: 4px;">
              ${isUnlocked ? itemData.icon : '🔒'} ${recipeName}
            </div>
            <div style="font-size: 11px; color: var(--text-dim); text-transform: uppercase;">
              ${recipe.skill} • Level ${recipe.skillLevel} Required
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 11px; color: var(--gold); margin-bottom: 4px;">+${recipe.expGain} XP</div>
            ${recipe.quantity > 1 ? `<div style="font-size: 11px; color: var(--exp);">Makes ${recipe.quantity}x</div>` : ''}
          </div>
        </div>
        
        ${isUnlocked ? `
          <div style="font-size: 12px; color: var(--text-dim); margin-bottom: 12px; line-height: 1.5;">
            ${recipe.desc}
          </div>
          
          <div style="background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 6px; padding: 12px; margin-bottom: 12px; font-size: 12px;">
            <div style="font-weight: 700; margin-bottom: 8px; color: var(--accent);">Materials Required:</div>
            ${materialsHTML}
          </div>
          
          ${recipe.quality ? `
            <div style="font-size: 11px; color: var(--text-dim); margin-bottom: 12px;">
              Quality Chance: 
              <span style="color: var(--common);">Normal ${qualityChance.normal}%</span> • 
              <span style="color: var(--uncommon);">Fine ${qualityChance.fine}%</span> • 
              <span style="color: var(--rare);">Exceptional ${qualityChance.exceptional}%</span> • 
              <span style="color: var(--legendary);">Masterwork ${qualityChance.masterwork}%</span>
            </div>
          ` : ''}
          
          <button class="btn" onclick="craftItem('${recipeName}')" 
                  style="width: 100%; ${!canCraft ? 'opacity: 0.5; cursor: not-allowed;' : ''}"
                  ${!canCraft ? 'disabled' : ''}>
            ${canCraft ? '⚒️ Craft' : (!hasSkillLevel ? '🔒 Skill Too Low' : '❌ Missing Materials')}
          </button>
        ` : `
          <div style="text-align: center; padding: 20px; color: var(--text-dim); font-size: 13px;">
            🔒 Recipe Locked<br>
            <span style="font-size: 11px;">Discover by crafting related items or reaching skill level ${recipe.skillLevel}</span>
          </div>
        `}
      </div>
    `;
  });
  
  html += '</div>';
  container.innerHTML = html;
}

function checkHasMaterials(materials) {
  for (const [mat, qty] of Object.entries(materials)) {
    if (!playerData.inventory[mat] || playerData.inventory[mat] < qty) {
      return false;
    }
  }
  return true;
}

function calculateQualityChance(skill) {
  const skillLevel = playerData.craftingSkills[skill].level;
  
  // Base chances
  let normal = 60;
  let fine = 30;
  let exceptional = 9;
  let masterwork = 1;
  
  // Improve with skill level
  const bonus = Math.floor(skillLevel / 5);
  
  normal = Math.max(20, normal - (bonus * 5));
  fine = fine + (bonus * 3);
  exceptional = exceptional + (bonus * 1.5);
  masterwork = masterwork + (bonus * 0.5);
  
  // Donor bonus
  if (playerData.isDonor) {
    masterwork += 2;
    exceptional += 3;
    fine += 5;
    normal -= 10;
  }
  
  return {
    normal: Math.floor(normal),
    fine: Math.floor(fine),
    exceptional: Math.floor(exceptional),
    masterwork: Math.floor(masterwork)
  };
}

function determineQuality(skill) {
  const chances = calculateQualityChance(skill);
  const roll = Math.random() * 100;
  
  let cumulative = 0;
  
  cumulative += chances.masterwork;
  if (roll <= cumulative) return 'Masterwork';
  
  cumulative += chances.exceptional;
  if (roll <= cumulative) return 'Exceptional';
  
  cumulative += chances.fine;
  if (roll <= cumulative) return 'Fine';
  
  return 'Normal';
}

function applyQualityBonus(itemName, quality) {
  if (quality === 'Normal') return itemName;
  
  const qualityPrefix = {
    'Fine': '[Fine] ',
    'Exceptional': '[Exceptional] ',
    'Masterwork': '[Masterwork] '
  };
  
  return qualityPrefix[quality] + itemName;
}

function getQualityMultiplier(quality) {
  const multipliers = {
    'Normal': 1.0,
    'Fine': 1.1,
    'Exceptional': 1.25,
    'Masterwork': 1.5
  };
  return multipliers[quality] || 1.0;
}

function craftItem(recipeName) {
  const recipe = RECIPE_DATABASE[recipeName];
  
  if (!recipe) {
    showNotification('Recipe not found!', 'error');
    return;
  }
  
  if (!isRecipeUnlocked(recipeName)) {
    showNotification('Recipe is locked!', 'error');
    return;
  }
  
  const skill = recipe.skill;
  if (playerData.craftingSkills[skill].level < recipe.skillLevel) {
    showNotification(`Your ${skill} level is too low! Need level ${recipe.skillLevel}.`, 'error');
    return;
  }
  
  if (!checkHasMaterials(recipe.materials)) {
    showNotification('You don\'t have the required materials!', 'error');
    return;
  }
  
  // Consume materials
  for (const [mat, qty] of Object.entries(recipe.materials)) {
    playerData.inventory[mat] -= qty;
    if (playerData.inventory[mat] <= 0) {
      delete playerData.inventory[mat];
    }
  }
  
  // Determine quality
  let quality = 'Normal';
  let finalItemName = recipe.result;
  
  if (recipe.quality) {
    quality = determineQuality(skill);
    if (quality !== 'Normal') {
      // Store quality items with prefix
      finalItemName = applyQualityBonus(recipe.result, quality);
      
      // Add quality item to database dynamically
      if (!ITEM_DATABASE[finalItemName]) {
        const baseItem = ITEM_DATABASE[recipe.result];
        const multiplier = getQualityMultiplier(quality);
        
        ITEM_DATABASE[finalItemName] = {
          ...baseItem,
          atk: baseItem.atk ? Math.floor(baseItem.atk * multiplier) : undefined,
          def: baseItem.def ? Math.floor(baseItem.def * multiplier) : undefined,
          mag: baseItem.mag ? Math.floor(baseItem.mag * multiplier) : undefined,
          hp: baseItem.hp ? Math.floor(baseItem.hp * multiplier) : undefined,
          mana: baseItem.mana ? Math.floor(baseItem.mana * multiplier) : undefined,
          spd: baseItem.spd ? Math.floor(baseItem.spd * multiplier) : undefined,
          crit: baseItem.crit ? Math.floor(baseItem.crit * multiplier) : undefined,
          value: Math.floor(baseItem.value * multiplier),
          desc: `${quality} quality ${baseItem.desc}`
        };
      }
    }
  }
  
  // Add crafted items
  addToInventory(finalItemName, recipe.quantity);
  
  // Gain crafting XP
  gainCraftingExp(skill, recipe.expGain);
  
  // Check for recipe discoveries
  checkRecipeDiscovery(recipeName);
  
  // Show success message
  const qualityColor = {
    'Normal': 'var(--common)',
    'Fine': 'var(--uncommon)',
    'Exceptional': 'var(--rare)',
    'Masterwork': 'var(--legendary)'
  };
  
  addChatMessage(
    `⚒️ Crafted ${recipe.quantity}x <span style="color: ${qualityColor[quality]};">${finalItemName}</span>! (+${recipe.expGain} ${skill} XP)`,
    'system'
  );
  SoundEngine.play(quality === 'Masterwork' ? 'craftMasterwork' : 'craftSuccess');
  
  saveUserData();
  updateInventoryUI();
  displayCraftingUI();
}

function gainCraftingExp(skill, amount) {
  if (!playerData.craftingSkills[skill]) return;
  
  const skillData = playerData.craftingSkills[skill];
  skillData.exp += amount;
  
  // Check for level up
  while (skillData.exp >= skillData.expToNext) {
    skillData.level++;
    skillData.exp -= skillData.expToNext;
    skillData.expToNext = Math.floor(skillData.expToNext * 1.5);
    
    addChatMessage(`🎉 ${skill.charAt(0).toUpperCase() + skill.slice(1)} leveled up to ${skillData.level}!`, 'system');
    SoundEngine.play('craftLevelUp');
    
    // Unlock recipes that require this level
    checkLevelUnlocks(skill, skillData.level);
  }
}

function checkLevelUnlocks(skill, level) {
  Object.entries(RECIPE_DATABASE).forEach(([recipeName, recipe]) => {
    if (recipe.skill === skill && recipe.skillLevel === level) {
      unlockRecipe(recipeName);
    }
  });
}

// ═══════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════

window.onload = function() {
  initDB();
};
