// What the pictures, the filming and the checks of film 10 agree on: times, camera, and where each light is in the frame.
// Works in Node and in the page. Everything is in frame pixels (1080 x 1920) and seconds.
export const FPS = 30, FRAMES = 1800;
export const X0 = 540, TOP = -10, FOOT = 1700;                    // the string: straight down the middle, fast at both ends
export const LIFT = 500, WATER = 634;                             // how far the picture is lifted in the turn; where the water line is when it is not

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);          // starts and stops without a jolt
const ramp = (t, a, b) => ease(clamp((t - a) / (b - a)));

/** How far the picture is lifted at time t. */
export const up = (t) => LIFT * (1 - ramp(t, 41.6, 43.4) + ramp(t, 46.2, 47.85) - ramp(t, 50.8, 52.4));

/** Where the whale swims, as an angle from the camera's. The rest of the time it is kept behind the mountain. */
export const whale = (t) => t >= 27.4 && t <= 33.8 ? -0.5 + (t - 27.4) / 6.4 : 3.1;

/** Where a point of the map is in the frame, seen from camera angle th, with the picture lifted by `lift`. The camera is the site's own at u = 0.19. */
const T = Math.tan(20 * Math.PI / 180), R = 195.376, EYE = -15, n = Math.hypot(R, 9), fx = -R / n, fy = -9 / n;
export function at(pos, th, lift) {
  const a = Math.atan2(pos[2], pos[0]) - th, r = Math.hypot(pos[0], pos[2]), dx = r * Math.cos(a) - R, dy = pos[1] - EYE, k = 960 / T / (dx * fx + dy * fy);
  return [540 - r * Math.sin(a) * k, 960 - (dx * fy - dy * fx) * k - lift];
}

/** Whole frames: a note, a word or a light at `t` seconds belongs to this frame. */
export const frameOf = (t) => Math.round(t * FPS);

/** Every word on screen: from, to, style, lines. Styles are in film.js. */
export const WORDS = [
  [0, 3.1, 'hook', 'This note', 'is about', '2,375', 'years old.'],
  [3.24, 5.6, 'hook', 'This one', 'is 13.'],
  [5.8, 9.5, 'left', 'Low or high', 'is how long', 'nobody', 'has known.'],
  [9.7, 13.1, 'left', 'The rhythm', 'is only where', 'the lights sit.'],
  [13.3, 18, 'left', 'These two slide.', 'An answer has', 'been announced', 'and is being', 'checked.'],
  [30.96, 33.6, 'left', 'Flickering:', 'the evidence', 'itself is disputed.'],
  [33.7, 37.7, 'left', 'Hollow:', 'experts disagree', 'about whether', 'it is the right', 'question.'],
  [40.6, 43.2, 'left', 'We left', 'one note', 'out.'],
  [43.4, 46, 'sky', 'Nine have been answered.'],
  [46.2, 48.2, 'ask', 'Do atoms', 'really exist?'],
  [48.24, 51.2, 'told', 'This one', 'waited about', '2,350 years.'],
  [52, 55.4, 'sky', 'It took grains of resin', 'and a microscope.'],
  [55.6, 60, 'count', '66 to go.'],
  [55.8, 60, 'link', 'themapofunknown.vercel.app']
];

/** Names of lights: from, to, which light, lines. */
export const NAMES = [
  [0, 3.1, 'beginning', 'The Beginning'], [3.24, 5.6, 'hubble-tension', 'Hubble', 'Tension'], [7.92, 9.7, 'nature-of-time', 'The Nature', 'of Time'],
  [18.72, 20.44, 'dreams', 'Dreams'], [20.52, 22.6, 'sleep', 'Sleep'], [22.68, 24.76, 'ageing', 'Ageing'], [24.84, 26.56, 'are-we-alone', 'The Great', 'Silence'], [26.64, 28.4, 'eels', 'The Eel', 'Nursery'],
  [37.8, 40.2, 'cosmic-size', 'Size of the', 'Universe'], [40.32, 41.5, 'beginning', 'The Beginning'], [48.24, 50.6, 'atoms', 'Atoms']
];

/** Atoms: it leaves its pole, goes down the string's line, draws the string aside, lets it go on the note, and climbs back. */
export const ATOMS = { leaves: 46.08, down: 47.75, note: 1447 / 30, climbs: 50.6, home: 52.2, pull: 60, depth: 1438, pole: 92 };
/** The string's lower end: it is drawn up out of the water and comes down again after Atoms. */
export const STRING = { off: 41.2, gone: 42.4, back: 46.25, fast: 48, fades: [50.9, 51.9] };
