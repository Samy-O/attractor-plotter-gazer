// Web Worker: computes largest Lyapunov exponents off the main thread, so fun-zone scans never stall the page.
// Message in: {id, key, points}, points being parameter sets ({k: value}) or null to skip.
// Message out: {id, out}, out a Float32Array with one exponent per point (NaN where skipped, -1 where the path diverged).
import {SYSTEMS} from './systems.js';
import {lyapunov} from './integrate.js';

self.onmessage = e => {
  const {id, key, points} = e.data, sys = SYSTEMS[key], out = new Float32Array(points.length);
  points.forEach((P, i) => { out[i] = P ? lyapunov(sys, P) : NaN; });
  self.postMessage({id, out}, [out.buffer]);
};
