import { readFile } from 'node:fs/promises';
import { compileOrder } from '../src/print.mjs';
import { firstOrder, generateOrder } from '../src/orders.mjs';
import { analyzeProof } from '../src/proof-solver.mjs';

const arg = process.argv[2];
const data = arg === '--seed'
  ? generateOrder(Number(process.argv[3]))
  : arg ? JSON.parse(await readFile(arg, 'utf8')) : firstOrder;
if (!data) throw new Error('No proof was generated.');
const order = compileOrder(data);
const { proofs, ambiguousLines, unique } = analyzeProof(order);
const route = proofs[0]?.route ?? null;
console.log(JSON.stringify({ shortestWalk: route?.length ?? null, unique, ambiguousLines, route }, null, 2));
if (!unique) process.exitCode = 1;
