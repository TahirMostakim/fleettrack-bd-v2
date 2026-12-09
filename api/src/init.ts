import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db/schema.sql');
await pool.query(fs.readFileSync(file, 'utf8'));
await pool.end();
console.log('FleetTrack BD database schema ready.');
