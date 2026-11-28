import { generateOrder } from './orders.mjs';

self.addEventListener('message', ({ data: { version, seed } }) => {
  const order = generateOrder(seed) ?? generateOrder(47);
  self.postMessage({ version, order });
});
