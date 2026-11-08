import { inventories } from './inventories.mjs';

// Node22 custom reporter consumes the documented async TestsStream, NOT Vitest JSON.
// Project only fixed title/status/plan fields; no diagnostic/error/header/body payloads.
// Unknown test names are replaced, not reflected into uploaded evidence.
export default async function* reporter(source) {
  for await (const { type, data } of source) {
    if (type === 'test:pass' || type === 'test:fail') {
      yield JSON.stringify({ type, name: inventories['c3-vite-proxy'].includes(data.name) ? data.name : 'UNEXPECTED_TEST',
        nesting: data.nesting, skip: data.skip !== undefined && data.skip !== false,
        todo: data.todo !== undefined && data.todo !== false }) + '\n';
    } else if (type === 'test:plan') {
      yield JSON.stringify({ type, count: data.count, nesting: data.nesting }) + '\n';
    }
  }
  yield JSON.stringify({ type: 'reporter:end' }) + '\n';
}
