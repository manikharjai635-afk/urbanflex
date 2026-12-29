import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    const sqlHost = process.env.SQL_HOST || process.env.PGHOST;
    const isUnixSocket = Boolean(sqlHost && sqlHost.startsWith('/'));
    const sqlPort =
      process.env.SQL_PORT || process.env.PGPORT
        ? Number(process.env.SQL_PORT || process.env.PGPORT)
        : undefined;

    const explicitSsl = process.env.SQL_SSL?.trim().toLowerCase();
    const urlRequiresSsl = Boolean(
      databaseUrl &&
        (/sslmode=(require|verify-ca|verify-full)/i.test(databaseUrl) ||
          /(supabase|neon\.tech|render\.com|aivencloud\.com|cockroachlabs)/i.test(databaseUrl))
    );
    const useSsl =
      !isUnixSocket || Boolean(databaseUrl)
        ? explicitSsl === 'true' ||
          (explicitSsl !== 'false' &&
            (urlRequiresSsl || (!isUnixSocket && process.env.NETLIFY === 'true')))
        : false;

    global._postgresPool = new Pool({
      ...(databaseUrl
        ? { connectionString: databaseUrl }
        : {
            host: sqlHost,
            ...(sqlPort ? { port: sqlPort } : {}),
            user: process.env.SQL_USER || process.env.PGUSER,
            password: process.env.SQL_PASSWORD || process.env.PGPASSWORD,
            database: process.env.SQL_DB_NAME || process.env.PGDATABASE,
          }),
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
      max: process.env.NETLIFY === 'true' ? 3 : 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
