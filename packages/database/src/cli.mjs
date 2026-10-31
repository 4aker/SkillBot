import { pathToFileURL } from 'node:url';
import { connectDisposable, migrate } from './runner.mjs';

export async function main(args = process.argv.slice(2)) {
  if (args.length !== 1 || !['up','down','status'].includes(args[0])) throw new Error('Usage: npm run migrate --workspace @skillbot/database -- up|down|status');
  const client = await connectDisposable();
  try { console.log(`S0 migration: ${await migrate(client, args[0])}`); }
  finally { await client.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => { console.error('S0 migration refused/failed; no credentials displayed. Inspect sanitized CI test evidence.'); process.exitCode = 1; });
}
