// Rendering: the sheet from above — pebbled ice, painted house,
// granite stones with team handles, the skip's broom, brush trails
// where sweeping melted the ice, and a rink scoreboard.
import { DISPLAY_FONT, FONT, MARKS, MATCH, SHEET, STONE, TEAMS, VIEW, WEIGHT_CALLS } from './config.js';
import { distanceToButton, inHouse } from './physics.js';
import { scoreEnd, shotStone } from './scoring.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function seededDots(count, seed) {
  const dots = [];
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) {
    dots.push({ x: SHEET.left + rnd() * SHEET.width, y: SHEET.top + rnd() * SHEET.height, r: 0.8 + rnd() * 1.7, a: 0.05 + rnd() * 0.13 });
  }
  return dots;
}
const PEBBLE = seededDots(1500, 20261228);
const SCRATCHES = seededDots(90, 777);

export function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0b1e33'); g.addColorStop(0.55, '#10293f'); g.addColorStop(1, '#081826');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons over the rink roof, the club's character.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 26 + band * 15 + Math.sin(x / 190 + band * 1.7) * 13;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,224,178,0.20)', 'rgba(94,178,255,0.16)', 'rgba(196,132,255,0.12)'][band];
    ctx.lineWidth = 9 - band * 2;
    ctx.stroke();
  }
}

export function drawIceSheet(ctx) {
  ctx.save();
  roundedRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.width + 28, SHEET.height + 28, 26);
  ctx.fillStyle = '#274b63';
  ctx.fill();
  roundedRect(ctx, SHEET.left, SHEET.top, SHEET.width, SHEET.height, 16);
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#eef6fb'); ice.addColorStop(0.5, '#dcecf6'); ice.addColorStop(1, '#cfe4f2');
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.clip();
  // Painted-under-ice club sponsors, original to this rink.
  ctx.fillStyle = 'rgba(38,92,138,0.13)';
  ctx.font = `700 30px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('NORTHLIGHT TEA', 660, SHEET.top + 52);
  ctx.fillText('PEBBLE & PINE OUTFITTERS', 560, SHEET.bottom - 34);
  ctx.font = `700 22px ${DISPLAY_FONT}`;
  ctx.fillStyle = 'rgba(38,92,138,0.10)';
  ctx.fillText('AURORA CURLING CLUB · EST. 1962', 262, SHEET.top + 52);
  // Pebble and skate scratches.
  for (const d of PEBBLE) {
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${d.a + 0.12})`; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(120,160,190,0.16)';
  ctx.lineWidth = 1;
  for (const d of SCRATCHES) {
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 26 + d.r * 18, d.y + (d.a - 0.1) * 40); ctx.stroke();
  }
  drawHouse(ctx);
  drawSheetLines(ctx);
  ctx.restore();
}

function drawHouse(ctx) {
  const cx = MARKS.teeX, cy = SHEET.centreY;
  const rings = [
    [MARKS.houseRadius, '#2b6cb0'], [MARKS.ring8, '#f4f9fc'],
    [MARKS.ring4, '#c53030'], [MARKS.button, '#f4f9fc'],
  ];
  for (const [r, colour] of rings) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = colour; ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#1a365d'; ctx.fill();
}

function drawSheetLines(ctx) {
  const cy = SHEET.centreY;
  ctx.lineWidth = 3;
  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(43,108,176,0.55)';
  ctx.beginPath(); ctx.moveTo(SHEET.left, cy); ctx.lineTo(SHEET.right, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(MARKS.teeX, SHEET.top); ctx.lineTo(MARKS.teeX, SHEET.bottom); ctx.stroke();
  // Hog lines, wide and red, and the back line.
  ctx.fillStyle = 'rgba(197,48,48,0.75)';
  ctx.fillRect(MARKS.nearHogX - 5, SHEET.top, 10, SHEET.height);
  ctx.fillRect(MARKS.backLineX - 3, SHEET.top, 6, SHEET.height);
  ctx.fillStyle = 'rgba(90,40,40,0.8)';
  ctx.font = `700 15px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(MARKS.nearHogX, SHEET.top + 66); ctx.rotate(-Math.PI / 2);
  ctx.fillText('HOG LINE', 0, 5); ctx.restore();
  ctx.save();
  ctx.translate(MARKS.backLineX, SHEET.bottom - 60); ctx.rotate(-Math.PI / 2);
  ctx.fillText('BACK LINE', 0, 5); ctx.restore();
  // The hack: two footholds the thrower pushes from.
  ctx.fillStyle = '#33475c';
  roundedRect(ctx, MARKS.hackX - 34, cy - 30, 30, 16, 5); ctx.fill();
  roundedRect(ctx, MARKS.hackX - 34, cy + 14, 30, 16, 5); ctx.fill();
  ctx.fillStyle = 'rgba(51,71,92,0.85)';
  ctx.font = `700 14px ${DISPLAY_FONT}`;
  ctx.fillText('HACK', MARKS.hackX - 19, cy + 58);
  ctx.fillText('HOUSE', MARKS.teeX, SHEET.top + 26);
}

export function drawBrushTrail(ctx, trail) {
  for (const p of trail) {
    const a = Math.max(0, p.life) * 0.22;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 30, 11, p.angle, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(150,205,240,${a})`;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 18, 5, p.angle, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${a * 0.8})`;
    ctx.fill();
  }
}

export function drawStone(ctx, stone, isShot, pulse) {
  if (stone.out) return;
  const team = TEAMS[stone.team];
  const { x, y } = stone;
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, STONE.radius, STONE.radius * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,60,90,0.30)'; ctx.fill();
  const body = ctx.createRadialGradient(x - 5, y - 6, 3, x, y, STONE.radius + 2);
  body.addColorStop(0, '#9fb2c1'); body.addColorStop(0.55, '#5d7183'); body.addColorStop(1, '#37485a');
  ctx.beginPath(); ctx.arc(x, y, STONE.radius, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(18,34,50,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
  // Running band and polished top.
  ctx.beginPath(); ctx.arc(x, y, STONE.radius - 3.4, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(230,242,250,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 8.6, 0, Math.PI * 2);
  ctx.fillStyle = '#7e93a6'; ctx.fill();
  // Team handle, rotating with the stone's turn.
  ctx.save();
  ctx.translate(x, y); ctx.rotate(stone.handleAngle);
  ctx.fillStyle = team.dark;
  roundedRect(ctx, -8.5, -3.4, 17, 6.8, 3.4); ctx.fill();
  ctx.fillStyle = team.handle;
  roundedRect(ctx, -8.5, -3.4, 17, 4.4, 2.2); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.fillRect(-8.5, -3.4, 17, 1.6);
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = '#e8f2f9'; ctx.fill();
  if (isShot) {
    ctx.beginPath();
    ctx.arc(x, y, STONE.radius + 5 + Math.sin(pulse * 4) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,196,0,0.95)'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = '#8a6100';
    ctx.font = `800 13px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SHOT', x, y - STONE.radius - 11);
  }
}

export function drawAimAndBroom(ctx, state) {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  const cy = SHEET.centreY;
  const team = TEAMS[state.currentTeam];
  // The skip's broom: where the thrower is aiming.
  const broomDist = 880;
  const bx = MARKS.hackX + Math.cos(state.aimAngle) * broomDist;
  const by = cy + Math.sin(state.aimAngle) * broomDist;
  ctx.save();
  ctx.setLineDash([9, 9]);
  ctx.strokeStyle = 'rgba(26,54,93,0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(MARKS.hackX + 16, cy); ctx.lineTo(bx, by); ctx.stroke();
  // Predicted curl, fading as it bends away from the broom line.
  ctx.setLineDash([3, 8]);
  ctx.strokeStyle = team.handle;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const px = MARKS.hackX + 16 + (bx - MARKS.hackX - 16) * t;
    const py = cy + (by - cy) * t + state.turn * 52 * t * t * t;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
  // Broom head at the target.
  ctx.save();
  ctx.translate(bx, by); ctx.rotate(state.aimAngle);
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(0, -2.5, 52, 5);
  ctx.fillStyle = team.handle;
  roundedRect(ctx, -7, -17, 14, 34, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = -13; i <= 13; i += 6.5) ctx.fillRect(-7, i, 14, 2.4);
  ctx.restore();
  ctx.fillStyle = '#1a365d';
  ctx.font = `800 15px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(state.turn > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶', bx, by - 30);
}

export function drawSweepers(ctx, state) {
  const stone = state.runningStone;
  if (!stone || stone.out || state.phase !== 'running') return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 8) return;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const team = TEAMS[stone.team];
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 34 - uy * side * 20;
    const by = stone.y + uy * 34 + ux * side * 20;
    const scrub = state.sweeping ? Math.sin(state.time * 26 + side) * 9 : 0;
    ctx.save();
    ctx.translate(bx + ux * scrub, by + uy * scrub);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(-4, -2.2, 44, 4.4);
    ctx.fillStyle = state.sweeping ? team.handle : '#5d7183';
    roundedRect(ctx, -9, -15, 15, 30, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = -11; i <= 11; i += 5.5) ctx.fillRect(-9, i, 15, 2.2);
    ctx.restore();
  }
  if (state.sweeping) {
    ctx.fillStyle = '#14532d';
    ctx.font = `900 21px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SWEEP! HARD!', stone.x, stone.y - 44);
  }
}

export function drawScoreboard(ctx, state) {
  const m = state.match;
  ctx.save();
  roundedRect(ctx, 40, 14, VIEW.width - 80, 88, 16);
  ctx.fillStyle = 'rgba(8,24,40,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(125,211,252,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e0f2fe';
  ctx.font = `900 30px ${DISPLAY_FONT}`;
  ctx.fillText('HAMMER & HOUSE', 62, 50);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = '#93c5d8';
  ctx.fillText(state.mode === 'ai' ? `You (Ruby) vs AI skip · ${state.difficultyLabel}` : 'Two players, one sheet', 62, 76);
  // End-by-end grid, in the sport's own spirit.
  const gx = 452, gy = 24, cell = 44, rowH = 27;
  ctx.font = `800 14px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  for (let e = 0; e < Math.max(m.totalEnds, m.endScores.length); e++) {
    ctx.fillStyle = e + 1 === m.end && !m.finished ? '#fbbf24' : '#7dd3fc';
    ctx.fillText(String(e + 1), gx + e * cell + cell / 2, gy + 13);
  }
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('TOTAL', gx + Math.max(m.totalEnds, m.endScores.length) * cell + 34, gy + 13);
  TEAMS.forEach((team, t) => {
    const y = gy + 22 + t * rowH;
    ctx.textAlign = 'left';
    ctx.fillStyle = team.handle;
    ctx.beginPath(); ctx.arc(gx - 62, y + 12, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 17px ${DISPLAY_FONT}`;
    ctx.fillText(team.short, gx - 46, y + 18);
    ctx.textAlign = 'center';
    for (let e = 0; e < Math.max(m.totalEnds, m.endScores.length); e++) {
      const x = gx + e * cell;
      ctx.strokeStyle = 'rgba(125,211,252,0.30)';
      ctx.strokeRect(x + 2, y, cell - 4, rowH - 3);
      const score = m.endScores[e];
      if (score && score.team === t && score.points > 0) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = `900 18px ${DISPLAY_FONT}`;
        ctx.fillText(String(score.points), x + cell / 2, y + 19);
      } else if (score) {
        ctx.fillStyle = '#5b7d94';
        ctx.font = `700 15px ${DISPLAY_FONT}`;
        ctx.fillText('·', x + cell / 2, y + 19);
      }
    }
    const tx = gx + Math.max(m.totalEnds, m.endScores.length) * cell + 34;
    ctx.fillStyle = team.light;
    ctx.font = `900 26px ${DISPLAY_FONT}`;
    ctx.fillText(String(m.totals[t]), tx, y + 21);
  });
  // Hammer marker, drawn clear of the team names.
  if (!m.finished) {
    const y = gy + 22 + m.hammer * rowH;
    ctx.fillStyle = '#fbbf24';
    ctx.font = `900 15px ${DISPLAY_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('🔨', gx - 78, y + 19);
  }
  // End, hammer and counting stones, big enough to read at a glance.
  const rx = VIEW.width - 66;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f0f9ff';
  ctx.font = `900 30px ${DISPLAY_FONT}`;
  ctx.fillText(m.finished ? 'MATCH OVER' : `END ${m.end} / ${m.totalEnds}`, rx, 50);
  ctx.fillStyle = '#fbbf24';
  ctx.font = `900 21px ${DISPLAY_FONT}`;
  if (!m.finished) ctx.fillText(`🔨 HAMMER: ${TEAMS[m.hammer].name}`, rx, 78);
  ctx.restore();
}

export function drawStonesRemaining(ctx, state) {
  const y = SHEET.bottom + 30;
  TEAMS.forEach((team, t) => {
    const thrown = state.stones.filter(s => s.team === t).length;
    const x0 = t === 0 ? 56 : VIEW.width - 56 - MATCH.stonesPerEnd * 30;
    ctx.fillStyle = '#bae6fd';
    ctx.font = `800 14px ${DISPLAY_FONT}`;
    ctx.textAlign = t === 0 ? 'left' : 'right';
    ctx.fillText(`${team.name} STONES`, t === 0 ? x0 : x0 + MATCH.stonesPerEnd * 30, y - 12);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const x = x0 + i * 30 + 12;
      ctx.beginPath(); ctx.arc(x, y + 8, 11, 0, Math.PI * 2);
      ctx.fillStyle = i < thrown ? 'rgba(100,130,155,0.35)' : '#5d7183';
      ctx.fill();
      ctx.beginPath(); ctx.arc(x, y + 8, 6.4, 0, Math.PI * 2);
      ctx.fillStyle = i < thrown ? 'rgba(100,130,155,0.30)' : team.handle;
      ctx.fill();
    }
  });
}

export function drawWeightMeter(ctx, state) {
  const x = 430, y = SHEET.bottom + 22, w = 420, h = 20;
  ctx.fillStyle = '#bae6fd';
  ctx.font = `800 14px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  const call = weightCallFor(state.weight);
  ctx.fillText(state.phase === 'charge' ? `WEIGHT: ${call}` : 'HOLD SPACE / MOUSE TO CHARGE WEIGHT', x + w / 2, y - 6);
  roundedRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = 'rgba(8,24,40,0.85)'; ctx.fill();
  ctx.strokeStyle = 'rgba(125,211,252,0.5)'; ctx.stroke();
  const frac = (state.weight - 185) / (575 - 185);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#38bdf8'); grad.addColorStop(0.45, '#4ade80');
  grad.addColorStop(0.75, '#fbbf24'); grad.addColorStop(1, '#ef4444');
  roundedRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * frac), h - 4, 7);
  ctx.fillStyle = grad; ctx.fill();
  ctx.font = `700 11px ${DISPLAY_FONT}`;
  WEIGHT_CALLS.forEach((c, i) => {
    const cx = x + ((c.speed - 185) / 390) * w;
    ctx.fillStyle = 'rgba(224,242,254,0.9)';
    ctx.fillRect(cx, y + h + 2, 1.6, 6);
    if (['GUARD','DRAW','HIT','PEEL'].includes(c.name)) ctx.fillText(c.name, cx, y + h + 20);
  });
}

export function weightCallFor(weight) {
  let best = WEIGHT_CALLS[0];
  for (const c of WEIGHT_CALLS) if (Math.abs(c.speed - weight) < Math.abs(best.speed - weight)) best = c;
  return best.name;
}

export function drawMessageBar(ctx, state) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0f9ff';
  ctx.font = `900 27px ${DISPLAY_FONT}`;
  ctx.fillText(state.message, VIEW.width / 2, SHEET.bottom + 94);
  ctx.fillStyle = '#93c5d8';
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(state.subMessage, VIEW.width / 2, SHEET.bottom + 116);
}

export function drawCountingGlow(ctx, state) {
  if (state.phase !== 'aim' && state.phase !== 'between') return;
  const result = scoreEnd(state.stones);
  for (const s of result.counting) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, STONE.radius + 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(74,222,128,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawOverlayPanel(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(4,16,28,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 760, h = 120 + lines.length * 34;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  roundedRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = 'rgba(10,32,52,0.97)'; ctx.fill();
  ctx.strokeStyle = 'rgba(125,211,252,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0f9ff';
  ctx.font = `900 46px ${DISPLAY_FONT}`;
  ctx.fillText(title, VIEW.width / 2, y + 66);
  ctx.font = `600 21px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillStyle = line.startsWith('—') ? '#fbbf24' : '#dbeafe';
    ctx.fillText(line, VIEW.width / 2, y + 116 + i * 34);
  });
  if (footer) {
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `800 19px ${DISPLAY_FONT}`;
    ctx.fillText(footer, VIEW.width / 2, y + h - 26);
  }
}

export function houseSummary(stones) {
  const shot = shotStone(stones);
  if (!shot) return 'House is empty';
  const result = scoreEnd(stones);
  const d = Math.round(distanceToButton(shot));
  return `${TEAMS[shot.team].name} shot stone · ${d} from button · counting ${result.points}`;
}
