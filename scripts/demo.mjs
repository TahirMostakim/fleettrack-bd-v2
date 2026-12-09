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

  if (!existsSync(resolve(root,'node_modules'))) run('npm', ['install']);
  // Refuse to launch the UI against stale or broken application code.
  run('npm', ['run','build','-w','api']);
  run('docker', ['compose', 'up', '-d', '--wait', 'postgres']);
  run('npm', ['run', 'db:init']);
  run('npm', ['run', 'db:seed']);

  say('Database ready. Dealer: admin@gmail.com / 1234 | Customer: customer@gmail.com / 1234');
  say('Starting the API first; waiting for database-backed health before launching the website.');
  const api=spawn('npm',['run','dev','-w','api'],{cwd:root,env:process.env,stdio:'inherit'});
  let web,stopping=false,apiExited=false;
  function stop(code=0){if(stopping)return;stopping=true;api.kill('SIGTERM');web?.kill('SIGTERM');process.exitCode=code;}
  process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
  api.on('error',err=>{console.error('[FleetTrack] API start failed:',err.message);stop(1)});
  api.on('exit',code=>{apiExited=true;if(!stopping){console.error('[FleetTrack] API exited before or during launch:',code);stop(1)}});
  const envText=readFileSync(envPath,'utf8');
  const configuredPort=Number(process.env.PORT||envText.match(/^PORT=(\d+)\s*$/m)?.[1]||4000);
  if(configuredPort!==4000){console.error('[FleetTrack] The local Vite proxy expects API port 4000. Set PORT=4000 in api/.env.');stop(1);}
  let ready=false;
  for(let attempt=0;attempt<40&&!stopping&&!apiExited;attempt++){
    try{const response=await fetch('http://127.0.0.1:4000/api/health',{signal:AbortSignal.timeout(1000)});if(response.ok){ready=true;break}}catch{}
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  if(!ready){if(!stopping){console.error('[FleetTrack] API health check failed. See the API terminal error above; frontend was not launched.');stop(1);}}
  else if(!stopping){
    say('API ready. Open forwarded port 5173. Keep this terminal running.');
    web=spawn('npm',['run','dev','-w','web'],{cwd:root,env:process.env,stdio:'inherit'});
    web.on('error',err=>{console.error('[FleetTrack] Web start failed:',err.message);stop(1)});
    web.on('exit',code=>{if(!stopping)stop(code??1)});
  }
} catch(err) {
  console.error('\n[FleetTrack] Setup did not complete:', err.message);
  console.error('[FleetTrack] Check that Codespaces Docker is available, then run: npm run demo');
  console.error('[FleetTrack] Database is required for actual login. Frontend-only preview cannot log in.');
  process.exitCode=1;
}
