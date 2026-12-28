// Hammer & House — a complete curling match on one sheet.
// Eight stones a side, hammer, five-stone free-guard rule, sweeping
// that bends the line, and an AI skip that simulates its options.
import { DIFFICULTY, MARKS, MATCH, PHYSICS, SHEET, TEAMS, VIEW } from './config.js';
import {
  anyMoving, deliverStone, inFreeGuardZone, makeStone, speedOf, stepStones,
} from './physics.js';
import { createMatch, recordEnd, scoreEnd, shotStone, throwingOrder } from './scoring.js';
import { AI_SHOT_NAMES, chooseAiShot } from './ai.js';
import { createRinkAudio } from './audio.js';
import {
  drawAimAndBroom, drawBackdrop, drawBrushTrail, drawCountingGlow,
  drawIceSheet, drawMessageBar, drawOverlayPanel, drawScoreboard,
  drawStone, drawStonesRemaining, drawSweepers, drawWeightMeter,
  houseSummary, weightCallFor,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createRinkAudio();
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let rngState = (Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296)) >>> 0;
function random() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

export function createGameState() {
  return {
    screen: 'title', phase: 'aim', time: 0, frozen: false,
    mode: 'ai', difficulty: 'club', difficultyLabel: DIFFICULTY.club.label,
    match: createMatch(MATCH.defaultEnds),
    stones: [], throwIndex: 0, currentTeam: 0, runningStone: null,
    aimAngle: 0, turn: 1, weight: 308, chargeDir: 1, sweeping: false,
    brushTrail: [], message: '', subMessage: '', snapshot: null,
    aiTimer: 0, betweenTimer: 0, aiPlan: null, aiSweeps: false,
    paused: false, help: false, speedMul: 1, preset: 'draw',
    lastEndResult: null, shotBefore: null,
  };
}
const state = createGameState();

function announce(message, sub = '') {
  state.message = message;
  state.subMessage = sub;
  status.textContent = `${message}. ${sub}`;
}

function startMatch() {
  const keep = { mode: state.mode, difficulty: state.difficulty, ends: state.match.totalEnds };
  Object.assign(state, createGameState());
  state.mode = keep.mode;
  state.difficulty = keep.difficulty;
  state.difficultyLabel = DIFFICULTY[keep.difficulty].label;
  state.match = createMatch(keep.ends);
  state.screen = 'play';
  beginEnd();
}

function beginEnd() {
  state.stones = [];
  state.throwIndex = 0;
  state.brushTrail = [];
  state.runningStone = null;
  const order = throwingOrder(state.match.hammer);
  state.currentTeam = order[0];
  announce(
    `END ${state.match.end} OF ${state.match.totalEnds} — ${TEAMS[state.match.hammer].name} HAS THE HAMMER 🔨`,
    `${TEAMS[state.currentTeam].name} throws first · ${state.match.totals[0]}–${state.match.totals[1]}`,
  );
  prepareThrow();
}

function isHumanTurn() {
  return state.mode === '2p' || state.currentTeam === 0;
}

function prepareThrow() {
  state.currentTeam = throwingOrder(state.match.hammer)[state.throwIndex];
  state.weight = 308;
  state.chargeDir = 1;
  state.aimAngle = Math.atan2(0, MARKS.teeX - MARKS.hackX);
  state.sweeping = false;
  if (isHumanTurn()) {
    state.phase = 'aim';
    const who = state.mode === '2p' ? TEAMS[state.currentTeam].name : 'YOUR STONE';
    announce(
      `${who} — STONE ${Math.floor(state.throwIndex / 2) + 1} OF 8`,
      `${houseSummary(state.stones)} · aim with mouse, Q/E turn, hold SPACE for weight`,
    );
  } else {
    state.phase = 'aiWait';
    state.aiTimer = 1.05;
    const stonesLeft = MATCH.stonesPerEnd - Math.floor(state.throwIndex / 2) - 1;
    state.aiPlan = chooseAiShot(state.stones, state.currentTeam, {
      difficulty: state.difficulty, stonesLeft, throwIndex: state.throwIndex,
      hasHammer: state.match.hammer === state.currentTeam,
    }, random);
    announce(
      `AMBER SKIP ${AI_SHOT_NAMES[state.aiPlan.kind].toUpperCase()}`,
      `${houseSummary(state.stones)} · hammer ${TEAMS[state.match.hammer].name}`,
    );
  }
}

function applyPreset(kind) {
  state.preset = kind;
  const cy = SHEET.centreY;
  const shot = shotStone(state.stones);
  const targets = {
    draw: { x: MARKS.teeX, y: cy, weight: 308 },
    guard: { x: 758, y: cy, weight: 264 },
    takeout: shot && shot.team !== state.currentTeam
      ? { x: shot.x, y: shot.y, weight: 452 }
      : { x: MARKS.teeX, y: cy, weight: 452 },
    freeze: shot && shot.team !== state.currentTeam
      ? { x: shot.x - 30, y: shot.y, weight: 312 }
      : { x: MARKS.teeX - 30, y: cy, weight: 312 },
  };
  const t = targets[kind];
  state.aimAngle = Math.atan2(t.y - cy, t.x - MARKS.hackX) - state.turn * (kind === 'takeout' ? 0.018 : 0.055);
  state.weight = t.weight;
  announce(`${kind.toUpperCase()} CALLED`, `Weight ${weightCallFor(t.weight)} · adjust aim, hold SPACE, release to deliver`);
}

function deliver(angle, weight, turn) {
  state.snapshot = state.stones.map(s => ({ ...s }));
  state.shotBefore = shotStone(state.stones);
  const stone = makeStone(state.currentTeam, MARKS.hackX, SHEET.centreY);
  stone.number = Math.floor(state.throwIndex / 2) + 1;
  deliverStone(stone, angle, weight, turn);
  state.stones.push(stone);
  state.runningStone = stone;
  state.phase = 'running';
  state.aiSweeps = !isHumanTurn() && weight < 380;
  audio.release();
  announce(
    `${TEAMS[state.currentTeam].name} DELIVERS — ${weightCallFor(weight)} WEIGHT`,
    isHumanTurn() ? 'Hold SPACE / mouse / S to sweep: straighter and farther' : 'Amber sweepers on it…',
  );
}

function finishThrow(events) {
  state.sweeping = false;
  audio.rumble(0, false);
  // Five-stone rule: an opponent guard removed early is restored and
  // the delivered stone is taken out of play.
  if (state.throwIndex < MATCH.freeGuardStones && state.snapshot) {
    const violated = state.snapshot.some(before =>
      before.team !== state.currentTeam && inFreeGuardZone(before) &&
      state.stones.find(s => s.id === before.id)?.out);
    if (violated) {
      const delivered = state.runningStone;
      state.stones = state.snapshot.map(s => ({ ...s }));
      delivered.out = true;
      state.stones.push(delivered);
      announce('FREE-GUARD VIOLATION!', 'Guard restored, delivered stone removed — five-stone rule');
      return advanceAfterThrow();
    }
  }
  const outEvent = events.find(e => e.type === 'out' && e.stone === state.runningStone);
  const hitCount = events.filter(e => e.type === 'hit').length;
  const shot = shotStone(state.stones);
  if (outEvent) {
    const why = { hog: 'short of the hog line', back: 'through the house and out the back', side: 'off the side of the sheet' }[outEvent.reason];
    announce(`STONE REMOVED — ${why.toUpperCase()}`, houseSummary(state.stones));
  } else if (hitCount > 0 && shot && shot.team === state.currentTeam) {
    announce('TAKE-OUT! SHOT STONE NOW ' + TEAMS[state.currentTeam].name, houseSummary(state.stones));
    audio.chime(2);
  } else if (shot && shot === state.runningStone) {
    announce('BEAUTIFUL DRAW — SHOT STONE!', houseSummary(state.stones));
    audio.chime(3);
  } else {
    announce(`${TEAMS[state.currentTeam].name} STONE AT REST`, houseSummary(state.stones));
  }
  advanceAfterThrow();
}

function advanceAfterThrow() {
  state.phase = 'between';
  state.betweenTimer = 1.7;
  state.runningStone = null;
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  const outcome = recordEnd(state.match, result);
  if (result.points > 0) audio.chime(result.points);
  if (state.match.finished) {
    state.screen = 'matchOver';
    announce(
      `${TEAMS[state.match.winner].name} WINS ${state.match.totals[0]}–${state.match.totals[1]}!`,
      'Press R or click for a rematch',
    );
  } else {
    state.screen = 'endSummary';
    const text = result.points === 0
      ? `BLANK END — ${TEAMS[state.match.hammer].name} KEEPS THE HAMMER 🔨`
      : `${TEAMS[result.team].name} SCORES ${result.points} — HAMMER TO ${TEAMS[state.match.hammer].name} 🔨`;
    announce(text, `${outcome.extraEnd ? 'Tied! Extra end. ' : ''}Score ${state.match.totals[0]}–${state.match.totals[1]} · click / Enter for end ${state.match.end}`);
  }
}

function update(dt) {
  state.time += dt;
  for (const p of state.brushTrail) p.life -= dt * 0.16;
  state.brushTrail = state.brushTrail.filter(p => p.life > 0);
  if (state.screen !== 'play' || state.paused || state.help) return;

  if (state.phase === 'charge') {
    state.weight += state.chargeDir * 300 * dt;
    if (state.weight > PHYSICS.maxWeight) { state.weight = PHYSICS.maxWeight; state.chargeDir = -1; }
    if (state.weight < PHYSICS.minWeight) { state.weight = PHYSICS.minWeight; state.chargeDir = 1; }
  } else if (state.phase === 'aiWait') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiPlan) {
      deliver(state.aiPlan.angle, state.aiPlan.weight, state.aiPlan.turn);
    }
  } else if (state.phase === 'running') {
    const stone = state.runningStone;
    if (!isHumanTurn() && state.aiSweeps && stone && !stone.out) {
      // Amber sweeps a draw that looks light, leaves a heavy one alone.
      state.sweeping = speedOf(stone) > 60 && stone.x < MARKS.teeX - 120 && random() < 0.92;
    }
    const events = [];
    const steps = Math.max(1, Math.round(dt / (1 / 240)));
    for (let i = 0; i < steps; i++) {
      stepStones(state.stones, dt / steps, state.sweeping, events);
    }
    for (const e of events) if (e.type === 'hit') audio.clack(e.strength);
    if (state.sweeping && stone && !stone.out && speedOf(stone) > 25) {
      state.brushTrail.push({
        x: stone.x + stone.vx * 0.09, y: stone.y + stone.vy * 0.09,
        angle: Math.atan2(stone.vy, stone.vx), life: 1,
      });
      if (state.brushTrail.length > 260) state.brushTrail.splice(0, 40);
    }
    const fastest = Math.max(0, ...state.stones.filter(s => !s.out).map(speedOf));
    audio.rumble(fastest, state.sweeping);
    if (!anyMoving(state.stones)) finishThrow(events.concat(state.pendingEvents || []));
    else state.pendingEvents = (state.pendingEvents || []).concat(events);
    if (state.phase !== 'running') state.pendingEvents = [];
  } else if (state.phase === 'between') {
    state.betweenTimer -= dt;
    if (state.betweenTimer <= 0) {
      state.throwIndex += 1;
      if (state.throwIndex >= MATCH.stonesPerEnd * 2) finishEnd();
      else prepareThrow();
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawBackdrop(ctx);
  drawScoreboard(ctx, state);
  drawIceSheet(ctx);
  drawBrushTrail(ctx, state.brushTrail);
  drawCountingGlow(ctx, state);
  drawAimAndBroom(ctx, state);
  const shot = shotStone(state.stones);
  const sorted = [...state.stones].sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, stone === shot, state.time);
  if ((state.phase === 'aim' || state.phase === 'charge') && state.screen === 'play') {
    const preview = makeStone(state.currentTeam, MARKS.hackX, SHEET.centreY);
    preview.handleAngle = state.turn * 0.5;
    drawStone(ctx, preview, false, state.time);
  }
  drawSweepers(ctx, state);
  drawStonesRemaining(ctx, state);
  drawWeightMeter(ctx, state);
  drawMessageBar(ctx, state);
  if (state.screen === 'title') {
    drawOverlayPanel(ctx, '🥌 HAMMER & HOUSE', [
      'A complete curling match: 8 stones a side, hammer,',
      'five-stone free-guard rule, sweeping that bends the line.',
      '— MOUSE aim · Q/E in/out-turn · hold SPACE weight, release to throw',
      '— Hold SPACE while it runs to SWEEP · 1 Draw 2 Guard 3 Take-out 4 Freeze',
      `Mode: ${state.mode === 'ai' ? `vs AI skip (${state.difficultyLabel})` : '2 players'} · ${state.match.totalEnds} ends`,
      'A difficulty · E ends · T two-player · H help · M sound',
    ], 'CLICK OR PRESS ENTER TO PLAY');
  } else if (state.help) {
    drawOverlayPanel(ctx, 'HOW TO CURL', [
      'Closest stone to the button scores; only one team scores per end.',
      'Hammer = last stone. Score and you give the hammer up; blank keeps it.',
      'First five stones: opponent guards in front of the house are protected.',
      'Curl grows as the stone slows — aim off the broom and let it bend.',
      'Sweeping melts the ice: the stone runs farther and straighter.',
      '— 1/2/3/4 call Draw/Guard/Take-out/Freeze · P pause · F fast · R restart',
    ], 'H OR CLICK TO RETURN');
  } else if (state.screen === 'endSummary') {
    const r = state.lastEndResult;
    drawOverlayPanel(ctx, r.points ? `${TEAMS[r.team].name} +${r.points}` : 'BLANK END', [
      `End ${state.match.endScores.length} done · score Ruby ${state.match.totals[0]} — ${state.match.totals[1]} Amber`,
      `🔨 Hammer: ${TEAMS[state.match.hammer].name} throws last in end ${state.match.end}`,
      r.points ? 'Scoring stones are ringed in green on the sheet.' : 'No score: the hammer stays put, as the rulebook says.',
    ], 'CLICK OR PRESS ENTER FOR THE NEXT END');
  } else if (state.screen === 'matchOver') {
    drawOverlayPanel(ctx, `🏆 ${TEAMS[state.match.winner].name} WINS`, [
      `Final score — Ruby ${state.match.totals[0]} · Amber ${state.match.totals[1]}`,
      state.mode === 'ai'
        ? (state.match.winner === 0 ? 'You out-skipped the AI. The club trophy is yours.' : 'The AI skip takes it. Run it back?')
        : 'Shake hands at the hack, as curlers do.',
    ], 'R OR CLICK FOR A REMATCH');
  } else if (state.paused) {
    drawOverlayPanel(ctx, 'PAUSED', ['The ice waits.'], 'P TO RESUME');
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}

function pressStart() {
  audio.unlock();
  if (state.help) { state.help = false; return; }
  if (state.screen === 'title') { startMatch(); return; }
  if (state.screen === 'endSummary') { state.screen = 'play'; beginEnd(); return; }
  if (state.screen === 'matchOver') { startMatch(); return; }
  if (state.phase === 'aim' && isHumanTurn()) state.phase = 'charge';
  else if (state.phase === 'running' && isHumanTurn()) state.sweeping = true;
}
function pressEnd() {
  if (state.phase === 'charge' && isHumanTurn()) {
    deliver(state.aimAngle, state.weight, state.turn);
  }
  if (state.phase === 'running') state.sweeping = false;
}

canvas.addEventListener('pointermove', event => {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  const p = canvasPoint(event);
  const angle = Math.atan2(p.y - SHEET.centreY, Math.max(60, p.x - MARKS.hackX));
  state.aimAngle = Math.max(-0.30, Math.min(0.30, angle));
});
canvas.addEventListener('pointerdown', event => { event.preventDefault(); pressStart(); });
window.addEventListener('pointerup', pressEnd);

window.addEventListener('keydown', event => {
  const code = event.code;
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) event.preventDefault();
  if (event.repeat) return;
  audio.unlock();
  if (code === 'KeyM') { announce(audio.setMuted(!audio.isMuted()) ? 'SOUND OFF' : 'SOUND ON', ''); return; }
  if (code === 'KeyH') { state.help = !state.help; return; }
  if (state.screen === 'title') {
    if (code === 'Enter' || code === 'Space') startMatch();
    else if (code === 'KeyA') {
      const order = ['rookie', 'club', 'pro'];
      state.difficulty = order[(order.indexOf(state.difficulty) + 1) % 3];
      state.difficultyLabel = DIFFICULTY[state.difficulty].label;
    } else if (code === 'KeyE') {
      const i = MATCH.endsChoices.indexOf(state.match.totalEnds);
      state.match.totalEnds = MATCH.endsChoices[(i + 1) % MATCH.endsChoices.length];
    } else if (code === 'KeyT') state.mode = state.mode === 'ai' ? '2p' : 'ai';
    return;
  }
  if (code === 'KeyR') { startMatch(); return; }
  if (code === 'KeyP' || code === 'Escape') { state.paused = !state.paused; return; }
  if (code === 'KeyF') { state.speedMul = state.speedMul === 1 ? 2 : 1; announce(`SPEED ${state.speedMul}×`, ''); return; }
  if (state.screen === 'endSummary' && (code === 'Enter' || code === 'Space')) {
    state.screen = 'play'; beginEnd(); return;
  }
  if (state.phase === 'aim' && isHumanTurn()) {
    if (code === 'KeyQ') state.turn = -1;
    else if (code === 'KeyE') state.turn = 1;
    else if (code === 'ArrowLeft' || code === 'KeyA') state.aimAngle -= 0.0035;
    else if (code === 'ArrowRight' || code === 'KeyD') state.aimAngle += 0.0035;
    else if (code === 'Digit1') applyPreset('draw');
    else if (code === 'Digit2') applyPreset('guard');
    else if (code === 'Digit3') applyPreset('takeout');
    else if (code === 'Digit4') applyPreset('freeze');
    else if (code === 'Space') state.phase = 'charge';
  } else if (state.phase === 'running' && isHumanTurn() &&
    (code === 'Space' || code === 'KeyS')) {
    state.sweeping = true;
  }
});
window.addEventListener('keyup', event => {
  if (event.code === 'Space') pressEnd();
  if (event.code === 'KeyS' && state.phase === 'running') state.sweeping = false;
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const shot = params.get('shot');
if (shot) {
  stageShot(state, shot, { announce, makeStone });
  state.frozen = true;
  draw();
} else {
  announce('HAMMER & HOUSE', 'Click or press Enter');
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000) * state.speedMul;
    last = now;
    if (!state.frozen) update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
