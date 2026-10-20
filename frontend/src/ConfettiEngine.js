const COLORS = ['#10B981', '#06B6D4', '#8B5CF6', '#F43F5E', '#F59E0B', '#FBBF24', '#34D399'];
const FRAME_MS = 1000 / 60;
const EFFECT_DURATION_MS = 2000;
const END_FADE_MS = 350;
const TAU = Math.PI * 2;

/** Canvas-only, one-shot celebration. Coordinates and physics use CSS pixels.
 * fireMega() launches the two bottom cannons; stop() clears it; destroy() releases it.
 */
export default class ConfettiEngine {
  constructor(canvas, { random = Math.random, particleScale, maxDpr } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.random = random;
    const limited = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
      || (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4);
    this.particleScale = particleScale ?? (limited ? 0.44 : window.innerWidth <= 480 ? 0.6 : 1);
    this.maxDpr = maxDpr ?? (limited ? 1.5 : 2);
    this.particles = [];
    this.followUpBurst = null;
    this.frame = null;
    this.lastTime = null;
    this.effectElapsedMs = 0;
    this.destroyed = false;
    this.resize = this.resize.bind(this);
    this.tick = this.tick.bind(this);
    this.handleVisibility = () => { if (document.hidden) this.stop(); };
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.resize();
    this.resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(this.resize);
    this.resizeObserver?.observe(canvas);
  }

  between(min, max) { return min + this.random() * (max - min); }

  resize() {
    this.width = Math.max(1, this.canvas.clientWidth);
    this.height = Math.max(1, this.canvas.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  createParticle(x, y, vx, vy) {
    const choice = this.random();
    const shape = choice < 0.35 ? 'ribbon' : choice < 0.6 ? 'disc' : choice < 0.8 ? 'star' : 'streamer';
    return {
      x, y, vx, vy, shape,
      color: COLORS[Math.floor(this.random() * COLORS.length)],
      size: this.between(4, 7),
      length: this.between(12, 24),
      gravity: shape === 'disc' ? this.between(0.38, 0.42) : this.between(0.28, 0.35),
      drag: this.between(0.975, 0.985),
      terminal: shape === 'disc' ? this.between(2.6, 3.1) : this.between(1.8, 2.4),
      rotation: this.between(0, TAU),
      spin: this.between(-0.15, 0.15),
      pitch: this.between(0, TAU),
      yaw: this.between(0, TAU),
      flutterPhase: this.between(0, TAU),
      flutterSpeed: this.between(0.4, 1.4),
      age: 0,
      launchDelay: 0,
      landingY: this.height * 0.95,
      fadeDistance: this.height * this.between(0.16, 0.24),
      life: this.between(210, 300),
      opacity: 1,
    };
  }

  fireMega() {
    this.stop();
    if (this.destroyed || !this.ctx || document.hidden
      || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    this.resize();
    // Small, spaced pulses keep the celebration strong without a dense clump.
    let pulse = 0;
    const launch = () => {
      this.followUpBurst = null;
      if (this.destroyed) return;
      this.launchCannons(5);
      pulse += 1;
      if (pulse < 12) this.followUpBurst = window.setTimeout(launch, 90);
    };
    launch();
  }

  launchCannons(particlesPerSide) {
    const count = Math.round(particlesPerSide * this.particleScale);
    for (const side of [0, 1]) {
      for (let i = 0; i < count; i += 1) {
        // Stratified launch lanes prevent random particles sharing one origin.
        const lane = (i + this.between(0.2, 0.8)) / count;
        const origin = 0.06 + lane * 0.24;
        const particle = this.createParticle(
          this.width * (side ? 1 - origin : origin), this.height * this.between(0.91, 0.97),
          0, 0,
        );
        // Independent timing and trajectories break up visible rows and sheets.
        // Do not correlate speed or height with the horizontal launch lane.
        particle.launchDelay = this.between(0, 5.4);
        particle.landingY = particle.y;
        // Allow the gentler descent to finish before the safety lifespan expires.
        particle.life = Math.max(particle.life, this.height / particle.terminal + 120);
        // Fit the complete arc to the card so the turnaround stays visible.
        const rise = this.height * this.between(0.45, 0.78);
        particle.vy = -(Math.sqrt(2 * particle.gravity * rise) + rise * (1 - particle.drag) * 0.8);
        // Drag limits the total horizontal travel to this fraction of card width.
        particle.vx = (side ? -1 : 1) * this.width * this.between(0.08, 0.55) * (1 - particle.drag);
        this.particles.push(particle);
      }
    }
    this.start();
  }

  start() {
    if (this.frame === null && this.particles.length && !this.destroyed) {
      this.lastTime = null;
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  update(p, frames) {
    const delay = Math.min(p.launchDelay, frames);
    p.launchDelay -= delay;
    frames -= delay;
    if (p.launchDelay > 0) return;
    // Substeps preserve the 60Hz physics on 30/60/120Hz displays.
    let remaining = frames;
    while (remaining > 0) {
      const step = Math.min(1, remaining);
      const resistance = Math.pow(p.drag, step);
      p.vx *= resistance;
      // Keep the launch unchanged; lighter downward acceleration lets paper float.
      const gravity = p.vy < 0 ? p.gravity : p.gravity * 0.3;
      p.vy = Math.min(p.terminal, p.vy * resistance + gravity * step);
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rotation += p.spin * step;
      p.pitch += (0.07 + Math.abs(p.spin)) * step;
      p.yaw += (0.04 + Math.abs(p.spin) * 0.6) * step;
      p.flutterPhase += 0.09 * step;
      if (p.shape === 'streamer') p.x += Math.sin(p.flutterPhase) * p.flutterSpeed * step;
      p.age += step;
      remaining -= step;
    }
    const lifeFade = Math.min(1, Math.max(0, (p.life - p.age) / (p.life * 0.2)));
    // Keep the apex and descent visible; fade only when returning to the bottom.
    const landingProgress = p.vy > 0
      ? Math.min(1, Math.max(0, (p.landingY - p.y) / p.fadeDistance))
      : 1;
    const landingFade = landingProgress * landingProgress * (3 - 2 * landingProgress);
    p.opacity = lifeFade * landingFade;
  }

  draw(p, opacityMultiplier = 1) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.opacity * opacityMultiplier;
    if (p.shape === 'ribbon') {
      ctx.scale(Math.cos(p.yaw), Math.cos(p.pitch));
      ctx.fillRect(-p.size / 2, -p.length / 2, p.size, p.length);
    } else if (p.shape === 'disc') {
      ctx.scale(Math.sin(p.pitch), 1);
      ctx.beginPath();
      ctx.arc(0, 0, p.size / 2, 0, TAU);
      ctx.fill();
    } else if (p.shape === 'star') {
      ctx.globalAlpha *= 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(p.flutterPhase * 1.5));
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = i * Math.PI / 4;
        const radius = i % 2 ? p.size * 0.27 : p.size;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.scale(1, Math.cos(p.pitch));
      ctx.fillRect(-p.size, -p.size / 2, p.size * 2, p.size);
    }
    ctx.restore();
  }

  tick(time) {
    this.frame = null;
    if (this.destroyed || !this.ctx) return;
    const firstFrame = this.lastTime === null;
    const deltaMs = firstFrame ? 0 : Math.max(0, time - this.lastTime);
    this.effectElapsedMs += deltaMs;
    if (this.effectElapsedMs >= EFFECT_DURATION_MS) {
      this.stop();
      return;
    }
    const elapsed = firstFrame ? 1 : deltaMs / FRAME_MS;
    const frames = Math.min(3, elapsed);
    this.lastTime = time;
    const fadeProgress = Math.min(1, (EFFECT_DURATION_MS - this.effectElapsedMs) / END_FADE_MS);
    const endFade = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);
    this.ctx.clearRect(0, 0, this.width, this.height);
    let alive = 0;
    for (const p of this.particles) {
      // Keep lifespan tied to real time even when a very slow frame is clamped.
      p.age += elapsed - frames;
      this.update(p, frames);
      if (p.age >= p.life || p.opacity <= 0 || p.y > this.height + 50) continue;
      this.particles[alive++] = p;
      if (p.launchDelay <= 0) this.draw(p, endFade);
    }
    this.particles.length = alive;
    if (alive) this.frame = requestAnimationFrame(this.tick);
    else this.lastTime = null;
  }

  stop() {
    if (this.followUpBurst !== null) window.clearTimeout(this.followUpBurst);
    this.followUpBurst = null;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.lastTime = null;
    this.effectElapsedMs = 0;
    this.particles.length = 0;
    this.ctx?.clearRect(0, 0, this.width, this.height);
  }

  destroy() {
    this.stop();
    this.destroyed = true;
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.resizeObserver?.disconnect();
    // Release the high-DPI backing buffer when the modal closes.
    this.canvas.width = 0;
    this.canvas.height = 0;
  }
}
