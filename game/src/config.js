// Sheet geometry, teams and tuning for Hammer & House curling.
// The whole sheet is always on screen, seen from above: hack on the
// left, house on the right, scoreboard across the top.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 56, right: 1224, top: 118, bottom: 596,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get centreY() { return (this.top + this.bottom) / 2; },
};

// Real markings, compressed along the sheet so a draw takes seconds.
export const MARKS = {
  hackX: 132,          // delivery hack
  nearHogX: 470,       // stone must fully cross this to stay in play
  teeX: 1018,          // centre of the house (the button)
  backLineX: 1196,     // stone fully past this is out
  houseRadius: 148,    // 12-foot ring
  ring8: 99, ring4: 50, button: 17,
};

export const STONE = { radius: 14, restitution: 0.93 };

export const TEAMS = [
  { id: 0, name: 'RUBY', short: 'RBY', handle: '#d92b3a', dark: '#8f1622', light: '#ff7a86' },
  { id: 1, name: 'AMBER', short: 'AMB', handle: '#f2a007', dark: '#9a6403', light: '#ffd166' },
];

export const MATCH = {
  endsChoices: [4, 6, 8],
  defaultEnds: 6,
  stonesPerEnd: 8,     // per team, as in the real game
  freeGuardStones: 5,  // five-stone rule: early guards cannot be removed
};

export const PHYSICS = {
  friction: 54,        // px/s^2 of ice friction on a resting line
  sweptFriction: 0.88, // sweeping cuts friction to about half
  sweptCurl: 0.5,     // and straightens the curl out
  curlStrength: 2600,   // lateral bend grows as the stone slows
  spinDecay: 0.055,    // handle rotation bleeds off slowly
  stopSpeed: 4.5,      // below this a stone is at rest
  minWeight: 185,      // softest delivery, px/s
  maxWeight: 575,      // peel weight
};

// Weight calls a skip would shout, mapped to delivery speed.
export const WEIGHT_CALLS = [
  { name: 'GUARD', speed: 262 },
  { name: 'DRAW', speed: 306 },
  { name: 'TEE', speed: 314 },
  { name: 'BOARD', speed: 332 },
  { name: 'HIT', speed: 438 },
  { name: 'PEEL', speed: 528 },
];

export const DIFFICULTY = {
  rookie: { label: 'ROOKIE', aimError: 0.016, weightError: 26, candidates: 26 },
  club: { label: 'CLUB', aimError: 0.008, weightError: 14, candidates: 64 },
  pro: { label: 'PRO SKIP', aimError: 0.0035, weightError: 7, candidates: 130 },
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
export const DISPLAY_FONT = '"Avenir Next Condensed", "Arial Narrow", "Segoe UI", sans-serif';
