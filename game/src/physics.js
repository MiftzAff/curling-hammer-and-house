// Stone physics: sliding friction, curl that grows as a stone slows,
// sweeping that straightens and extends the line, and elastic stone
// collisions with a little spin passed through the hit.
import { MARKS, PHYSICS, SHEET, STONE } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, handleAngle: 0, moving: false, out: false,
    delivered: false, touchedStone: false, number: 0,
  };
}

export function cloneStone(s) { return { ...s }; }
export function speedOf(s) { return Math.hypot(s.vx, s.vy); }
export function distanceToButton(s) {
  return Math.hypot(s.x - MARKS.teeX, s.y - SHEET.centreY);
}
export function inHouse(s) {
  return distanceToButton(s) <= MARKS.houseRadius + STONE.radius;
}
export function inFreeGuardZone(s) {
  return !inHouse(s) && s.x > MARKS.nearHogX && s.x < MARKS.teeX;
}

export function deliverStone(stone, angle, weight, turn) {
  stone.vx = Math.cos(angle) * weight;
  stone.vy = Math.sin(angle) * weight;
  stone.spin = turn; // +1 in-turn (curls right/down-sheet), -1 out-turn
  stone.moving = true;
  stone.delivered = true;
  stone.touchedStone = false;
}

// One fixed step. `sweeping` is true while the brush is on the ice in
// front of the moving delivered stone; it melts a film of water that
// cuts friction and kills most of the curl.
export function stepStones(stones, dt, sweeping, events = []) {
  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const speed = speedOf(s);
    if (speed <= PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const ux = s.vx / speed, uy = s.vy / speed;
    const friction = PHYSICS.friction * (sweeping && s.delivered ? PHYSICS.sweptFriction : 1);
    // Curl: lateral acceleration perpendicular to travel, stronger the
    // slower the stone runs, so the bend comes late, near the house.
    const curlScale = sweeping && s.delivered ? PHYSICS.sweptCurl : 1;
    const curl = s.spin * (PHYSICS.curlStrength / (speed + 150)) * curlScale;
    s.vx += (-friction * ux + -uy * curl) * dt;
    s.vy += (-friction * uy + ux * curl) * dt;
    s.spin *= Math.exp(-PHYSICS.spinDecay * dt);
    s.handleAngle += s.spin * dt * 1.9;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (speedOf(s) <= PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  resolveCollisions(stones, events);
  for (const s of stones) {
    if (s.out) continue;
    const pastBack = s.x - STONE.radius > MARKS.backLineX;
    const offSide = s.y - STONE.radius < SHEET.top || s.y + STONE.radius > SHEET.bottom;
    const shortOfHog = !s.moving && s.delivered && !s.touchedStone &&
      s.x + STONE.radius < MARKS.nearHogX;
    if (pastBack || offSide || shortOfHog) {
      s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
      events.push({ type: 'out', stone: s, reason: pastBack ? 'back' : offSide ? 'side' : 'hog' });
    }
  }
  return events;
}

export function resolveCollisions(stones, events = []) {
  const minDist = STONE.radius * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist, ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal >= 0) continue;
      // Equal masses: exchange the normal component, damped.
      const impulse = -(1 + STONE.restitution) / 2 * relNormal;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing hit hands some rotation to the struck stone.
      const tangentHit = (a.vx * -ny + a.vy * nx);
      b.spin += Math.max(-0.7, Math.min(0.7, tangentHit / 420));
      a.spin *= 0.55;
      a.moving = speedOf(a) > PHYSICS.stopSpeed;
      b.moving = speedOf(b) > PHYSICS.stopSpeed;
      a.touchedStone = true; b.touchedStone = true;
      events.push({ type: 'hit', a, b, strength: Math.abs(relNormal) });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some(s => s.moving && !s.out);
}

// Run a cloned position to rest; used by the AI skip and by tests.
export function simulateToRest(stones, sweeping = false, maxSeconds = 30) {
  const dt = 1 / 120;
  const events = [];
  for (let t = 0; t < maxSeconds && anyMoving(stones); t += dt) {
    stepStones(stones, dt, sweeping, events);
  }
  return events;
}
