import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const databaseUrl = process.env.DATABASE_URL?.trim();
const sqlHost = process.env.SQL_HOST || process.env.PGHOST;
const sqlDbName = process.env.SQL_DB_NAME || process.env.PGDATABASE;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER || process.env.PGUSER;
const password =
  process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD || process.env.PGPASSWORD;

if (!databaseUrl) {
  if (!sqlHost) {
    throw new Error('DATABASE_URL or SQL_HOST must be set in environment variables.');
  }
  if (!sqlDbName) {
    throw new Error('DATABASE_URL or SQL_DB_NAME must be set in environment variables.');
  }
  if (!user) {
    throw new Error('DATABASE_URL or SQL_ADMIN_USER/SQL_USER must be set in environment variables.');
  }
  if (!password) {
    throw new Error(
      'DATABASE_URL or SQL_ADMIN_PASSWORD/SQL_PASSWORD must be set in environment variables.'
    );
  }
}

const sqlPort =
  process.env.SQL_PORT || process.env.PGPORT
    ? Number(process.env.SQL_PORT || process.env.PGPORT)
    : undefined;
const isUnixSocket = Boolean(!databaseUrl && sqlHost && sqlHost.startsWith('/'));
const useSsl =
  !isUnixSocket &&
  (process.env.SQL_SSL?.trim().toLowerCase() === 'true' ||
    Boolean(databaseUrl && /sslmode=(require|verify-ca|verify-full)/i.test(databaseUrl)));

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: databaseUrl
    ? {
        url: databaseUrl,
      }
    : {
        host: sqlHost!,
        ...(sqlPort ? { port: sqlPort } : {}),
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: useSsl ? 'require' : false,
      },
  verbose: true,
});
