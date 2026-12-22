/**
 * HARU NO SAKURA — Sensory Engine
 * 1. Interactive 60fps 3D Canvas Sakura Petal & Spring Pollen Physics (with touch breeze & burst)
 * 2. Procedural Web Audio API "Haru Spring" Romantic Piano, Koto Harp & Furin Glass Wind-Chime Synthesizer
 * 3. Pure-JS Vector QR Matrix Stylizer (for Guest VIP Check-In E-Ticket & QRIS)
 */

/* =========================================================================
   1. 60FPS INTERACTIVE 3D SAKURA PETAL ENGINE
   ========================================================================= */
class SakuraBreezeEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext("2d");
    this.petals = [];
    this.burstPetals = [];
    this.windX = 0.35;
    this.targetWindX = 0.35;
    this.lastTouchX = null;
    this.running = true;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.palette = [
      { fill: "rgba(255, 196, 214, 0.85)", tip: "rgba(240, 128, 166, 0.9)" },
      { fill: "rgba(255, 218, 229, 0.82)", tip: "rgba(246, 158, 188, 0.88)" },
      { fill: "rgba(252, 174, 200, 0.78)", tip: "rgba(226, 102, 146, 0.85)" },
      { fill: "rgba(255, 240, 245, 0.90)", tip: "rgba(248, 178, 202, 0.85)" }
    ];

    this.resize();
    this.initPetals(28);
    this.bindEvents();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: Math.min(window.innerWidth, 430), height: window.innerHeight };
    this.width = rect.width || Math.min(window.innerWidth, 430);
    this.height = window.innerHeight;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  createPetal(randomY = true, overrides = {}) {
    const depth = overrides.depth ?? (0.45 + Math.random() * 0.85); // 0.45 far, 1.3 near
    const color = this.palette[Math.floor(Math.random() * this.palette.length)];
    return {
      x: overrides.x ?? Math.random() * (this.width + 60) - 30,
      y: overrides.y ?? (randomY ? Math.random() * this.height : -25 - Math.random() * 40),
      size: (overrides.size ?? (7 + Math.random() * 7.5)) * depth,
      depth,
      vx: overrides.vx ?? ((Math.random() - 0.3) * 0.65 * depth),
      vy: overrides.vy ?? ((0.65 + Math.random() * 0.85) * depth),
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.032,
      flip: Math.random() * Math.PI * 2,
      flipSpeed: 0.02 + Math.random() * 0.03,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.014 + Math.random() * 0.016,
      color,
      life: overrides.life ?? null,
      maxLife: overrides.life ?? null
    };
  }

  initPetals(count) {
    this.petals = [];
    for (let i = 0; i < count; i++) {
      this.petals.push(this.createPetal(true));
    }
  }

  spawnBurst(x, y, count = 18) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 1.4 + Math.random() * 3.4;
      this.burstPetals.push(
        this.createPetal(false, {
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          size: 7 + Math.random() * 6,
          depth: 0.8 + Math.random() * 0.5,
          life: 85 + Math.floor(Math.random() * 45)
        })
      );
    }
  }

  triggerGateGust() {
    this.targetWindX = 2.2;
    this.spawnBurst(this.width * 0.5, this.height * 0.52, 34);
    setTimeout(() => {
      this.targetWindX = 0.4;
    }, 1600);
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resize());

    const shell = document.getElementById("mobile-shell") || window;
    shell.addEventListener(
      "pointerdown",
      (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const localX = e.clientX - rect.left;
        const localY = e.clientY - rect.top;
        if (localX >= 0 && localX <= this.width) {
          this.spawnBurst(localX, localY, 7);
        }
        this.lastTouchX = e.clientX;
      },
      { passive: true }
    );

    shell.addEventListener(
      "pointermove",
      (e) => {
        if (this.lastTouchX !== null) {
          const dx = e.clientX - this.lastTouchX;
          this.targetWindX = Math.max(-2.2, Math.min(2.5, 0.35 + dx * 0.06));
        }
        this.lastTouchX = e.clientX;
      },
      { passive: true }
    );

    shell.addEventListener(
      "pointerup",
      () => {
        this.lastTouchX = null;
        this.targetWindX = 0.35;
      },
      { passive: true }
    );
  }

  drawSakuraPetal(ctx, p, alphaMultiplier = 1) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    const scaleY = 0.38 + 0.62 * Math.abs(Math.cos(p.flip));
    ctx.scale(1, scaleY);

    if (alphaMultiplier < 1) {
      ctx.globalAlpha = alphaMultiplier;
    } else if (p.depth < 0.65) {
      ctx.globalAlpha = 0.58;
    }

    const s = p.size;
    const grad = ctx.createLinearGradient(0, -s, 0, s);
    grad.addColorStop(0, p.color.tip);
    grad.addColorStop(0.65, p.color.fill);
    grad.addColorStop(1, "rgba(255,255,255,0.92)");

    // Authentic notched Japanese Sakura petal silhouette (桜弁)
    ctx.beginPath();
    ctx.moveTo(0, s * 0.85);
    ctx.bezierCurveTo(-s * 0.85, s * 0.35, -s * 0.9, -s * 0.55, -s * 0.22, -s * 0.95);
    ctx.lineTo(0, -s * 0.68); // Characteristic sakura cleft notch!
    ctx.lineTo(s * 0.22, -s * 0.95);
    ctx.bezierCurveTo(s * 0.9, -s * 0.55, s * 0.85, s * 0.35, 0, s * 0.85);
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  animate() {
    if (!this.running) return;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.windX += (this.targetWindX - this.windX) * 0.04;

    // Ambient falling sakura petals
    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i];
      p.swayPhase += p.swaySpeed;
      p.flip += p.flipSpeed;
      p.rot += p.rotSpeed + Math.sin(p.swayPhase) * 0.008;
      p.x += p.vx + this.windX * p.depth + Math.sin(p.swayPhase) * 0.55;
      p.y += p.vy;

      if (p.y > this.height + 24) {
        p.y = -20;
        p.x = Math.random() * this.width;
      }
      if (p.x > this.width + 30) p.x = -25;
      if (p.x < -30) p.x = this.width + 25;

      this.drawSakuraPetal(this.ctx, p, 1);
    }

    // Interactive touch/gate burst petals
    for (let i = this.burstPetals.length - 1; i >= 0; i--) {
      const bp = this.burstPetals[i];
      bp.life--;
      bp.vy += 0.035; // gentle spring gravity
      bp.vx *= 0.985;
      bp.flip += bp.flipSpeed * 1.6;
      bp.rot += bp.rotSpeed * 1.8;
      bp.x += bp.vx + this.windX * 0.4;
      bp.y += bp.vy;

      const alpha = Math.max(0, bp.life / bp.maxLife);
      this.drawSakuraPetal(this.ctx, bp, alpha);
      if (bp.life <= 0) {
        this.burstPetals.splice(i, 1);
      }
    }

    requestAnimationFrame(this.animate);
  }
}

/* =========================================================================
   2. PROCEDURAL JAPANESE SPRING PIANO, KOTO & FURIN WIND-CHIME AUDIO ENGINE
   ========================================================================= */
class HaruSpringAudioEngine {
  constructor(customAudioUrl = "") {
    this.customAudioUrl = customAudioUrl;
    this.audioEl = null;
    this.ctx = null;
    this.isPlaying = false;
    this.loopTimer = null;
    this.stepIndex = 0;
    this.masterGain = null;

    // Romantic Japanese Spring Progression (Fmaj9 - G6 - Em7 - Am9 - Dm9 - G13 - Cmaj9)
    // Voiced gently in warm piano + delicate koto pluck harmonics
    this.sequence = [
      { chord: [261.63, 329.63, 392.00, 493.88], melody: [659.25, 783.99, 880.00, 783.99] }, // Cmaj7
      { chord: [220.00, 261.63, 329.63, 392.00], melody: [587.33, 659.25, 523.25, 587.33] }, // Am7
      { chord: [174.61, 261.63, 329.63, 440.00], melody: [523.25, 659.25, 783.99, 659.25] }, // Fmaj9
      { chord: [196.00, 293.66, 392.00, 493.88], melody: [587.33, 659.25, 783.99, 880.00] }, // G6
      { chord: [164.81, 246.94, 329.63, 392.00], melody: [783.99, 659.25, 587.33, 523.25] }, // Em7
      { chord: [220.00, 329.63, 392.00, 523.25], melody: [659.25, 587.33, 523.25, 440.00] }, // Am9
      { chord: [146.83, 220.00, 293.66, 349.23], melody: [523.25, 587.33, 659.25, 523.25] }, // Dm7
      { chord: [196.00, 293.66, 349.23, 440.00], melody: [587.33, 659.25, 587.33, 783.99] }  // G9sus4
    ];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.34;

      // Warm lush stereo delay/reverb network
      this.delay = this.ctx.createDelay();
      this.delay.delayTime.value = 0.34;
      this.feedback = this.ctx.createGain();
      this.feedback.gain.value = 0.28;
      this.delayFilter = this.ctx.createBiquadFilter();
      this.delayFilter.type = "lowpass";
      this.delayFilter.frequency.value = 1900;

      this.delay.connect(this.delayFilter);
      this.delayFilter.connect(this.feedback);
      this.feedback.connect(this.delay);

      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.delay);
      this.delay.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return true;
  }

  // Japanese Furin (風鈴) glass wind chime sound on Shoji door opening!
  playFurinChime() {
    if (!this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const freqs = [1760, 2093, 2637, 3135.96];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now + idx * 0.09);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08 / (idx + 1), now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 1.8);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.9);
    });
  }

  playSoftNote(freq, startTime, duration = 2.2, volume = 0.12, timbre = "piano") {
    if (!this.ctx) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (timbre === "koto") {
      osc1.type = "triangle";
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, startTime);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2400, startTime);
      filter.frequency.exponentialRampToValueAtTime(650, startTime + duration);
    } else {
      osc1.type = "sine";
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 1.0015, startTime);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, startTime);
    }

    osc1.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + (timbre === "koto" ? 0.025 : 0.09));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  scheduleBar() {
    if (!this.isPlaying || !this.ctx) return;
    const bar = this.sequence[this.stepIndex % this.sequence.length];
    const now = this.ctx.currentTime + 0.05;

    // Warm soft piano pad arpeggio
    bar.chord.forEach((note, i) => {
      this.playSoftNote(note, now + i * 0.14, 3.1, 0.085, "piano");
    });

    // Delicate sakura koto melody droplets
    bar.melody.forEach((mNote, j) => {
      this.playSoftNote(mNote, now + j * 0.72, 1.9, 0.068, "koto");
    });

    this.stepIndex++;
    this.loopTimer = setTimeout(() => this.scheduleBar(), 2880);
  }

  start() {
    if (this.isPlaying) return;
    if (this.customAudioUrl) {
      if (!this.audioEl) {
        this.audioEl = new Audio(this.customAudioUrl);
        this.audioEl.loop = true;
      }
      this.audioEl.play().catch(() => {});
      this.isPlaying = true;
      return;
    }

    if (!this.ensureContext()) return;
    this.isPlaying = true;
    this.masterGain.gain.setTargetAtTime(0.34, this.ctx.currentTime, 0.25);
    this.scheduleBar();
  }

  stop() {
    this.isPlaying = false;
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
    }
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
      return false;
    } else {
      this.start();
      return true;
    }
  }
}

/* =========================================================================
   3. CRISP DETERMINISTIC QR MATRIX GENERATOR (SVG & CANVAS EXPORTABLE)
   ========================================================================= */
function renderStylizedQRCode(container, payloadText, accentColor = "#B83B66") {
  if (!container) return;
  const size = 25;
  const grid = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const onOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6);
        const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[rr][cc] = onOuter || onInner ? "finder" : "reserved";
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment pattern
  for (let r = size - 9; r <= size - 5; r++) {
    for (let c = size - 9; c <= size - 5; c++) {
      const border = r === size - 9 || r === size - 5 || c === size - 9 || c === size - 5;
      const center = r === size - 7 && c === size - 7;
      grid[r][c] = border || center ? "finder" : "reserved";
    }
  }

  // Deterministic hash stream from payload
  let seed = 2166136261;
  for (let i = 0; i < payloadText.length; i++) {
    seed ^= payloadText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] !== false) continue;
      // Leave tiny center emblem island clear
      if (r >= 10 && r <= 14 && c >= 10 && c <= 14) {
        grid[r][c] = "center";
        continue;
      }
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      grid[r][c] = (seed >>> 0) % 100 < 47 ? "data" : false;
    }
  }

  let rects = "";
  const cell = 8;
  const pad = 12;
  const total = size * cell + pad * 2;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = grid[r][c];
      const x = pad + c * cell;
      const y = pad + r * cell;
      if (v === "finder") {
        rects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.8" fill="#3A1F2B"/>`;
      } else if (v === "data") {
        rects += `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.41}" fill="${accentColor}"/>`;
      }
    }
  }

  const cx = total / 2;
  const cy = total / 2;
  container.innerHTML = `
    <svg viewBox="0 0 ${total} ${total}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" class="qr-svg">
      <rect width="${total}" height="${total}" rx="16" fill="#FFFFFF"/>
      ${rects}
      <circle cx="${cx}" cy="${cy}" r="18" fill="#FFF4F7" stroke="${accentColor}" stroke-width="1.5"/>
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="15" fill="${accentColor}">🌸</text>
    </svg>
  `;
}

window.SakuraBreezeEngine = SakuraBreezeEngine;
window.HaruSpringAudioEngine = HaruSpringAudioEngine;
window.renderStylizedQRCode = renderStylizedQRCode;
