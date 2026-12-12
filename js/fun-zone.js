// Runs fun-zone scans in a small pool of Web Workers (fun-worker.js), one share of the points each. If the browser cannot
// start them, the same work runs on the main thread in short chunks, so the page stays responsive either way.
import {SYSTEMS} from './systems.js';
import {funMeasure} from './integrate.js';

// Leave a core for the page; 4 workers at most (more helps little on a scan of a few hundred points)
const POOL = Math.max(1, Math.min(4, (globalThis.navigator?.hardwareConcurrency || 2) - 1));
let workers = null, seq = 0;         // null: not tried yet; false: unavailable
const waiting = new Map();           // id -> {resolve, key, points, out, left}

function getWorkers() {
  if (workers !== null) return workers;
  try {
    workers = [];
    for (let i = 0; i < POOL; i++) {
      const w = new Worker(new URL('./fun-worker.js', import.meta.url), {type: 'module'});
      w.onmessage = e => {
        const job = waiting.get(e.data.id);
        if (!job) return;
        e.data.idx.forEach((k, i) => { job.out[k] = e.data.out[i]; });
        if (--job.left === 0) { waiting.delete(e.data.id); job.resolve(job.out); }
      };
      w.onerror = fallBack;
      workers.push(w);
    }
  } catch (e) {
    fallBack();
  }
  return workers;
}

function fallBack() {                // e.g. module workers unsupported: finish everything on the main thread
  if (workers) workers.forEach(w => w.terminate());
  workers = false;
  for (const [id, job] of waiting) { waiting.delete(id); onMainThread(job.key, job.points).then(job.resolve); }
}

function onMainThread(key, points) {
  const sys = SYSTEMS[key], out = new Float32Array(points.length);
  return new Promise(res => {
    let i = 0;
    const chunk = () => {
      const t0 = performance.now();
      for (; i < points.length && performance.now() - t0 < 25; i++) out[i] = points[i] ? funMeasure(sys, points[i]) : NaN;
      if (i < points.length) setTimeout(chunk, 0); else res(out);
    };
    setTimeout(chunk, 0);
  });
}

/* The fun-zone measure of system `key` (see funMeasure) for each parameter set in `points` (null entries are skipped).
   Resolves to a Float32Array: NaN where skipped, -1 where the path diverged. Points are dealt to the workers in turn,
   so each gets a mix of quick (diverging) and slow regions. */
export function measureMany(key, points) {
  const ws = getWorkers();
  if (!ws) return onMainThread(key, points);
  return new Promise(resolve => {
    const id = ++seq, k = ws.length;
    waiting.set(id, {resolve, key, points, out: new Float32Array(points.length), left: k});
    ws.forEach((w, j) => {
      const idx = [];
      for (let i = j; i < points.length; i += k) idx.push(i);
      w.postMessage({id, key, idx, points: idx.map(i => points[i])});
    });
  });
}
