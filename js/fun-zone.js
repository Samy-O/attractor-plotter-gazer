// Runs batches of Lyapunov exponents in a Web Worker (fun-worker.js). If the browser cannot start the worker,
// the same work runs on the main thread in short chunks, so the page stays responsive either way.
import {SYSTEMS} from './systems.js';
import {lyapunov} from './integrate.js';

let worker = null, seq = 0;          // null: not tried yet; false: unavailable
const waiting = new Map();           // id -> {resolve, key, points}

function getWorker() {
  if (worker !== null) return worker;
  try {
    worker = new Worker(new URL('./fun-worker.js', import.meta.url), {type: 'module'});
    worker.onmessage = e => { const w = waiting.get(e.data.id); waiting.delete(e.data.id); if (w) w.resolve(e.data.out); };
    worker.onerror = () => {         // e.g. module workers unsupported: finish everything on the main thread
      worker = false;
      for (const [id, w] of waiting) { waiting.delete(id); onMainThread(w.key, w.points).then(w.resolve); }
    };
  } catch (e) {
    worker = false;
  }
  return worker;
}

function onMainThread(key, points) {
  const sys = SYSTEMS[key], out = new Float32Array(points.length);
  return new Promise(res => {
    let i = 0;
    const chunk = () => {
      const t0 = performance.now();
      for (; i < points.length && performance.now() - t0 < 25; i++) out[i] = points[i] ? lyapunov(sys, points[i]) : NaN;
      if (i < points.length) setTimeout(chunk, 0); else res(out);
    };
    setTimeout(chunk, 0);
  });
}

/* Largest Lyapunov exponent of system `key` for each parameter set in `points` (null entries are skipped).
   Resolves to a Float32Array: NaN where skipped, -1 where the path diverged. */
export function lyapunovMany(key, points) {
  const w = getWorker();
  if (!w) return onMainThread(key, points);
  return new Promise(resolve => {
    const id = ++seq;
    waiting.set(id, {resolve, key, points});
    w.postMessage({id, key, points});
  });
}
