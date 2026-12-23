// ECONOMY E-2. Index = goods.
import type { ShelfDef } from './schema.ts';

export const SHELVES: ShelfDef[] = [
  { from: 'X:0', v: 1.11, p: 4, r: 1.58, s: 0.22 },
  { from: 'T:0', v: 1.12, p: 28, r: 1.99, s: 0.24 },
  { from: 'T:1', v: 1.26, p: 65, r: 6.35, s: 0.26 },
  { from: 'T:2', v: 1.48, p: 2300, r: 62, s: 0.28 },
  { from: 'T:3', v: 1.6, p: 4.9e5, r: 684, s: 0.3 },
  { from: 'T:4', v: 1.75, p: 5.7e10, r: 26200, s: 0.32 },
  { from: 'T:5', v: 1.95, p: 1.1e17, r: 5.56e6, s: 0.34 },
  { from: 'H:1', v: 2.2, p: 2.2e31, r: 6.07e9, s: 0.36 },
  { from: 'E:1', v: 2.3, p: 1e41, r: 1.14e12, s: 0.38 },
  { from: 'E:2', v: 2.4, p: 1e52, r: 1.21e14, s: 0.4 },
  { from: 'E:3', v: 2.6, p: 1e64, r: 1.95e17, s: 0.42 },
  { from: 'E:4', v: 2.8, p: 1e78, r: 1.96e21, s: 0.44 },
];
