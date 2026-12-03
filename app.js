/**
 * 恆春板島｜HENGCHUN SKATE ISLAND — 互動主程式
 * 包含：
 * 1. 四階段流程控制（首頁 → 路線選擇 → 全螢幕模擬播放器 → 深度介紹）
 * 2. 互動式滑板視角模擬引擎（Canvas 動態景深 + 落山風粒子 + 重心左右傾壓控制 + 實拍影片無縫支援）
 * 3. Web Audio 聲景合成引擎（模擬滑行風聲/板輪聲 + FM 104.8 電台三軌特色環境音 + 實錄 MP3 支援）
 * 4. 類 VR 平衡底座互動示意與捲動動態效果
 */

(function () {
  "use strict";

  const CONFIG = window.SKATE_ISLAND_CONFIG;
  if (!CONFIG) return;

  /* ========================================================================
     Utility Helpers
     ======================================================================== */
  function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  /* ========================================================================
     Web Audio Soundscape Synthesizer (Fallback when MP3/Video audio not set)
     ======================================================================== */
  class HengchunAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.activeNodes = [];
      this.intervals = [];
      this.isMuted = false;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.isMuted ? 0 : 0.7;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(muted) {
      this.isMuted = muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.08);
      }
    }

    stopAll() {
      this.intervals.forEach((id) => clearInterval(id));
      this.intervals = [];
      this.activeNodes.forEach((node) => {
        try {
          if (typeof node.stop === "function") node.stop();
          if (typeof node.disconnect === "function") node.disconnect();
        } catch (_) {}
      });
      this.activeNodes = [];
    }

    createNoiseBuffer(seconds = 3) {
      const ctx = this.ctx;
      const sampleRate = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, sampleRate * seconds, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        // Pinkish/warm noise for natural coastal wind & asphalt rumble
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.4;
      }
      return buffer;
    }

    playChime(freq = 587.33, duration = 0.45, gainAmt = 0.08) {
      const ctx = this.ensureContext();
      if (!ctx || this.isMuted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + duration);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainAmt, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }

    // Authentic FM electromagnetic tuning static + heterodyne squeal ("吱吱沙沙對頻聲")
    playRadioTuningStatic(durationSec = 1.5) {
      const ctx = this.ensureContext();
      if (!ctx || this.isMuted) return;

      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate;
      const totalSamples = Math.floor(sampleRate * durationSec);

      // 1. Crackling white-noise static buffer with electromagnetic pops
      const staticBuf = ctx.createBuffer(1, totalSamples, sampleRate);
      const data = staticBuf.getChannelData(0);
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const crackle = Math.random() > 0.986 ? (Math.random() * 2 - 1) * 2.2 : 0;
        const buzz = Math.sin(t * 2 * Math.PI * 120) * 0.16; // subtle 120Hz EM hum
        data[i] = clamp((Math.random() * 2 - 1) * 0.55 + crackle + buzz, -1, 1);
      }

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = staticBuf;

      // Bandpass sweep simulating turning the FM tuning dial across static
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(3400, now + durationSec * 0.35);
      bp.frequency.exponentialRampToValueAtTime(1400, now + durationSec * 0.72);
      bp.frequency.exponentialRampToValueAtTime(2600, now + durationSec);

      const staticGain = ctx.createGain();
      staticGain.gain.setValueAtTime(0.001, now);
      staticGain.gain.linearRampToValueAtTime(0.24, now + 0.04);
      staticGain.gain.setValueAtTime(0.22, now + durationSec * 0.72);
      staticGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      noiseSrc.connect(bp);
      bp.connect(staticGain);
      staticGain.connect(this.masterGain);
      noiseSrc.start(now);
      noiseSrc.stop(now + durationSec + 0.02);

      // 2. Classic FM heterodyne electromagnetic whistle ("吱—嗚—滋")
      const carrier = ctx.createOscillator();
      carrier.type = "sawtooth";
      carrier.frequency.setValueAtTime(2450, now + 0.06);
      carrier.frequency.exponentialRampToValueAtTime(680, now + durationSec * 0.42);
      carrier.frequency.exponentialRampToValueAtTime(1920, now + durationSec * 0.68);
      carrier.frequency.exponentialRampToValueAtTime(980, now + durationSec * 0.88);

      const carrierFilter = ctx.createBiquadFilter();
      carrierFilter.type = "bandpass";
      carrierFilter.frequency.value = 1800;
      carrierFilter.Q.value = 3.2;

      const carrierGain = ctx.createGain();
      carrierGain.gain.setValueAtTime(0.0001, now);
      carrierGain.gain.linearRampToValueAtTime(0.055, now + 0.1);
      carrierGain.gain.linearRampToValueAtTime(0.022, now + durationSec * 0.48);
      carrierGain.gain.linearRampToValueAtTime(0.05, now + durationSec * 0.66);
      carrierGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 0.92);

      carrier.connect(carrierFilter);
      carrierFilter.connect(carrierGain);
      carrierGain.connect(this.masterGain);
      carrier.start(now + 0.04);
      carrier.stop(now + durationSec);

      this.activeNodes.push(noiseSrc, bp, staticGain, carrier, carrierFilter, carrierGain);
    }

    // Mode 1: Interactive Skate Simulation Ambience (wind + wheel roll + warm coastal chord)
    startSkateAmbience(routeId) {
      this.stopAll();
      const ctx = this.ensureContext();
      if (!ctx) return;

      const noiseBuf = this.createNoiseBuffer(4);

      // Katabatic wind layer (落山風)
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.value = routeId === "B" ? 560 : 380;
      windFilter.Q.value = 1.6;

      const windLfo = ctx.createOscillator();
      const windLfoGain = ctx.createGain();
      windLfo.frequency.value = routeId === "B" ? 0.32 : 0.18;
      windLfoGain.gain.value = routeId === "B" ? 210 : 120;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);

      const windGain = ctx.createGain();
      windGain.gain.value = routeId === "B" ? 0.16 : 0.11;

      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.masterGain);

      // Skate polyurethane wheel rumble layer
      const wheelSrc = ctx.createBufferSource();
      wheelSrc.buffer = noiseBuf;
      wheelSrc.loop = true;

      const wheelFilter = ctx.createBiquadFilter();
      wheelFilter.type = "lowpass";
      wheelFilter.frequency.value = 175;

      const wheelGain = ctx.createGain();
      wheelGain.gain.value = 0.22;

      wheelSrc.connect(wheelFilter);
      wheelFilter.connect(wheelGain);
      wheelGain.connect(this.masterGain);

      // Subtle warm lo-fi FM radio pad
      const chordFreqs = routeId === "B" ? [196.0, 246.94, 293.66, 369.99] : [174.61, 220.0, 261.63, 329.63];
      const padGain = ctx.createGain();
      padGain.gain.value = 0.032;
      padGain.connect(this.masterGain);

      const padFilter = ctx.createBiquadFilter();
      padFilter.type = "lowpass";
      padFilter.frequency.value = 620;
      padFilter.connect(padGain);

      chordFreqs.forEach((f) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = f;
        osc.connect(padFilter);
        osc.start();
        this.activeNodes.push(osc);
      });

      windSrc.start();
      windLfo.start();
      wheelSrc.start();
      this.activeNodes.push(windSrc, windLfo, wheelSrc, windFilter, wheelFilter, windGain, wheelGain, padGain, padFilter);

      // Opening radio jingle chime
      this.playChime(523.25, 0.35, 0.07);
      setTimeout(() => this.playChime(659.25, 0.45, 0.06), 140);
    }

    // Mode 2: FM 104.8 Radio Deck Presets
    startRadioPreset(preset) {
      this.stopAll();
      const ctx = this.ensureContext();
      if (!ctx) return;

      const noiseBuf = this.createNoiseBuffer(4);

      if (preset === "wind_broadcast") {
        // FM static fade-in + South Gate katabatic breeze + subtle broadcast melody notes
        const wind = ctx.createBufferSource();
        wind.buffer = noiseBuf;
        wind.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 460;
        filter.Q.value = 2.0;
        const g = ctx.createGain();
        g.gain.value = 0.14;
        wind.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        wind.start();
        this.activeNodes.push(wind, filter, g);

        const notes = [392.0, 440.0, 493.88, 587.33, 493.88, 440.0];
        let step = 0;
        this.playChime(587.33, 0.4, 0.07);
        const timer = setInterval(() => {
          this.playChime(notes[step % notes.length], 0.55, 0.035);
          step++;
        }, 1600);
        this.intervals.push(timer);
      } else if (preset === "cafe_interview") {
        // Warm acoustic lo-fi café groove (rhodes-like warm chord progression)
        const chords = [
          [220.0, 261.63, 329.63, 392.0],
          [174.61, 220.0, 261.63, 329.63],
          [196.0, 246.94, 293.66, 349.23],
          [261.63, 329.63, 392.0, 493.88]
        ];
        let idx = 0;
        const playChord = () => {
          const c = chords[idx % chords.length];
          idx++;
          c.forEach((freq) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq;
            const now = ctx.currentTime;
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.032, now + 0.15);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
            osc.connect(g);
            g.connect(this.masterGain);
            osc.start(now);
            osc.stop(now + 2.35);
          });
        };
        playChord();
        const timer = setInterval(playChord, 2400);
        this.intervals.push(timer);
      } else {
        // bistro_ambience: gentle griddle sizzle + skate roll + periodic ice clinks
        const sizzle = ctx.createBufferSource();
        sizzle.buffer = noiseBuf;
        sizzle.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 1800;
        const sg = ctx.createGain();
        sg.gain.value = 0.055;
        sizzle.connect(hp);
        hp.connect(sg);
        sg.connect(this.masterGain);
        sizzle.start();

        const roll = ctx.createBufferSource();
        roll.buffer = noiseBuf;
        roll.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 150;
        const rg = ctx.createGain();
        rg.gain.value = 0.16;
        roll.connect(lp);
        lp.connect(rg);
        rg.connect(this.masterGain);
        roll.start();

        this.activeNodes.push(sizzle, hp, sg, roll, lp, rg);

        // Ice cubes clinking in glass
        const timer = setInterval(() => {
          const clinkFreq = 2100 + Math.random() * 1400;
          this.playChime(clinkFreq, 0.12, 0.035);
          if (Math.random() > 0.45) {
            setTimeout(() => this.playChime(clinkFreq * 1.18, 0.09, 0.025), 110);
          }
        }, 1900);
        this.intervals.push(timer);
      }
    }
  }

  const audioEngine = new HengchunAudioEngine();

  /* ========================================================================
     DOM References
     ======================================================================== */
  const stickyNav = document.getElementById("sticky-nav");
  const stageHero = document.getElementById("stage-hero");
  const stageRoutes = document.getElementById("stage-routes");
  const stagePlayer = document.getElementById("stage-player");
  const stagePost = document.getElementById("stage-post");

  // Simulation Player DOM (Pure Full-Screen — No HUD, with 9:16 Speed-Blur Wings)
  const playerViewport = document.getElementById("player-viewport");
  const simVideo = document.getElementById("sim-video");
  const simCanvas = document.getElementById("sim-canvas");
  const simSpeedCanvas = document.getElementById("sim-speed-canvas");
  const playerEndOverlay = document.getElementById("player-end-overlay");
  const endRouteSummary = document.getElementById("end-route-summary");
  const btnEndOtherRoute = document.getElementById("btn-end-other-route");

  // Stage 4 Radio Deck DOM
  const radioDeck = document.getElementById("radio-deck");
  const radioMainToggle = document.getElementById("radio-main-toggle");
  const radioNowTag = document.getElementById("radio-now-tag");
  const radioNowTime = document.getElementById("radio-now-time");
  const radioNowTitle = document.getElementById("radio-now-title");
  const radioNowNote = document.getElementById("radio-now-note");
  const radioProgressBar = document.getElementById("radio-progress-bar");
  const radioProgressFill = document.getElementById("radio-progress-fill");
  const radioTracklist = document.getElementById("radio-tracklist");
  const radioDialNeedle = document.getElementById("radio-dial-needle");
  const radioFreqReadout = document.getElementById("radio-freq-readout");
  const radioTuneKnob = document.getElementById("radio-tune-knob");

  /* ========================================================================
     Hydrate Credits & Links from config.js
     ======================================================================== */
  function hydrateFromConfig() {
    const creditsList = document.getElementById("credits-list");
    if (creditsList && Array.isArray(CONFIG.credits)) {
      creditsList.innerHTML = CONFIG.credits.map((item) => {
        const isPlaceholder = item.name.includes("[");
        return `
          <div class="credit-row">
            <dt>${item.role}</dt>
            <dd class="${isPlaceholder ? "credit-placeholder" : ""}">${item.name}</dd>
          </div>
        `;
      }).join("");
    }

    const mapsLink = document.getElementById("link-google-maps");
    if (mapsLink && CONFIG.links.googleMaps) {
      mapsLink.href = CONFIG.links.googleMaps;
    }

    const igLink = document.getElementById("link-instagram");
    if (igLink && CONFIG.links.instagram) {
      igLink.href = CONFIG.links.instagram;
    }
  }

  /* ========================================================================
     Stage 3: Interactive Skate-Cam Simulation Player
     ======================================================================== */
  const simState = {
    isOpen: false,
    routeId: "A",
    usingRealVideo: false,
    isPortraitVideo: false,
    isPlaying: false,
    isEnded: false,
    elapsed: 0,
    duration: 24,
    lastFrameTs: 0,
    rafId: null,
    targetLean: 0, // -1 (left) to +1 (right)
    currentLean: 0,
    lastStopIndex: -1,
    images: {},
    windParticles: [],
    speedStreaks: []
  };

  // Preload scenic images for smooth Canvas rendering
  function preloadSimImages() {
    const urls = new Set();
    Object.values(CONFIG.routes).forEach((r) => {
      urls.add(r.heroImage);
      if (r.mascot) urls.add(r.mascot);
      r.scenes.forEach((s) => urls.add(s.image));
    });
    urls.forEach((url) => {
      if (!url || simState.images[url]) return;
      const img = new Image();
      img.src = url;
      simState.images[url] = img;
    });
  }

  function initWindParticles() {
    simState.windParticles = [];
    for (let i = 0; i < 36; i++) {
      simState.windParticles.push({
        x: Math.random(),
        y: Math.random(),
        len: 40 + Math.random() * 110,
        speed: 0.35 + Math.random() * 0.9,
        alpha: 0.12 + Math.random() * 0.3
      });
    }

    // Radial perspective speed streaks for 9:16 portrait video side wings
    simState.speedStreaks = [];
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const angleSpread = (Math.random() - 0.5) * 1.05; // radians from horizontal
      simState.speedStreaks.push({
        side,
        angle: angleSpread,
        progress: Math.random(),
        speed: 0.75 + Math.random() * 1.45,
        length: 0.08 + Math.random() * 0.18,
        thickness: 1 + Math.random() * 2.4,
        alpha: 0.14 + Math.random() * 0.38,
        warm: Math.random() > 0.42
      });
    }
  }

  function resizeSimCanvas() {
    if (simCanvas) {
      if (simState.usingRealVideo && simState.isPortraitVideo) {
        // Low-res ambient buffer (GPU blurred by CSS) for silky 60fps
        simCanvas.width = 240;
        simCanvas.height = 135;
      } else {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        simCanvas.width = Math.floor(window.innerWidth * dpr);
        simCanvas.height = Math.floor(window.innerHeight * dpr);
      }
    }
    if (simSpeedCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      simSpeedCanvas.width = Math.floor(window.innerWidth * dpr);
      simSpeedCanvas.height = Math.floor(window.innerHeight * dpr);
    }
  }

  // Render live video ambient glow + crisp kinetic radial speed streaks on side wings
  function renderPortraitVideoSpeedWings(dt) {
    // 1. Sample playing video frame into blurred ambient background canvas
    if (simCanvas && simVideo.readyState >= 2) {
      const bgCtx = simCanvas.getContext("2d");
      if (bgCtx) {
        const bw = simCanvas.width;
        const bh = simCanvas.height;
        bgCtx.save();
        // Subtle zoom-breathe & lean shift on the blurred light wings
        const pulse = 1.06 + Math.sin(simState.elapsed * 3.4) * 0.03;
        const shiftX = -simState.currentLean * bw * 0.05;
        bgCtx.translate(bw / 2 + shiftX, bh / 2);
        bgCtx.scale(pulse, pulse);
        try {
          bgCtx.drawImage(simVideo, -bw / 2, -bh / 2, bw, bh);
        } catch (_) {
          const fallbackImg = simState.images[CONFIG.routes[simState.routeId].heroImage];
          if (fallbackImg && fallbackImg.complete) {
            bgCtx.drawImage(fallbackImg, -bw / 2, -bh / 2, bw, bh);
          }
        }
        bgCtx.restore();
      }
    }

    // 2. Paint crisp radial speed streaks & coastal wind streaks on left/right side wings
    if (!simSpeedCanvas) return;
    const ctx = simSpeedCanvas.getContext("2d");
    if (!ctx) return;

    const w = simSpeedCanvas.width;
    const h = simSpeedCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Only draw side speed wings when viewport is wider than the 9:16 video
    const videoRect = simVideo.getBoundingClientRect();
    const dpr = w / Math.max(1, window.innerWidth);
    const vidHalfW = (videoRect.width * dpr) / 2;
    const wingW = w / 2 - vidHalfW;
    if (wingW < 24) return;

    const route = CONFIG.routes[simState.routeId];
    const speedBoost = route.id === "B" ? 1.42 : 1.08;
    const cx = w / 2 + simState.currentLean * (wingW * 0.14);
    const cy = h * 0.52;
    const maxRadius = Math.hypot(w * 0.62, h * 0.62);

    // Soft lateral motion-vignette depth gradient framing the center 9:16 stage
    const leftGrad = ctx.createLinearGradient(0, 0, w / 2 - vidHalfW, 0);
    leftGrad.addColorStop(0, "rgba(8, 10, 13, 0.58)");
    leftGrad.addColorStop(0.75, "rgba(8, 10, 13, 0.18)");
    leftGrad.addColorStop(1, "rgba(8, 10, 13, 0)");
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, w / 2 - vidHalfW, h);

    const rightGrad = ctx.createLinearGradient(w, 0, w / 2 + vidHalfW, 0);
    rightGrad.addColorStop(0, "rgba(8, 10, 13, 0.58)");
    rightGrad.addColorStop(0.75, "rgba(8, 10, 13, 0.18)");
    rightGrad.addColorStop(1, "rgba(8, 10, 13, 0)");
    ctx.fillStyle = rightGrad;
    ctx.fillRect(w / 2 + vidHalfW, 0, wingW, h);

    // Animate radial perspective speed streaks bursting outward along both wings
    ctx.save();
    ctx.lineCap = "round";
    simState.speedStreaks.forEach((s) => {
      if (simState.isPlaying) {
        s.progress += dt * s.speed * speedBoost;
        if (s.progress > 1.15) {
          s.progress = 0.02 + Math.random() * 0.12;
          s.angle = (Math.random() - 0.5) * 1.15;
        }
      }

      const cosA = Math.cos(s.angle) * s.side;
      const sinA = Math.sin(s.angle);
      // Start just outside the center 9:16 video edge and accelerate outward
      const minR = vidHalfW / Math.max(0.45, Math.abs(cosA));
      const rStart = minR + Math.pow(s.progress, 1.85) * (maxRadius - minR);
      const rEnd = rStart + (0.06 + s.progress * s.length) * maxRadius;

      const x1 = cx + cosA * rStart;
      const y1 = cy + sinA * rStart;
      const x2 = cx + cosA * rEnd;
      const y2 = cy + sinA * rEnd;

      const fadeIn = clamp(s.progress * 3.5, 0, 1);
      const fadeOut = clamp((1.15 - s.progress) * 2.5, 0, 1);
      const alpha = s.alpha * fadeIn * fadeOut;
      if (alpha <= 0.01) return;

      const strokeGrad = ctx.createLinearGradient(x1, y1, x2, y2);
      const rgb = s.warm
        ? (route.id === "B" ? "255, 210, 95" : "255, 232, 168")
        : (route.id === "B" ? "244, 132, 82" : "150, 232, 238");
      strokeGrad.addColorStop(0, `rgba(${rgb}, 0)`);
      strokeGrad.addColorStop(0.35, `rgba(${rgb}, ${alpha})`);
      strokeGrad.addColorStop(1, `rgba(255, 255, 255, ${alpha * 1.25})`);

      ctx.strokeStyle = strokeGrad;
      ctx.lineWidth = s.thickness * (0.65 + s.progress * 1.35) * dpr;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawCoverImage(ctx, img, w, h, scale, offsetX, offsetY, alpha) {
    if (!img || !img.complete || img.naturalWidth === 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = w / h;
    let drawW, drawH;
    if (canvasRatio > imgRatio) {
      drawW = w * scale;
      drawH = drawW / imgRatio;
    } else {
      drawH = h * scale;
      drawW = drawH * imgRatio;
    }
    const x = (w - drawW) / 2 + offsetX;
    const y = (h - drawH) / 2 + offsetY;
    ctx.drawImage(img, x, y, drawW, drawH);
    ctx.restore();
  }

  function renderSimCanvas(dt, progress) {
    const ctx = simCanvas.getContext("2d");
    if (!ctx) return;

    const w = simCanvas.width;
    const h = simCanvas.height;
    const route = CONFIG.routes[simState.routeId];
    const scenes = route.scenes;

    // Smooth lean interpolation
    simState.currentLean += (simState.targetLean - simState.currentLean) * Math.min(1, dt * 6.5);
    const lean = simState.currentLean;

    // Determine active scene and crossfade weight
    let activeIdx = 0;
    for (let i = 0; i < scenes.length; i++) {
      if (progress >= scenes[i].at) activeIdx = i;
    }
    const currScene = scenes[activeIdx];
    const nextScene = scenes[activeIdx + 1];

    let blend = 0;
    if (nextScene) {
      const fadeWindow = 0.08;
      const distToNext = nextScene.at - progress;
      if (distToNext < fadeWindow) {
        blend = clamp(1 - distToNext / fadeWindow, 0, 1);
      }
    }

    // Clear frame
    ctx.fillStyle = "#0B1013";
    ctx.fillRect(0, 0, w, h);

    // Subtle skate vibration & tilt transform
    const t = simState.elapsed;
    const speedFactor = route.id === "B" ? 1.45 : 1.0;
    const microShakeY = simState.isPlaying ? Math.sin(t * 28 * speedFactor) * (h * 0.0018) : 0;
    const microShakeX = simState.isPlaying ? Math.cos(t * 19 * speedFactor) * (w * 0.001) : 0;
    const tiltRad = lean * (route.id === "B" ? 0.068 : 0.045);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(tiltRad);
    ctx.translate(-w / 2, -h / 2);

    // Local segment zoom progress for continuous forward momentum
    const segStart = currScene.at;
    const segEnd = nextScene ? nextScene.at : 1;
    const segProgress = clamp((progress - segStart) / Math.max(0.01, segEnd - segStart), 0, 1);
    const zoomScale = 1.12 + segProgress * 0.14;
    const panX = -lean * w * 0.055 + microShakeX;
    const panY = microShakeY - segProgress * h * 0.015;

    const currImg = simState.images[currScene.image];
    drawCoverImage(ctx, currImg, w, h, zoomScale, panX, panY, 1);

    if (nextScene && blend > 0) {
      const nextImg = simState.images[nextScene.image];
      drawCoverImage(ctx, nextImg, w, h, 1.12 + blend * 0.03, panX, panY, blend);
    }

    // Subtle warm sun atmospheric wash
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, w * 0.05, w * 0.5, h * 0.5, w * 0.72);
    grad.addColorStop(0, route.id === "B" ? "rgba(242, 183, 5, 0.12)" : "rgba(88, 184, 192, 0.10)");
    grad.addColorStop(1, "rgba(10, 14, 18, 0.34)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Dynamic perspective road motion lines near lower third
    ctx.save();
    ctx.strokeStyle = route.id === "B" ? "rgba(255, 210, 63, 0.24)" : "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = Math.max(1.5, w * 0.0014);
    const horizonY = h * 0.62;
    const vanishX = w * 0.5 - lean * w * 0.16;
    const numStripes = 6;
    for (let i = 0; i < numStripes; i++) {
      const z = ((t * 0.9 * speedFactor + i / numStripes) % 1);
      const y1 = horizonY + Math.pow(z, 2.2) * (h - horizonY);
      const y2 = horizonY + Math.pow(Math.min(1, z + 0.09), 2.2) * (h - horizonY);
      const spread1 = Math.pow(z, 1.8) * w * 0.55;
      const spread2 = Math.pow(Math.min(1, z + 0.09), 1.8) * w * 0.55;

      // Left & right curb flow guides
      ctx.globalAlpha = z * 0.55;
      ctx.beginPath();
      ctx.moveTo(vanishX - spread1, y1);
      ctx.lineTo(vanishX - spread2, y2);
      ctx.moveTo(vanishX + spread1, y1);
      ctx.lineTo(vanishX + spread2, y2);
      ctx.stroke();
    }
    ctx.restore();

    // Katabatic wind particles (落山風線條)
    ctx.save();
    simState.windParticles.forEach((p) => {
      if (simState.isPlaying) {
        p.x += dt * p.speed * (route.id === "B" ? 0.55 : 0.3);
        p.y += dt * 0.06;
        if (p.x > 1.2) {
          p.x = -0.2;
          p.y = Math.random() * 0.85;
        }
      }
      const px = p.x * w;
      const py = p.y * h;
      ctx.strokeStyle = `rgba(255, 248, 232, ${p.alpha})`;
      ctx.lineWidth = Math.max(1, w * 0.001);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + p.len * (route.id === "B" ? 1.35 : 0.85), py + 4);
      ctx.stroke();
    });
    ctx.restore();

    ctx.restore();

    // First-person Skateboard Nose Silhouette peeking at bottom center
    ctx.save();
    const boardW = Math.min(w * 0.24, 290 * (w / 1280));
    const boardH = boardW * 0.52;
    const boardX = w / 2 + lean * w * 0.06;
    const boardY = h + boardH * 0.16 + microShakeY * 1.4;
    ctx.translate(boardX, boardY);
    ctx.rotate(lean * 0.18);

    // Grip tape deck nose
    ctx.beginPath();
    ctx.ellipse(0, 0, boardW * 0.5, boardH, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 22, 26, 0.92)";
    ctx.fill();
    ctx.lineWidth = Math.max(2, w * 0.0025);
    ctx.strokeStyle = "#F2B705";
    ctx.stroke();

    // Decorative grip stripe
    ctx.beginPath();
    ctx.moveTo(-boardW * 0.34, -boardH * 0.32);
    ctx.lineTo(boardW * 0.34, -boardH * 0.32);
    ctx.strokeStyle = "rgba(246, 208, 59, 0.85)";
    ctx.lineWidth = Math.max(2, w * 0.002);
    ctx.stroke();

    // Route Animal Mascot riding beside the board nose (tilts with lean!)
    const mascotImg = simState.images[route.mascot];
    if (mascotImg && mascotImg.complete && mascotImg.naturalWidth > 0) {
      const mSize = Math.min(w * 0.12, 130 * (w / 1280));
      const mRatio = mascotImg.naturalWidth / mascotImg.naturalHeight;
      const mW = mSize * mRatio;
      const mH = mSize;
      ctx.drawImage(mascotImg, -mW / 2, -boardH * 0.92 - mH * 0.62, mW, mH);
    }
    ctx.restore();
  }

  function updatePlayerMilestones(progress) {
    const route = CONFIG.routes[simState.routeId];
    let sceneIdx = 0;
    for (let i = 0; i < route.scenes.length; i++) {
      if (progress >= route.scenes[i].at) sceneIdx = i;
    }

    if (sceneIdx !== simState.lastStopIndex) {
      simState.lastStopIndex = sceneIdx;
      if (sceneIdx > 0 && simState.isPlaying && !simState.usingRealVideo) {
        audioEngine.playChime(sceneIdx === 1 ? 587.33 : 698.46, 0.4, 0.055);
      }
    }
  }

  function triggerSimEnd() {
    simState.isPlaying = false;
    simState.isEnded = true;
    audioEngine.stopAll();
    audioEngine.playChime(523.25, 0.3, 0.06);
    setTimeout(() => audioEngine.playChime(659.25, 0.35, 0.06), 120);
    setTimeout(() => audioEngine.playChime(783.99, 0.6, 0.07), 260);

    const route = CONFIG.routes[simState.routeId];
    const otherId = simState.routeId === "A" ? "B" : "A";
    const otherRoute = CONFIG.routes[otherId];

    endRouteSummary.textContent = `你剛完成「${route.name}」（${route.pathLabel}），推開中山路 57 號的門，來杯冰涼飲品吧。`;
    btnEndOtherRoute.textContent = `再滑一趟：體驗另一條路線（${otherRoute.name}）`;

    playerEndOverlay.classList.add("is-open");
    playerEndOverlay.setAttribute("aria-hidden", "false");
  }

  function simLoop(ts) {
    if (!simState.isOpen) return;
    if (!simState.lastFrameTs) simState.lastFrameTs = ts;
    const dt = Math.min(0.05, (ts - simState.lastFrameTs) / 1000);
    simState.lastFrameTs = ts;

    // Smooth lean interpolation for both Canvas sim & 9:16 speed wings
    simState.currentLean += (simState.targetLean - simState.currentLean) * Math.min(1, dt * 6.5);

    if (simState.usingRealVideo) {
      if (simVideo.duration && !Number.isNaN(simVideo.duration)) {
        simState.duration = simVideo.duration;
        simState.elapsed = simVideo.currentTime;
      }
      const progress = clamp(simState.elapsed / Math.max(1, simState.duration), 0, 1);
      updatePlayerMilestones(progress);
      if (simState.isPortraitVideo) {
        renderPortraitVideoSpeedWings(dt);
      }
    } else {
      if (simState.isPlaying && !simState.isEnded) {
        simState.elapsed += dt;
        if (simState.elapsed >= simState.duration) {
          simState.elapsed = simState.duration;
          updatePlayerMilestones(1);
          renderSimCanvas(dt, 1);
          triggerSimEnd();
        }
      }
      const progress = clamp(simState.elapsed / Math.max(1, simState.duration), 0, 1);
      renderSimCanvas(dt, progress);
      if (!simState.isEnded) {
        updatePlayerMilestones(progress);
      }
    }

    simState.rafId = requestAnimationFrame(simLoop);
  }

  function toggleSimPlayPause() {
    if (!simState.isOpen) return;
    if (simState.isEnded) {
      startRouteSimulation(simState.routeId);
      return;
    }
    simState.isPlaying = !simState.isPlaying;
    if (simState.usingRealVideo) {
      if (simState.isPlaying) simVideo.play().catch(() => {});
      else simVideo.pause();
    } else {
      if (simState.isPlaying) audioEngine.startSkateAmbience(simState.routeId);
      else audioEngine.stopAll();
    }
  }

  function startRouteSimulation(routeId) {
    // Pause Stage 4 radio if playing
    stopRadioDeck();

    const route = CONFIG.routes[routeId] || CONFIG.routes.A;

    // Close route selection modal if open
    stageRoutes.classList.remove("is-open");
    stageRoutes.setAttribute("aria-hidden", "true");

    // Reset simulation state
    simState.routeId = route.id;
    simState.isOpen = true;
    simState.isPlaying = true;
    simState.isEnded = false;
    simState.elapsed = 0;
    simState.duration = route.durationSec;
    simState.lastFrameTs = 0;
    simState.lastStopIndex = -1;
    simState.targetLean = 0;
    simState.currentLean = 0;

    // Hide End Overlay
    playerEndOverlay.classList.remove("is-open");
    playerEndOverlay.setAttribute("aria-hidden", "true");

    // Open Full-Screen Player
    stagePlayer.classList.add("is-open");
    stagePlayer.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    resizeSimCanvas();

    // Check if team configured a real MP4 video
    if (route.videoSrc) {
      simState.usingRealVideo = true;
      simState.isPortraitVideo = true; // default portrait-ready until metadata confirms
      stagePlayer.classList.add("is-portrait-video");
      resizeSimCanvas();

      simVideo.src = route.videoSrc;
      simVideo.classList.add("is-active");
      simVideo.muted = false;
      simVideo.currentTime = 0;
      simVideo.play().catch(() => {
        // If browser blocks unmuted autoplay, retry muted before falling back
        simVideo.muted = true;
        simVideo.play().catch(() => {
          fallbackToCanvasSim(route);
        });
      });
    } else {
      fallbackToCanvasSim(route);
    }

    updatePlayerMilestones(0);

    if (simState.rafId) cancelAnimationFrame(simState.rafId);
    simState.rafId = requestAnimationFrame(simLoop);
  }

  function fallbackToCanvasSim(route) {
    simState.usingRealVideo = false;
    simState.isPortraitVideo = false;
    stagePlayer.classList.remove("is-portrait-video");
    resizeSimCanvas();
    simVideo.pause();
    simVideo.removeAttribute("src");
    simVideo.classList.remove("is-active");
    audioEngine.startSkateAmbience(route.id);
  }

  // Auto-detect real video orientation (9:16 portrait vs 16:9 landscape)
  simVideo.addEventListener("loadedmetadata", () => {
    if (!simState.isOpen || !simState.usingRealVideo) return;
    const isPortrait = simVideo.videoHeight > simVideo.videoWidth;
    simState.isPortraitVideo = isPortrait;
    stagePlayer.classList.toggle("is-portrait-video", isPortrait);
    resizeSimCanvas();
  });

  function closeAllOverlays() {
    stageRoutes.classList.remove("is-open");
    stageRoutes.setAttribute("aria-hidden", "true");

    stagePlayer.classList.remove("is-open");
    stagePlayer.setAttribute("aria-hidden", "true");

    playerEndOverlay.classList.remove("is-open");
    playerEndOverlay.setAttribute("aria-hidden", "true");

    document.body.classList.remove("modal-open");

    simState.isOpen = false;
    simState.isPlaying = false;
    if (simState.rafId) {
      cancelAnimationFrame(simState.rafId);
      simState.rafId = null;
    }
    simVideo.pause();
    audioEngine.stopAll();
  }

  function openRouteSelection() {
    stopRadioDeck();
    closeAllOverlays();
    stageRoutes.classList.add("is-open");
    stageRoutes.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  }

  // Video error & end listeners
  simVideo.addEventListener("error", () => {
    if (simState.isOpen && simState.usingRealVideo) {
      fallbackToCanvasSim(CONFIG.routes[simState.routeId]);
    }
  });

  simVideo.addEventListener("ended", () => {
    if (simState.isOpen && simState.usingRealVideo) {
      triggerSimEnd();
    }
  });

  // Pointer & Touch lean interaction inside Stage 3 Viewport
  function updateLeanFromClientX(clientX) {
    if (!simState.isOpen || simState.isEnded) return;
    const normalized = (clientX / window.innerWidth) * 2 - 1;
    simState.targetLean = clamp(normalized, -1, 1);
  }

  playerViewport.addEventListener("mousemove", (e) => updateLeanFromClientX(e.clientX));
  playerViewport.addEventListener("touchstart", (e) => {
    if (e.touches && e.touches[0]) updateLeanFromClientX(e.touches[0].clientX);
  }, { passive: true });
  playerViewport.addEventListener("touchmove", (e) => {
    if (e.touches && e.touches[0]) updateLeanFromClientX(e.touches[0].clientX);
  }, { passive: true });
  playerViewport.addEventListener("touchend", () => {
    simState.targetLean = 0;
  }, { passive: true });
  playerViewport.addEventListener("mouseleave", () => {
    simState.targetLean = 0;
  });

  // Keyboard controls for balance tilt, Space play/pause & Escape exit
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && (stageRoutes.classList.contains("is-open") || stagePlayer.classList.contains("is-open"))) {
      closeAllOverlays();
      return;
    }
    if (!simState.isOpen) return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      simState.targetLean = -0.9;
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      simState.targetLean = 0.9;
    } else if (e.key === " ") {
      e.preventDefault();
      toggleSimPlayPause();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(e.key)) {
      simState.targetLean = 0;
    }
  });

  window.addEventListener("resize", resizeSimCanvas);

  /* ========================================================================
     Global Action Delegation (Stages 1-4 Buttons)
     ======================================================================== */
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-action]");
    if (!trigger) return;

    const action = trigger.dataset.action;

    if (action === "open-routes") {
      openRouteSelection();
    } else if (action === "close-routes") {
      closeAllOverlays();
    } else if (action === "start-route") {
      const routeId = trigger.dataset.route || "A";
      startRouteSimulation(routeId);
    } else if (action === "switch-route") {
      const nextId = simState.routeId === "A" ? "B" : "A";
      startRouteSimulation(nextId);
    } else if (action === "skip-to-story" || action === "goto-concept") {
      closeAllOverlays();
      const target = document.getElementById("section-concept") || stagePost;
      target.scrollIntoView({ behavior: "smooth" });
    } else if (action === "goto-destination") {
      closeAllOverlays();
      const dest = document.getElementById("section-destination");
      if (dest) dest.scrollIntoView({ behavior: "smooth" });
    } else if (action === "back-to-top") {
      closeAllOverlays();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  /* ========================================================================
     Mobile / Tablet Navigation Drawer
     ======================================================================== */
  function initMobileNav() {
    const toggleBtn = document.getElementById("btn-mobile-menu");
    const drawer = document.getElementById("mobile-nav-drawer");
    if (!toggleBtn || !drawer) return;

    const closeDrawer = () => {
      toggleBtn.classList.remove("is-open");
      toggleBtn.setAttribute("aria-expanded", "false");
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
    };

    toggleBtn.addEventListener("click", () => {
      const willOpen = !drawer.classList.contains("is-open");
      toggleBtn.classList.toggle("is-open", willOpen);
      toggleBtn.setAttribute("aria-expanded", String(willOpen));
      drawer.classList.toggle("is-open", willOpen);
      drawer.setAttribute("aria-hidden", String(!willOpen));
    });

    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeDrawer);
    });

    document.addEventListener("click", (e) => {
      if (drawer.classList.contains("is-open") && !e.target.closest("#sticky-nav")) {
        closeDrawer();
      }
    });
  }

  /* ========================================================================
     Hero Crosswalk Animal Parade Click Interaction
     ======================================================================== */
  function initHeroAnimalParade() {
    const paradeButtons = document.querySelectorAll(".parade-animal");
    if (!paradeButtons.length) return;
    paradeButtons.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        const notes = [392.0, 440.0, 523.25, 587.33];
        audioEngine.playChime(notes[idx % notes.length], 0.25, 0.05);
        paradeButtons.forEach((b) => b.classList.remove("is-popped"));
        btn.classList.add("is-popped");
        setTimeout(() => btn.classList.remove("is-popped"), 1800);
      });
    });
  }

  /* ========================================================================
     Stage 4 Block 2: FM 104.8 Radio Audio Playlist Deck
     ======================================================================== */
  const radioState = {
    currentIdx: 0,
    isPlaying: false,
    isTuning: false,
    elapsed: 0,
    timerId: null,
    tuneTimeoutId: null,
    htmlAudio: new Audio()
  };

  function renderRadioTracklist() {
    if (!radioTracklist) return;
    radioTracklist.innerHTML = CONFIG.radioTracks.map((track, idx) => `
      <button type="button" class="radio-track-item ${idx === radioState.currentIdx ? "is-selected" : ""}" data-track-index="${idx}" role="listitem">
        <div class="track-item-left">
          <span class="track-play-icon">${idx === radioState.currentIdx && radioState.isPlaying ? "❚❚" : "▶"}</span>
          <div>
            <div class="track-item-num mono">${track.number}</div>
            <div class="track-item-title">${track.title}</div>
          </div>
        </div>
        <span class="track-item-dur mono">${track.durationText}</span>
      </button>
    `).join("");
  }

  const RADIO_CHANNELS = [
    { freq: "FM 104.8 MHz", needleLeft: "72%", knobDeg: -22 },
    { freq: "FM 105.4 MHz", needleLeft: "80%", knobDeg: 28 }
  ];

  function updateRadioUI() {
    const track = CONFIG.radioTracks[radioState.currentIdx];
    if (!track) return;

    const dur = track.durationSec;
    const pct = clamp((radioState.elapsed / Math.max(1, dur)) * 100, 0, 100);
    const ch = RADIO_CHANNELS[radioState.currentIdx % RADIO_CHANNELS.length];

    radioDeck.classList.toggle("is-playing", radioState.isPlaying);
    radioDeck.classList.toggle("is-tuning", radioState.isTuning);
    radioMainToggle.textContent = radioState.isPlaying ? "❚❚" : "▶";
    radioNowTag.textContent = track.tag;
    radioNowTitle.textContent = `${track.number}｜${track.title}`;
    radioNowNote.textContent = track.linerNote;
    radioNowTime.textContent = `${formatTime(radioState.elapsed)} / ${track.durationText}`;
    radioProgressFill.style.width = `${pct}%`;
    radioProgressBar.setAttribute("aria-valuenow", String(Math.round(pct)));

    if (radioDialNeedle) radioDialNeedle.style.left = ch.needleLeft;
    if (radioFreqReadout) radioFreqReadout.textContent = ch.freq;
    if (radioTuneKnob) {
      const cap = radioTuneKnob.querySelector(".knob-cap");
      if (cap) cap.style.transform = `rotate(${ch.knobDeg}deg)`;
    }

    renderRadioTracklist();
  }

  function stopRadioDeck() {
    radioState.isPlaying = false;
    radioState.isTuning = false;
    if (radioState.timerId) {
      clearInterval(radioState.timerId);
      radioState.timerId = null;
    }
    if (radioState.tuneTimeoutId) {
      clearTimeout(radioState.tuneTimeoutId);
      radioState.tuneTimeoutId = null;
    }
    radioState.htmlAudio.pause();
    audioEngine.stopAll();
    updateRadioUI();
  }

  function playRadioTrack(index, resetElapsed = true) {
    const track = CONFIG.radioTracks[index];
    if (!track) return;

    radioState.currentIdx = index;
    if (resetElapsed) radioState.elapsed = 0;
    radioState.isPlaying = true;

    if (radioState.timerId) clearInterval(radioState.timerId);
    if (radioState.tuneTimeoutId) {
      clearTimeout(radioState.tuneTimeoutId);
      radioState.tuneTimeoutId = null;
    }
    radioState.htmlAudio.pause();
    audioEngine.stopAll();

    const startAudioNow = () => {
      if (!radioState.isPlaying) return;
      radioState.isTuning = false;

      if (track.audioSrc) {
        const targetSrc = new URL(track.audioSrc, window.location.href).href;
        if (radioState.htmlAudio.src !== targetSrc) {
          radioState.htmlAudio.src = track.audioSrc;
        }
        radioState.htmlAudio.currentTime = radioState.elapsed;
        radioState.htmlAudio.play().catch(() => {
          audioEngine.startRadioPreset(track.synthPreset);
        });
      } else {
        audioEngine.startRadioPreset(track.synthPreset);
      }

      radioState.timerId = setInterval(() => {
        if (!radioState.isPlaying) return;
        if (track.audioSrc && !radioState.htmlAudio.paused && !Number.isNaN(radioState.htmlAudio.currentTime)) {
          radioState.elapsed = radioState.htmlAudio.currentTime;
          if (radioState.htmlAudio.duration && !Number.isNaN(radioState.htmlAudio.duration)) {
            track.durationSec = radioState.htmlAudio.duration;
            track.durationText = formatTime(track.durationSec);
          }
        } else if (!track.audioSrc) {
          radioState.elapsed += 0.25;
          if (radioState.elapsed >= track.durationSec) {
            const nextIdx = (radioState.currentIdx + 1) % CONFIG.radioTracks.length;
            playRadioTrack(nextIdx, true);
            return;
          }
        }
        updateRadioUI();
      }, 250);

      updateRadioUI();
    };

    // Play electromagnetic FM tuning static ("吱吱聲") before starting the audio track
    const shouldPlayStatic = resetElapsed || radioState.elapsed < 0.5;
    if (shouldPlayStatic) {
      radioState.isTuning = true;
      // Pre-load source immediately while static plays so playback starts seamlessly
      if (track.audioSrc) {
        const targetSrc = new URL(track.audioSrc, window.location.href).href;
        if (radioState.htmlAudio.src !== targetSrc) {
          radioState.htmlAudio.src = track.audioSrc;
          radioState.htmlAudio.load();
        }
      }
      audioEngine.playRadioTuningStatic(1.55);
      updateRadioUI();
      radioState.tuneTimeoutId = setTimeout(startAudioNow, 1450);
    } else {
      startAudioNow();
    }
  }

  function initRadioDeck() {
    if (!radioDeck) return;
    updateRadioUI();

    radioState.htmlAudio.addEventListener("loadedmetadata", () => {
      const track = CONFIG.radioTracks[radioState.currentIdx];
      if (track && radioState.htmlAudio.duration && !Number.isNaN(radioState.htmlAudio.duration)) {
        track.durationSec = radioState.htmlAudio.duration;
        track.durationText = formatTime(track.durationSec);
        updateRadioUI();
      }
    });

    radioState.htmlAudio.addEventListener("ended", () => {
      if (!radioState.isPlaying) return;
      const nextIdx = (radioState.currentIdx + 1) % CONFIG.radioTracks.length;
      playRadioTrack(nextIdx, true);
    });

    radioMainToggle.addEventListener("click", () => {
      if (radioState.isPlaying) {
        stopRadioDeck();
      } else {
        playRadioTrack(radioState.currentIdx, false);
      }
    });

    if (radioTuneKnob) {
      radioTuneKnob.addEventListener("click", () => {
        const nextIdx = (radioState.currentIdx + 1) % CONFIG.radioTracks.length;
        playRadioTrack(nextIdx, true);
      });
    }

    radioTracklist.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-track-index]");
      if (!btn) return;
      const idx = Number(btn.dataset.trackIndex);
      if (idx === radioState.currentIdx && radioState.isPlaying) {
        stopRadioDeck();
      } else {
        playRadioTrack(idx, true);
      }
    });

    radioProgressBar.addEventListener("click", (e) => {
      const track = CONFIG.radioTracks[radioState.currentIdx];
      if (!track) return;
      const rect = radioProgressBar.getBoundingClientRect();
      const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      radioState.elapsed = ratio * track.durationSec;
      if (track.audioSrc && radioState.htmlAudio.duration) {
        radioState.htmlAudio.currentTime = radioState.elapsed;
      }
      updateRadioUI();
    });
  }

  /* ========================================================================
     Sticky Navigation & Scroll Reveal
     ======================================================================== */
  function initScrollObservers() {
    // Sticky Nav visibility once past Hero
    if (stickyNav && stageHero) {
      const heroObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            stickyNav.classList.toggle("is-visible", !entry.isIntersecting);
          });
        },
        { threshold: 0.15 }
      );
      heroObserver.observe(stageHero);
    }

    // Active section highlight in Sticky Nav & Right-Side Page Dots
    const sectionIds = ["stage-hero", "section-concept", "section-routes", "section-destination", "section-credits"];
    const navLinks = document.querySelectorAll(".nav-links a, .mobile-nav-link");
    const pageDots = document.querySelectorAll(".page-dot");
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navLinks.forEach((a) => {
              a.classList.toggle("is-active", a.getAttribute("href") === `#${id}`);
            });
            pageDots.forEach((dot) => {
              dot.classList.toggle("is-active", dot.dataset.section === id);
            });
          }
        });
      },
      { threshold: 0.45 }
    );
    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) sectionObserver.observe(el);
    });

    // Reveal animations
    const reveals = document.querySelectorAll(".reveal");
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    reveals.forEach((el) => revealObserver.observe(el));
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  hydrateFromConfig();
  preloadSimImages();
  initWindParticles();
  resizeSimCanvas();
  initMobileNav();
  initHeroAnimalParade();
  initRadioDeck();
  initScrollObservers();
})();
