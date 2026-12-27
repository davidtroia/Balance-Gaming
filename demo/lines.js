// What the message bar says, in the voice of someone standing on the
// neutral ground on parade day. Each moment has a handful of lines so the
// game doesn't repeat itself spin after spin. {win} is the amount won.
// Keep it friendly and clean: no slogans owned by anyone else, and never a
// hint that a win is due.

const LINES = {
  spin: [
    'Here comes the parade',
    'Throw me something, mister!',
    'Krewe is rolling down St. Charles',
    'Hands up, here come the throws',
    'Floats are turning onto Canal',
    'Laissez les bons temps rouler',
    'The band is stepping off on Napoleon',
    'Second line coming through',
    'Ladders up on the neutral ground',
    'Flambeaux lighting the way',
  ],
  smallWin: [
    'A little lagniappe · {win}',
    'Caught one · {win}',
    'Beads in hand · {win}',
    'Off the float and into your hands · {win}',
  ],
  win: [
    'Nice catch · {win}',
    'Right off the top of the float · {win}',
    'Now that is a throw · {win}',
    'The krewe likes you · {win}',
  ],
  total: [
    'Total haul · {win}',
    'Bag it up · {win}',
    'What a parade · {win}',
  ],
  noWin: [
    'Missed that throw · next float is coming',
    'Plenty more floats behind this one',
    'Keep those hands up',
    'The parade rolls on',
    'Brass band is still marching',
  ],
  respin: [
    'Doubloons in the air…',
    'Here come the doubloons…',
    'Hands up for doubloons…',
  ],
};

const last = {};
// A line for this moment, never the same one twice in a row.
export function line(moment, vars = {}) {
  const pool = LINES[moment];
  let i = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && i === last[moment]) i = (i + 1) % pool.length;
  last[moment] = i;
  return pool[i].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
