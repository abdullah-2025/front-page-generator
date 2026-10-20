import ConfettiEngine from './ConfettiEngine';

let ctx;
let canvas;
let engine;
let frames;
let frameId;

beforeEach(() => {
  jest.useFakeTimers();
  frames = new Map();
  frameId = 0;
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
    frames.set(++frameId, fn);
    return frameId;
  });
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => frames.delete(id));
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  Object.defineProperty(window, 'matchMedia', {
    configurable: true, writable: true, value: jest.fn(() => ({ matches: false })),
  });
  ctx = Object.fromEntries(['setTransform', 'clearRect', 'save', 'restore', 'translate',
    'rotate', 'scale', 'fillRect', 'beginPath', 'arc', 'fill', 'moveTo', 'lineTo', 'closePath']
    .map((name) => [name, jest.fn()]));
  canvas = document.createElement('canvas');
  Object.defineProperties(canvas, {
    clientWidth: { configurable: true, value: 460 },
    clientHeight: { configurable: true, value: 570 },
  });
  jest.spyOn(canvas, 'getContext').mockReturnValue(ctx);
  engine = new ConfettiEngine(canvas, { particleScale: 1, random: () => 0.5 });
});

afterEach(() => {
  engine.destroy();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

function frame(time) {
  const pending = [...frames.values()];
  frames.clear();
  pending.forEach((fn) => fn(time));
}

test('only launches upward from the two bottom corners with no later showers', () => {
  engine.fireMega();
  expect(engine.particles).toHaveLength(10);
  expect(engine.particles.slice(0, 5).every(p => p.vx > 0 && p.x >= engine.width * 0.06 && p.x <= engine.width * 0.3)).toBe(true);
  expect(engine.particles.slice(5).every(p => p.vx < 0 && p.x >= engine.width * 0.7 && p.x <= engine.width * 0.94)).toBe(true);
  const origins = engine.particles.slice(0, 5).map(p => p.x);
  expect(new Set(origins).size).toBe(5);
  expect(origins[4] - origins[0]).toBeGreaterThan(engine.width * 0.18);
  expect(engine.particles.every(p => p.vy < 0 && p.y >= engine.height * 0.91 && p.y <= engine.height * 0.97)).toBe(true);
  jest.advanceTimersByTime(89);
  expect(engine.particles).toHaveLength(10);
  jest.advanceTimersByTime(1);
  expect(engine.particles).toHaveLength(20);
  jest.advanceTimersByTime(900);
  expect(engine.particles).toHaveLength(120);
  expect(engine.particles.every(p => p.vy < 0 && p.y >= engine.height * 0.91 && p.y <= engine.height * 0.97)).toBe(true);
  jest.advanceTimersByTime(1000);
  expect(engine.particles).toHaveLength(120);
});

test('stop clears pixels and leaves no animation frames', () => {
  engine.fireMega();
  engine.stop();
  jest.advanceTimersByTime(1000);
  expect(engine.particles).toHaveLength(0);
  expect(frames.size).toBe(0);
  expect(ctx.clearRect).toHaveBeenCalled();
  engine.fireMega();
  expect(engine.particles).toHaveLength(10);
  expect(frames.size).toBe(1);
});

test('expired particles leave the canvas blank with no idle rendering loop', () => {
  engine.fireMega();
  jest.advanceTimersByTime(1000);
  engine.particles.forEach(p => { p.age = p.life; });
  frame(0);
  expect(engine.particles).toHaveLength(0);
  expect(frames.size).toBe(0);
  expect(engine.frame).toBeNull();
});

test('physics at 30fps matches 60fps and caps falling velocity', () => {
  const slow = engine.createParticle(200, 20, 10, -15);
  const fast = { ...slow };
  for (let i = 0; i < 30; i += 1) engine.update(slow, 2);
  for (let i = 0; i < 60; i += 1) engine.update(fast, 1);
  expect(slow.x).toBeCloseTo(fast.x);
  expect(slow.y).toBeCloseTo(fast.y);
  expect(slow.rotation).toBeCloseTo(fast.rotation);
  slow.vy = 100;
  engine.update(slow, 1);
  expect(slow.vy).toBeLessThanOrEqual(slow.terminal);
});

test('keeps the fast ascent but takes longer to float back to the bottom', () => {
  engine.fireMega();
  for (const p of engine.particles) {
    p.launchDelay = 0;
    let ascending = 0;
    let descending = 0;
    for (let i = 0; i < 600 && p.opacity > 0; i += 1) {
      if (p.vy < 0) ascending += 1; else descending += 1;
      engine.update(p, 1);
    }
    expect(descending).toBeGreaterThan(ascending * 2);
    expect(p.y).toBeGreaterThanOrEqual(p.landingY);
    expect(p.age).toBeLessThan(p.life * 0.8);
  }
});

test('a long stalled frame expires old particles instead of extending the effect', () => {
  engine.fireMega();
  jest.advanceTimersByTime(1000);
  frame(0);
  frame(10000);
  expect(engine.particles).toHaveLength(0);
  expect(frames.size).toBe(0);
});

test('fades the celebration out and stops completely at two seconds', () => {
  engine.fireMega();
  jest.advanceTimersByTime(1000);
  frame(0);
  frame(1825);
  expect(engine.particles.length).toBeGreaterThan(0);
  expect(ctx.globalAlpha).toBeLessThan(1);
  expect(frames.size).toBe(1);
  frame(2000);
  expect(engine.particles).toHaveLength(0);
  expect(engine.frame).toBeNull();
  expect(engine.followUpBurst).toBeNull();
  expect(frames.size).toBe(0);
});

test('renders all four shapes and fades old particles', () => {
  const p = engine.createParticle(200, 20, 10, -15);
  for (const shape of ['ribbon', 'disc', 'star', 'streamer']) engine.draw({ ...p, shape });
  expect(ctx.fillRect).toHaveBeenCalledTimes(2);
  expect(ctx.arc).toHaveBeenCalledTimes(1);
  expect(ctx.lineTo).toHaveBeenCalledTimes(7);
  expect(ctx.save).toHaveBeenCalledTimes(4);
  expect(ctx.restore).toHaveBeenCalledTimes(4);
  p.age = p.life * 0.9;
  engine.update(p, 0);
  expect(p.opacity).toBeCloseTo(0.5);
});

test('reduced motion and a hidden page suppress or cancel the celebration', () => {
  window.matchMedia.mockReturnValue({ matches: true });
  engine.fireMega();
  expect(frames.size).toBe(0);
  window.matchMedia.mockReturnValue({ matches: false });
  engine.fireMega();
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  document.dispatchEvent(new Event('visibilitychange'));
  expect(frames.size).toBe(0);
});

test('resizes a capped high-DPI buffer and releases it on destruction', () => {
  const original = window.devicePixelRatio;
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 3 });
  window.dispatchEvent(new Event('resize'));
  expect(canvas.width).toBe(460 * 2);
  expect(canvas.height).toBe(570 * 2);
  expect(ctx.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0);
  engine.fireMega();
  engine.destroy();
  expect(canvas.width).toBe(0);
  expect(frames.size).toBe(0);
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: original });
});

test('launches both cannons within the card dimensions after a resize', () => {
  Object.defineProperty(canvas, 'clientWidth', { configurable: true, value: 288 });
  Object.defineProperty(canvas, 'clientHeight', { configurable: true, value: 400 });
  engine.fireMega();
  jest.advanceTimersByTime(360);
  expect(engine.width).toBe(288);
  expect(engine.height).toBe(400);
  expect(engine.particles[0].x).toBeCloseTo(288 * 0.084);
  expect(engine.particles[5].x).toBeCloseTo(288 * 0.916);
  expect(engine.particles.every(p => Math.abs(p.y - 400 * 0.94) < 0.001)).toBe(true);
});

test('particles stay visible as they turn downward and fade near their landing point', () => {
  const p = engine.createParticle(200, 20, 2, -0.1);
  engine.update(p, 1);
  expect(p.vy).toBeGreaterThan(0);
  expect(p.opacity).toBe(1);
  p.y = engine.height * 0.9;
  engine.update(p, 0);
  expect(p.opacity).toBeGreaterThan(0);
  expect(p.opacity).toBeLessThan(1);
  p.y = engine.height * 0.95;
  engine.update(p, 0);
  expect(p.opacity).toBe(0);
});

test.each([[288, 400], [420, 450], [460, 570]])('the upward and return arc fits a %s by %s card', (width, height) => {
  Object.defineProperty(canvas, 'clientWidth', { configurable: true, value: width });
  Object.defineProperty(canvas, 'clientHeight', { configurable: true, value: height });
  engine.fireMega();
  const p = engine.particles[0];
  let highest = p.y;
  let sawDescent = false;
  for (let i = 0; i < 300 && p.opacity > 0; i += 1) {
    engine.update(p, 1);
    highest = Math.min(highest, p.y);
    if (p.vy > 0 && p.opacity > 0.9) sawDescent = true;
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(width);
  }
  expect(highest).toBeGreaterThan(0);
  expect(highest).toBeLessThan(height * 0.6);
  expect(sawDescent).toBe(true);
  expect(p.y).toBeGreaterThanOrEqual(p.landingY);
  expect(p.opacity).toBe(0);
});

test('launch timing and trajectories scatter independently instead of forming rows', () => {
  let seed = 42;
  engine.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  engine.fireMega();
  jest.advanceTimersByTime(90);
  const left = [...engine.particles.slice(0, 5), ...engine.particles.slice(10, 15)];
  expect(new Set(left.map(p => Math.round(p.y))).size).toBeGreaterThan(5);
  expect(new Set(left.map(p => Math.floor(p.launchDelay))).size).toBeGreaterThan(3);
  const speeds = left.map(p => Math.abs(p.vx));
  expect(speeds.some((v, i) => i > 0 && v > speeds[i - 1])).toBe(true);
  expect(speeds.some((v, i) => i > 0 && v < speeds[i - 1])).toBe(true);
  const pending = { ...left[0], launchDelay: 4 };
  const initialY = pending.y;
  engine.update(pending, 2);
  expect(pending.y).toBe(initialY);
  engine.update(pending, 3);
  expect(pending.y).toBeLessThan(initialY);
});

test('landing fades continuously and reaches zero at each particle’s own origin', () => {
  const p = engine.createParticle(100, 100, 0, 1);
  p.landingY = 500;
  p.fadeDistance = 100;
  const opacities = [400, 425, 450, 475, 499, 500].map(y => {
    p.y = y;
    engine.update(p, 0);
    return p.opacity;
  });
  expect(opacities[0]).toBe(1);
  expect(opacities[2]).toBe(0.5);
  expect(opacities[4]).toBeLessThan(0.001);
  expect(opacities[5]).toBe(0);
  expect(opacities.every((v, i) => i === 0 || v < opacities[i - 1])).toBe(true);
});
