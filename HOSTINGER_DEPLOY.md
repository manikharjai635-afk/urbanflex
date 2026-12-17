# Deploying URBANFLEX on Hostinger

URBANFLEX is a full-stack application (React + Vite frontend, Express API backend, PostgreSQL database, Firebase Authentication, and Gemini AI Personal Stylist).

Because Hostinger Shared/Cloud Hosting uses MySQL by default and does not include managed PostgreSQL, use either **Hostinger Node.js Web App** with an external PostgreSQL database (Supabase or Neon) or **Hostinger VPS** with local/external PostgreSQL.

## 1. Environment Variables

Configure these environment variables in **Hostinger hPanel -> Node.js -> Environment Variables** (or in `.env` on a Hostinger VPS):

```env
NODE_ENV=production
GEMINI_API_KEY=your_gemini_api_key
APP_URL=https://yourdomain.com
DATABASE_URL=postgresql://user:password@host:5432/urbanflex?sslmode=require
SQL_SSL=true
```

*(Instead of `DATABASE_URL`, you may also provide `SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_SSL`.)*

## 2. Option A — Hostinger Cloud / Business Hosting (Node.js Web App)

1. In **hPanel -> Websites -> Node.js Web App**, connect your Git repository or upload the project files (excluding `node_modules`).
2. Select **Node.js 20 LTS** or **Node.js 22 LTS**.
3. Set the build and startup settings:
   - **Build command:** `npm run build`
   - **Entry file / Start command:** `server.js` (or `npm run start:hostinger`)
4. Push the database schema once from your machine or terminal:
   ```bash
   npm run db:push
   ```
5. Click **Deploy / Restart**. The first request to `/api/catalog` will automatically seed categories, products, variants, and reviews if the catalog is empty.

## 3. Option B — Hostinger VPS (Ubuntu + PM2 + Nginx)

```bash
npm install
npm run build
npm run db:push
pm2 start ecosystem.config.cjs
pm2 save
```

Proxy your domain via Nginx/OpenLiteSpeed to `http://127.0.0.1:3000`.

## 4. Firebase Authentication Domain Setup

Open **Firebase Console -> Authentication -> Settings -> Authorized domains** and add your Hostinger domain (for example, `yourdomain.com` and `www.yourdomain.com`) so Google Sign-In and email authentication work on your live domain.

## 5. Health Check

Verify the live deployment and PostgreSQL connection at:

```text
https://yourdomain.com/api/health
```
