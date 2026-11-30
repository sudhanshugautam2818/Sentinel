import { spawn } from 'node:child_process';

const processes = [
  ['api', ['run', 'dev', '--prefix', 'server']],
  ['web', ['run', 'dev', '--prefix', 'web']],
].map(([name, args]) => {
  const child = spawn('npm', args, { stdio: 'inherit', env: process.env });
  child.on('error', (error) => {
    console.error(`[${name}] could not start: ${error.message}`);
    shutdown(1);
  });
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`[${name}] exited (${code ?? 'signal'}); stopping both services`);
      shutdown(code ?? 1);
    }
  });
  return child;
});

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  }
  process.exitCode = code;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
