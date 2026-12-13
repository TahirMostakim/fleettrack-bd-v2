import 'dotenv/config';
import pg from 'pg';
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is missing. Copy api/.env.example to api/.env.');
// SQL DATE is a calendar day. Converting local midnight to UTC can shift it back a day.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
export const pool = new pg.Pool({ connectionString: url, max: 12 });
export const query = (sql: string, params: unknown[] = []) => pool.query(sql, params);
