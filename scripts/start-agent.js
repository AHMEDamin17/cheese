/**
 * Cross-platform launcher for the Python LiveKit voice-tutor agent.
 *
 * Spawns the project's virtualenv Python so the user doesn't have to activate
 * it manually. Designed to be safe under `concurrently`:
 *   - no `shell: true` (avoids cmd.exe path-quoting issues when the repo lives
 *     in a directory whose path contains spaces)
 *   - pins cwd to the repo root regardless of where it's invoked from
 *   - pre-flights the venv so a missing install is reported clearly
 *   - forwards SIGINT/SIGTERM so Ctrl+C doesn't orphan the Python worker
 *   - propagates the child's exit code so CI/`npm run` reports failure
 */
const { spawn } = require('child_process');
const os = require('os');
const path = require('path');
const fs = require('fs');

const repoRoot = path.resolve(__dirname, '..');
const isWindows = os.platform() === 'win32';
const pythonExecutable = isWindows
  ? path.join(repoRoot, '.venv', 'Scripts', 'python.exe')
  : path.join(repoRoot, '.venv', 'bin', 'python');

if (!fs.existsSync(pythonExecutable)) {
  console.error('Virtual environment not found at:', pythonExecutable);
  console.error('');
  console.error('Create it first, for example:');
  console.error('  python -m venv .venv');
  if (isWindows) {
    console.error('  .venv\\Scripts\\python.exe -m pip install -r agent/requirements.txt');
  } else {
    console.error('  .venv/bin/python -m pip install -r agent/requirements.txt');
  }
  process.exit(1);
}

console.log(`Starting Python agent using: ${pythonExecutable}`);

// No `shell: true` — the executable path and the script argument are passed
// directly, which avoids Windows cmd.exe splitting an unquoted path on spaces.
const child = spawn(pythonExecutable, ['agent/agent.py', 'dev'], {
  cwd: repoRoot,
  stdio: 'inherit',
});

// Relay common termination signals to the Python child so a Ctrl+C under
// `concurrently` shuts the worker down cleanly instead of orphaning it.
function forwardSignal(signal) {
  if (typeof child.kill === 'function') {
    try {
      child.kill(signal);
    } catch {
      /* best-effort */
    }
  }
}
process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('error', (err) => {
  console.error('Failed to start the python agent.');
  console.error('Ensure that the virtual environment (.venv) is created and activated.');
  console.error(err);
  process.exit(1);
});

// Propagate the child's exit code so launch failures surface to the caller.
child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
