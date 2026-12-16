// A link that holds a whole drawing: the settings, written after the # of the address. Pure, no DOM.
// The system's own settings (parameters, steps, view...) are always written, so that a link still draws the same thing
// after a system gets other defaults in systems.js. Of the rest, only what differs from the table below is written.
// Links are kept and shared, so THE NAMES AND DEFAULTS IN THIS TABLE MUST NEVER CHANGE, even when the app starts with
// other values: new settings can be added, with a default that draws what links without them drew.
// Numbers keep all their digits: the paths are chaotic, so a rounded parameter draws another tangle.
// What comes in from a link is checked, and dropped when it is not valid.
import {SYSTEMS, ENABLED_PAPERS} from './systems.js';
import {parseHex} from './color.js';

const num = (def, min, max) => ({def, read: s => { const v = s.trim() === '' ? NaN : Number(s); return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : undefined; }, write: String});
const int = (def, min, max) => { const n = num(def, min, max); return {...n, read: s => { const v = n.read(s); return v === undefined ? v : Math.round(v); }}; };
const yes = def => ({def, read: s => s === '1' ? true : s === '0' ? false : undefined, write: v => v ? '1' : '0'});
const one = (def, list) => ({def, read: s => list.includes(s) ? s : undefined, write: String});
const hex = def => ({def, read: s => parseHex(s) ?? undefined, write: v => v.slice(1)});

/* Settings that each system has its own values for: always in the link. Without them, the system's values are used. */
const OWN = {
  steps: int(null, 1000, 400000), dt: num(null, .0005, .1), skip: int(null, 0, 5000),
  spin: num(null, -180, 180), tilt: num(null, -180, 180), roll: num(null, -180, 180),
};
const FIELDS = {
  mode: one('gaze', ['gaze', 'plot']), seed: int(0, 0, 999), persp: num(0, 0, 1), paramView: one('pad', ['pad', 'sliders']),
  gazeZoom: num(1, .2, 8), rotSpeed: num(14, -60, 60), lineColor: hex('#a8dcff'), bgColor: hex('#0e1114'),
  stars: yes(false), starStep: num(20, 2, 400), starSize: num(2, .5, 6), starSeed: int(1, 0, 1e9),
  flow: yes(false), flowSpeed: num(10, .1, 100), flowT: num(0, 0, 1e9), shimmer: yes(false), shimSpeed: num(.5, .05, 3), shimT: num(0, 0, 1e9),
  part: yes(false), partN: int(20000, 1000, 60000), partShape: one('cube', ['cube', 'sphere']), partSpeed: num(1, .1, 5), partTrail: num(.7, 0, .95),
  paper: one('A4', ENABLED_PAPERS), orient: one('landscape', ['landscape', 'portrait']), margin: num(15, 0, 50),
  labelOn: yes(false), labelFont: one('plain', ['plain', 'block', 'hand']), labelSize: num(4, 2, 10),
  labelPos: one('bottom-left', ['bottom-left', 'bottom-center', 'bottom-right', 'top-left', 'top-center', 'top-right']),
  pen: num(.3, .1, 1.5), tol: num(.05, 0, .3), bgSvg: yes(false), speed: num(40, 1, 500), speedUp: num(150, 1, 1000), lift: num(.25, 0, 5),
};
const firstKeys = sys => sys.params.slice(0, 3).map(p => p.k).join(',');   // the parameters a label shows at first

/* autoRot: whether the view turns on its own. It is only written when off: otherwise whoever opens the link keeps their
   own setting, which is off for people who ask their system for reduced motion. */
export function writeLink(state, autoRot) {
  const sys = SYSTEMS[state.system], v = {...state, flowT: state.flow ? state.flowT : 0, shimT: state.shimmer ? state.shimT : 0};
  const out = ['system=' + state.system, ...sys.params.map(p => `p_${p.k}=${state.P[p.k]}`)];
  for (const [k, f] of Object.entries(OWN)) out.push(k + '=' + f.write(v[k]));
  for (const [k, f] of Object.entries(FIELDS)) { const s = f.write(v[k]); if (s !== f.write(f.def)) out.push(k + '=' + s); }
  if (state.labelKeys.join(',') !== firstKeys(sys)) out.push('labelKeys=' + state.labelKeys.join(','));
  if (!autoRot) out.push('autoRot=0');
  return out.join('&');
}

/* Returns {settings, autoRot}: settings to put on top of the state; autoRot: false, or null when the link leaves it open.
   Returns null when the text names no system of ours: there is nothing to draw then. */
export function readLink(text) {
  const given = new URLSearchParams(text.replace(/^#/, '')), key = given.get('system');
  if (!key || !Object.hasOwn(SYSTEMS, key)) return null;
  const sys = SYSTEMS[key], get = (k, f, def) => (given.has(k) ? f.read(given.get(k)) : undefined) ?? def;
  const settings = {system: key, P: {}};
  for (const p of sys.params) settings.P[p.k] = get('p_' + p.k, num(p.def, p.min, p.max), p.def);
  for (const [k, f] of Object.entries(OWN)) settings[k] = get(k, f, sys[k] ?? sys.view[k]);
  for (const [k, f] of Object.entries(FIELDS)) settings[k] = get(k, f, f.def);
  const ticked = (given.get('labelKeys') ?? firstKeys(sys)).split(',');
  settings.labelKeys = sys.params.map(p => p.k).filter(k => ticked.includes(k)).slice(0, 3);
  return {settings, autoRot: given.get('autoRot') === '0' ? false : null};
}
