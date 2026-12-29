import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { app } from './src/server/app.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');

  const isExplicitDev =
    process.env.NODE_ENV === 'development' ||
    process.env.npm_lifecycle_event === 'dev' ||
    Boolean(process.env.K_SERVICE?.startsWith('ais-dev-'));

  const isRunningCompiledServer = path.basename(__filename) === 'server.js';
  const isProduction =
    !isExplicitDev &&
    (process.env.NODE_ENV === 'production' ||
      process.env.npm_lifecycle_event === 'start' ||
      process.env.npm_lifecycle_event === 'start:hostinger' ||
      isRunningCompiledServer ||
      fs.existsSync(distIndexPath));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      if (!fs.existsSync(distIndexPath)) {
        return res
          .status(503)
          .send('Production build not found. Run "npm run build" first.');
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(distIndexPath);
    });
  }

  app.listen(PORT, '0.0.0.0', async () => {
    console.log(`URBANFLEX server running on http://0.0.0.0:${PORT}`);
    const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());
    const hasSqlHost = Boolean(process.env.SQL_HOST?.trim() || process.env.PGHOST?.trim());
    if (!hasDatabaseUrl && !hasSqlHost) {
      console.error(
        'DB CHECK: MISSING_DB_CONFIG — Neither DATABASE_URL nor SQL_HOST is set in environment variables.'
      );
      return;
    }
    try {
      const { sql } = await import('drizzle-orm');
      const { db } = await import('./src/db/index.ts');
      const { ensureSchemaExists } = await import('./src/db/bootstrap.ts');
      const { ensureCatalogSeeded } = await import('./src/db/seed.ts');
      await db.execute(sql`SELECT 1`);
      await ensureSchemaExists();
      await ensureCatalogSeeded();
      console.log('DB CHECK: PostgreSQL connected, schema verified, and catalog ready.');
    } catch (err) {
      const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
      const code = e?.code || e?.cause?.code || 'UNKNOWN';
      const detail = e?.cause?.message || e?.message || String(err);
      console.error(`DB CHECK FAILED [${code}]: ${detail}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start URBANFLEX server:', err);
  process.exit(1);
});
