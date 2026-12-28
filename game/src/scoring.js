// End scoring, hammer and match state: only the team with the stone
// closest to the button scores, one point per stone closer than the
// opponent's best. Blank ends keep the hammer where it is.
import { MATCH } from './config.js';
import { distanceToButton, inHouse } from './physics.js';

export function shotStone(stones) {
  let best = null;
  for (const s of stones) {
    if (s.out || !inHouse(s)) continue;
    if (!best || distanceToButton(s) < distanceToButton(best)) best = s;
  }
  return best;
}

export function scoreEnd(stones) {
  const shot = shotStone(stones);
  if (!shot) return { team: -1, points: 0, counting: [] };
  const opponentBest = Math.min(...stones
    .filter(s => !s.out && s.team !== shot.team && inHouse(s))
    .map(distanceToButton), Infinity);
  const counting = stones.filter(s =>
    !s.out && s.team === shot.team && inHouse(s) &&
    distanceToButton(s) < opponentBest);
  return { team: shot.team, points: counting.length, counting };
}

// Who throws first in an end: the team without the hammer.
export function throwingOrder(hammerTeam, stonesPerEnd = MATCH.stonesPerEnd) {
  const order = [];
  for (let i = 0; i < stonesPerEnd; i++) order.push(1 - hammerTeam, hammerTeam);
  return order;
}

export function nextHammer(hammerTeam, endResult) {
  if (endResult.points === 0) return hammerTeam; // blank end: hammer stays
  return 1 - endResult.team; // scored-on team takes the hammer
}

export function createMatch(totalEnds = MATCH.defaultEnds) {
  return {
    totalEnds, end: 1, hammer: 1, // Amber starts with hammer; Ruby throws first
    totals: [0, 0], endScores: [], finished: false, winner: -1,
  };
}

export function recordEnd(match, endResult) {
  match.endScores.push(endResult);
  if (endResult.points > 0) match.totals[endResult.team] += endResult.points;
  match.hammer = nextHammer(match.hammer, endResult);
  if (match.end >= match.totalEnds) {
    if (match.totals[0] === match.totals[1]) {
      match.totalEnds += 1; // extra end, hammer already settled above
      match.end += 1;
      return { extraEnd: true };
    }
    match.finished = true;
    match.winner = match.totals[0] > match.totals[1] ? 0 : 1;
    return { finished: true };
  }
  match.end += 1;
  return {};
}
