const { spawn } = require('child_process');
const os = require('os');
const path = require('path');

const isWindows = os.platform() === 'win32';
const pythonExecutable = isWindows 
  ? path.join('.venv', 'Scripts', 'python.exe')
  : path.join('.venv', 'bin', 'python');

console.log(`Starting Python agent using: ${pythonExecutable}`);

const child = spawn(pythonExecutable, ['agent/agent.py', 'dev'], {
  stdio: 'inherit',
  shell: true
});

child.on('error', (err) => {
  console.error('Failed to start the python agent.');
  console.error('Ensure that the virtual environment (.venv) is created and activated.');
  console.error(err);
});
