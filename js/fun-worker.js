// Web Worker: computes fun-zone measures off the main thread, so fun-zone scans never stall the page.
// Message in: {id, key, idx, points}, points being parameter sets ({k: value}) or null to skip, idx their positions in
// the whole scan. Message out: {id, idx, out}, out a Float32Array with one value per point (NaN where skipped, -1 where
// the path diverged). See funMeasure in integrate.js for what is measured.
import {SYSTEMS} from './systems.js';
import {funMeasure} from './integrate.js';

self.onmessage = e => {
  const {id, key, idx, points} = e.data, sys = SYSTEMS[key], out = new Float32Array(points.length);
  points.forEach((P, i) => { out[i] = P ? funMeasure(sys, P) : NaN; });
  self.postMessage({id, idx, out}, [out.buffer]);
};
