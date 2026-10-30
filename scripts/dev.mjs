import { spawn } from 'node:child_process';

const children = [];

function run(script) {
  const child = spawn('npm', ['run', script], {
    stdio: 'inherit',
    shell: true,
    env: process.env,
  });
  children.push(child);
  child.on('exit', (code) => {
    if (code !== 0) {
      shutdown(code ?? 1);
    }
  });
  return child;
}

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

run('dev:api');
run('dev:web');
