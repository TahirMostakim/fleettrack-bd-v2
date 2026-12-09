#!/usr/bin/env node
/**
 * FleetTrack BD local/Codespaces demo launcher.
 * Starts real PostgreSQL, initializes schema and seed accounts, then runs API + Vite.
 * Never falls back to a fake login or browser-only database.
 */
import { spawnSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(root, 'api/.env');
const samplePath = resolve(root, 'api/.env.example');
process.chdir(root);
const say = (text) => process.stdout.write('\n[FleetTrack] ' + text + '\n');

function run(command, args) {
  say('$ ' + command + ' ' + args.join(' '));
  const p = spawnSync(command, args, {cwd: root, stdio: 'inherit', env: process.env});
  if (p.error) throw new Error(command + ' could not start: ' + p.error.message);
  if (p.status !== 0) throw new Error(command + ' exited with status ' + p.status);
}

try {
  if (process.env.NODE_ENV === 'production') throw new Error('The local demo launcher must not be used in production.');

  if (!existsSync(envPath)) {
    if (!existsSync(samplePath)) throw new Error('Missing api/.env.example');
    let text = readFileSync(samplePath, 'utf8');
    // Demo credentials are 1234, but signing keys must still be unpredictable.
    text = text.replace(/^JWT_SECRET=.*$/m, 'JWT_SECRET=' + randomBytes(48).toString('hex'));
    writeFileSync(envPath, text, {mode:0o600});
    say('Created api/.env with a random JWT signing key.');
  } else {
    say('Keeping the existing api/.env and its configured database credentials.');
  }

  // Reinstall when new workspace dependencies (e.g. Three.js for the 3D showroom) are missing.
  if (!existsSync(resolve(root,'node_modules')) || !existsSync(resolve(root,'node_modules/three')))
    run('npm', ['install']);
  run('docker', ['compose', 'up', '-d', '--wait', 'postgres']);
  run('npm', ['run', 'db:init']);
  run('npm', ['run', 'db:seed']);

  say('Database ready. Dealer: admin@gmail.com / 1234 | Customer: customer@gmail.com / 1234');
  say('Starting API on port 4000 and website on port 5173. Open the forwarded 5173 port.');
  say('Keep this terminal running; Ctrl+C stops both servers.');
  const app = spawn('npm', ['run','dev'], {cwd:root, env:process.env, stdio:'inherit'});
  for(const signal of ['SIGINT','SIGTERM']){
    process.on(signal,()=>{app.kill(signal);});
  }
  app.on('error',(err)=>{console.error('[FleetTrack] Failed to launch:',err.message);process.exitCode=1;});
  app.on('exit',(code)=>{process.exitCode=code ?? 0;});
} catch(err) {
  console.error('\n[FleetTrack] Setup did not complete:', err.message);
  console.error('[FleetTrack] Check that Codespaces Docker is available, then run: npm run demo');
  console.error('[FleetTrack] Database is required for actual login. Frontend-only preview cannot log in.');
  process.exitCode=1;
}
