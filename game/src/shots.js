// Screenshot staging: real match positions built through the game's
// own state, so every shot is a genuine frame of play — a sweeping
// draw on the cover, aiming at the broom, a take-out, and a scored end.
import { MARKS, SHEET } from './config.js';

function place(state, makeStone, team, x, y, handleAngle = 0.6) {
  const s = makeStone(team, x, y);
  s.delivered = true;
  s.handleAngle = handleAngle;
  state.stones.push(s);
  return s;
}

function trailBehind(state, stone, length = 46) {
  for (let i = 0; i < length; i++) {
    const t = i / length;
    state.brushTrail.push({
      x: stone.x - 24 - i * 9,
      y: stone.y - Math.sin(t * 2.4) * 16 - t * 26,
      angle: 0.05, life: 1 - t * 0.75,
    });
  }
}

function midMatchScoreboard(state) {
  state.match.totalEnds = 6;
  state.match.end = 4;
  state.match.hammer = 1;
  state.match.totals = [3, 2];
  state.match.endScores = [
    { team: 0, points: 2, counting: [] },
    { team: 1, points: 2, counting: [] },
    { team: 0, points: 1, counting: [] },
  ];
}

export function stageShot(state, name, helpers) {
  const { announce, makeStone } = helpers;
  const cy = SHEET.centreY, tee = MARKS.teeX;
  state.screen = 'play';
  state.time = 2.4;
  midMatchScoreboard(state);

  if (name === 'cover') {
    // End 4: guards up, both colours in the house, Ruby drawing
    // behind cover with the sweepers hard on it and a brush trail
    // melting across the sheet.
    state.throwIndex = 9;
    state.currentTeam = 0;
    place(state, makeStone, 1, 742, cy - 8, 1.1);          // centre guard
    place(state, makeStone, 0, 806, cy + 118, -0.4);       // corner guard
    place(state, makeStone, 1, tee - 18, cy + 30, 2.2);    // Amber shot stone
    place(state, makeStone, 0, tee + 42, cy - 52, 0.3);    // Ruby in the 8-foot
    place(state, makeStone, 1, tee + 88, cy + 66, -1.2);
    place(state, makeStone, 0, tee - 96, cy - 84, 1.7);
    place(state, makeStone, 1, tee + 118, cy - 30, 0.9);
    const running = place(state, makeStone, 0, 618, cy + 44, 2.6);
    running.vx = 196; running.vy = -14; running.moving = true; running.spin = 1;
    state.runningStone = running;
    state.phase = 'running';
    state.sweeping = true;
    trailBehind(state, running, 40);
    announce('END 4 — RUBY DRAWING BEHIND THE GUARD · AMBER HAMMER 🔨',
      'Score Ruby 3 — 2 Amber · sweepers hard on it: straighter and farther');
  } else if (name === 'aim') {
    state.match.end = 2;
    state.match.totals = [2, 0];
    state.match.endScores = [{ team: 0, points: 2, counting: [] }];
    state.throwIndex = 6;
    state.currentTeam = 0;
    place(state, makeStone, 1, 728, cy + 4, 0.8);
    place(state, makeStone, 1, tee - 26, cy - 36, 2.0);
    place(state, makeStone, 0, tee + 30, cy + 44, -0.7);
    place(state, makeStone, 0, tee - 118, cy + 92, 1.4);
    place(state, makeStone, 1, tee + 104, cy - 58, 0.2);
    state.phase = 'charge';
    state.turn = 1;
    state.aimAngle = -0.052;
    state.weight = 312;
    announce('YOUR STONE — DRAW TO THE BUTTON',
      'In-turn called · broom on the left edge · hold SPACE for draw weight, release');
  } else if (name === 'takeout') {
    state.throwIndex = 12;
    state.currentTeam = 0;
    place(state, makeStone, 1, 756, cy - 96, 1.0);
    const struck = place(state, makeStone, 1, tee + 104, cy + 84, 2.8);
    struck.vx = 150; struck.vy = 66; struck.moving = true;
    const shooter = place(state, makeStone, 0, tee + 16, cy + 26, 0.4);
    shooter.vx = 62; shooter.vy = -38; shooter.moving = true; shooter.spin = -1;
    place(state, makeStone, 0, tee - 34, cy - 20, 1.9);
    place(state, makeStone, 1, tee - 104, cy + 70, -0.5);
    place(state, makeStone, 0, tee + 112, cy - 74, 2.4);
    state.runningStone = shooter;
    state.phase = 'running';
    state.sweeping = false;
    trailBehind(state, shooter, 18);
    announce('TAKE-OUT! AMBER SHOT STONE ON ITS WAY OUT',
      'Hit and roll toward the button · Ruby counting two');
  } else {
    // Scored end: counting stones ringed, hammer changing hands.
    state.match.end = 4;
    state.match.totals = [5, 2];
    state.match.hammer = 1;
    state.match.endScores = [
      { team: 0, points: 2, counting: [] },
      { team: 1, points: 2, counting: [] },
      { team: 0, points: 1, counting: [] },
      { team: 0, points: 2, counting: [] },
    ];
    state.throwIndex = 15;
    state.currentTeam = 1;
    place(state, makeStone, 0, tee - 12, cy + 16, 0.7);
    place(state, makeStone, 0, tee + 38, cy - 30, 2.1);
    place(state, makeStone, 1, tee + 84, cy + 58, -1.0);
    place(state, makeStone, 1, 748, cy - 6, 1.3);
    place(state, makeStone, 0, tee - 122, cy - 66, 0.1);
    place(state, makeStone, 1, tee + 126, cy - 44, 2.7);
    state.phase = 'between';
    announce('RUBY SCORES 2 — HAMMER TO AMBER 🔨',
      'End 4 done · Ruby 5 — 2 Amber · counting stones ringed in green');
  }
}
