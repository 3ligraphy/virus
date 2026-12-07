// Runs the no-protection baseline and the chosen settings off the main thread.
import { PRESETS, runFast, type Params } from './core';

self.onmessage = (e: MessageEvent<{ params: Params; seed: number }>) => {
  const { params, seed } = e.data;
  const base = runFast(PRESETS.none, seed, 90);
  const mine = runFast(params, seed, 90);
  (self as unknown as Worker).postMessage({ base, mine });
};
