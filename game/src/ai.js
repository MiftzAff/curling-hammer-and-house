// The AI skip. It reads the house like a skip does — shot stone,
// guards, hammer, stones left — then simulates candidate draws,
// guards, freezes and take-outs on cloned stones and plays the line
// that leaves the best position. Difficulty is execution error.
import { DIFFICULTY, MARKS, PHYSICS, SHEET, STONE } from './config.js';
import {
  cloneStone, deliverStone, distanceToButton, inFreeGuardZone,
  inHouse, makeStone, simulateToRest,
} from './physics.js';
import { scoreEnd, shotStone } from './scoring.js';

const HACK = { x: MARKS.hackX, y: SHEET.centreY };

// Angle from the hack to a target point, allowing for late curl:
// aim off the line by roughly the bend the stone will take.
function aimAngle(targetX, targetY, turn, weight) {
  const base = Math.atan2(targetY - HACK.y, targetX - HACK.x);
  const curlAllowance = turn * (weight > 400 ? 0.018 : 0.058);
  return base - curlAllowance;
}

// A house stone with a guard on its line is hard to remove; an
// exposed shot stone will simply be taken out next throw.
function protectedByGuard(stone, stones) {
  return stones.some(g => g !== stone && !g.out && g.team === stone.team &&
    inFreeGuardZone(g) &&
    Math.abs(g.y - (SHEET.centreY + (stone.y - SHEET.centreY) *
      (g.x - MARKS.hackX) / Math.max(1, stone.x - MARKS.hackX))) < 36);
}

function evaluatePosition(stones, team, stonesLeft, hasHammer) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += result.points * 100;
  if (result.team === 1 - team) value -= result.points * 105;
  const shot = shotStone(stones);
  if (shot && shot.team === team) value += 26;
  if (shot && shot.team !== team) value -= 26;
  for (const s of stones) {
    if (s.out) continue;
    const d = distanceToButton(s);
    if (inHouse(s)) {
      value += (s.team === team ? 1 : -1) * Math.max(0, 60 - d * 0.42);
      if (protectedByGuard(s, stones)) value += s.team === team ? 42 : -42;
    }
    if (inFreeGuardZone(s) && Math.abs(s.y - SHEET.centreY) < 70) {
      value += s.team === team ? 13 : -13; // a centre guard is an asset
    }
  }
  // With hammer and stones to come, a blank or a deuce is the plan;
  // without it, stealing pressure matters more than one safe point.
  if (hasHammer && stonesLeft > 0 && result.team === team && result.points === 1) value -= 18;
  // Stones in play are the end's future: guards and counters build a
  // position, peeling everything off early just blanks the sheet.
  const ownInPlay = stones.filter(s => !s.out && s.team === team).length;
  const oppInPlay = stones.filter(s => !s.out && s.team !== team).length;
  value += ownInPlay * 8 - oppInPlay * 3;
  if (stonesLeft >= 4) value += ownInPlay * 7;
  if (!hasHammer && result.team === team) value += 14;
  return value;
}

function candidateShots(stones, team) {
  const shots = [];
  const cy = SHEET.centreY, tee = MARKS.teeX;
  const add = (kind, tx, ty, weight, turn) =>
    shots.push({ kind, angle: aimAngle(tx, ty, turn, weight), weight, turn });
  // Draws: button, top of the four-foot, behind cover, either wing.
  for (const turn of [1, -1]) {
    add('draw', tee, cy, 308, turn);
    add('draw', tee - 34, cy + turn * -26, 300, turn);
    add('draw', tee + 30, cy + turn * 20, 318, turn);
    add('draw', tee - 8, cy + turn * 58, 312, turn);
    add('draw', tee + 64, cy + turn * 96, 320, turn);
    add('draw', tee - 112, cy + turn * 44, 296, turn);
    // Guards: centre line and corner, protecting a stone behind.
    add('guard', 760, cy + turn * 6, 264, turn);
    add('guard', 700, cy + turn * 92, 256, turn);
    add('guard', 820, cy + turn * 34, 274, turn);
  }
  const shot = shotStone(stones);
  const targets = stones.filter(s => !s.out && s.team !== team &&
    (inHouse(s) || inFreeGuardZone(s)));
  for (const t of targets) {
    for (const turn of [1, -1]) {
      // Take-out, hit-and-roll, and the soft freeze onto the stone.
      add('takeout', t.x, t.y, 452, turn);
      add('takeout', t.x, t.y + turn * 16, 478, turn);
      add('freeze', t.x - STONE.radius * 2 - 2, t.y, 312, turn);
    }
  }
  if (shot && shot.team !== team) {
    add('takeout', shot.x, shot.y, 520, 1);
    add('takeout', shot.x, shot.y, 520, -1);
  }
  return shots;
}

export function chooseAiShot(stones, team, context, random) {
  const skill = DIFFICULTY[context.difficulty] || DIFFICULTY.club;
  const candidates = candidateShots(stones, team).slice(0, skill.candidates + 40);
  let best = null;
  for (const cand of candidates) {
    const sim = stones.map(cloneStone);
    const thrown = makeStone(team, HACK.x, HACK.y);
    deliverStone(thrown, cand.angle, cand.weight, cand.turn);
    sim.push(thrown);
    simulateToRest(sim, false);
    let value = evaluatePosition(sim, team, context.stonesLeft, context.hasHammer);
    if (thrown.out) value -= context.stonesLeft >= 4 ? 85 : 38;
    // Early in the end a skip builds: guards and draws behind them,
    // not peeling the house clean while the free-guard rule runs.
    if ((context.throwIndex ?? 99) < 5) {
      if (cand.kind === 'takeout') value -= 175;
      if (cand.kind === 'guard') value += 30;
    } // keep your own stone in play
    else if (inHouse(thrown)) value += 10;
      + random() * (context.difficulty === 'pro' ? 5 : context.difficulty === 'rookie' ? 34 : 16); // skip's taste
    if (!best || value > best.value) best = { ...cand, value };
  }
  // Execution: even a pro skip misses by a little.
  const gauss = () => (random() + random() + random() - 1.5) / 1.5;
  return {
    kind: best.kind,
    angle: best.angle + gauss() * skill.aimError,
    weight: Math.max(PHYSICS.minWeight,
      Math.min(PHYSICS.maxWeight, best.weight + gauss() * skill.weightError)),
    turn: best.turn,
  };
}

export const AI_SHOT_NAMES = {
  draw: 'calls the draw', guard: 'puts up a guard',
  takeout: 'calls the take-out', freeze: 'freezes onto it',
};
