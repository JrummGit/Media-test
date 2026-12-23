// Spreads jobs over CPU cores: the script re-runs itself as workers.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
export async function parallel(url, jobs, fn) {
  if (!isMainThread) { parentPort.on('message', (i) => parentPort.postMessage([i, fn(workerData[i])])); return null; }
  const out = [], n = Math.min(jobs.length, availableParallelism()); let next = 0;
  await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(url), { workerData: jobs, argv: process.argv.slice(2) }), more = () => (next < jobs.length ? w.postMessage(next++) : (w.terminate(), ok()));
    w.on('message', ([i, r]) => { out[i] = r; more(); }); w.on('error', no); more();
  })));
  return out;
}
