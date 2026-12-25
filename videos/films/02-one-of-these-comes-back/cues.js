// Every time in the film, in seconds. The pictures (film.html), the simulations (simulate.mjs) and the sound (sound.py) all read this one list.
export const FPS = 60, END = 76.8;

// The voice: when each line of lines.txt starts. Lengths come from the voice itself (timings.json).
export const VOICE = {
  v1: 0.30, v2: 3.20, v3: 4.85, v4: 6.35, v5: 9.30, v6: 13.80, v7: 17.00, v8: 20.05, v9: 30.60, v10: 32.15, v11: 34.35, v12: 38.30, v13: 41.50, v14: 44.35, v15: 48.10,
  v16: 49.20, v17: 51.70, v18: 53.50, v19: 57.50, v20: 60.40, v21: 62.85, v22: 63.95, v23: 65.80, v24: 68.65, v25: 72.15
};

export const T = {
  // 1  one egg, the whole frame
  whole: 2.70, burst: 3.05,
  // 2, 3  two boxes
  two: 4.70, twoBurst: 5.30, labelsGo: 9.10, stop: 13.60, hairs: 13.65, swing: 15.20,
  // 4  the smallest move there is
  zoom: 16.85, clicks: [16.85, 17.60, 18.10, 18.60, 19.10, 19.60, 20.20], moved: 21.60,
  // 5, 6  the bet and its answer
  bet: 22.60, sandIn: 23.60, rewind: 24.20, rightEar: 29.15, home: 30.20,
  // 7  the wall
  wall: 34.05, wallStill: 34.95, notToScale: 36.00,
  // 8  today and tomorrow
  drop: 37.75, today: 38.15, breaks: 38.45, broken: 38.81, tomorrow: 38.85, tomorrowRuns: 39.20, tomorrowEnds: 41.10, tomorrowMessier: 40.70,
  // 9  yesterday: the turn
  yesterday: 41.35, yesterdayRuns: 44.90, yesterdayEnds: 46.80, yesterdayMessier: 46.80, hush: 46.95, wasnt: 48.10, struck: 48.30, trueStarts: 49.25, trueEnds: 50.25,
  // 10  the beginning
  line: 51.40, climb: 51.80, arrive: 55.40, droneCut: 59.77,
  // 11, 12  the site
  site: 60.15, siteFull: 60.75, letGo: 62.90, stopped: 65.15, nudge: 66.05, result: 68.30, address: 72.15, count: 74.90
};

// Captions: [from, to, first line, second line, when the second line is spoken if it is a sentence of its own]. The place is given by the shot.
export const CAPTIONS = [
  [4.85, 6.25, 'Same egg, twice.'],
  [6.35, 9.10, 'One of these is coming back.', 'Pick one.', 8.06],
  [9.30, 13.70, 'The laws behind everyday matter', 'run just as well in reverse.'],
  [13.80, 16.85, 'So turn every grain around,', 'and it goes home.'],
  [17.00, 19.95, 'But in one box,', 'one grain has been moved.'],
  [20.05, 22.60, 'By a sixty-seven-millionth', 'of the width.'],
  [30.60, 32.05, 'Every grain home.'],
  [32.15, 34.05, 'With one grain moved,', 'none.'],
  [34.35, 37.75, 'There are vastly more ways', 'to be scrambled than whole.'],
  [38.30, 41.30, 'So tomorrow should be', 'messier than today.'],
  [41.50, 44.25, 'But the count works', 'just as well in reverse.'],
  [44.35, 48.10, 'So yesterday should have been', 'messier than today.'],
  [48.10, 49.12, 'It wasn’t.'],
  [49.20, 51.60, 'Yesterday,', 'there was an egg.'],
  [51.70, 53.40, 'So where did', 'the order come from?'],
  [53.50, 57.40, 'The usual answer is to assume', 'the universe began with it.'],
  [57.50, 60.15, 'No accepted theory', 'says why it did.'],
  [60.40, 62.75, 'This box is on the', 'Map of the Unknown.'],
  [62.85, 63.85, 'Let it go.'],
  [63.95, 65.70, 'Wait until it stops.'],
  [65.80, 68.30, 'Nudge one.'],
  [68.65, 72.05, 'Twenty-three make it back.', 'No better than chance.', 70.23],
  [72.15, 76.80, 'First go, you will get', 'twenty-three as well.']
];

// The simulated runs: from second a to second b the count of steps away from the whole egg goes from p to q, evenly. Between two runs everything stands still.
export const RUNS = {
  big: [[0, T.whole, 360, 0], [T.burst, T.two, 0, -297]],                // one run that never turns round: in, through the whole egg, and out again
  out: [[T.twoBurst, T.stop, 0, 1600]],                                  // both boxes of shots 2 and 3
  back: [[T.rewind, T.home, 1600, 0]],                                   // both boxes of shot 5, computed separately
  breaks: [[T.breaks, T.broken, 0, 60]],
  tomorrow: [[T.tomorrowRuns, T.tomorrowEnds, 60, 380]],
  counted: [[T.yesterdayRuns, T.yesterdayEnds, 60, -260]],               // yesterday as the count has it
  real: [[T.trueStarts, T.trueEnds, 60, 0]]                              // yesterday as it was
};
export const frame = (s) => Math.round(s * FPS);
/** Steps away from the whole egg at film frame f. */
export function steps(run, f) {
  let v = run[0][2];
  for (const [a, b, p, q] of run) { const A = frame(a), B = frame(b); if (f >= B) v = q; else if (f > A) v = p + (q - p) * (f - A) / (B - A); }
  return v;
}
