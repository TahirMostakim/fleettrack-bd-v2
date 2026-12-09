import 'dotenv/config';
import pg from 'pg';
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is missing. Copy api/.env.example to api/.env.');
export const pool = new pg.Pool({ connectionString: url, max: 12 });
export const query = (sql: string, params: unknown[] = []) => pool.query(sql, params);
