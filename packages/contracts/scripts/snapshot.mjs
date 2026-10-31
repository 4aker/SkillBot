import { writeFile } from 'node:fs/promises';
import { contractSnapshot } from '../dist/index.js';
import { examples } from '../test/examples.mjs';
await writeFile(new URL('../snapshots/api-v1.json', import.meta.url), JSON.stringify(contractSnapshot(),null,2)+'\n');
await writeFile(new URL('../snapshots/examples-v1.json', import.meta.url), JSON.stringify(examples,null,2)+'\n');
