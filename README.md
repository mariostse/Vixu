# Vixu

Next.js app to turn product URLs into marketing visuals. Stack: Next.js 16, Supabase, Tailwind.

## Getting started

1. Copy env template and add your keys:

   ```bash
   cp .env.local.example .env.local
   ```

   Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from [Supabase → Project Settings → API](https://supabase.com/dashboard/project/_/settings/api). Apply SQL migrations under `supabase/migrations/`.

2. Install and run the dev server:

   ```bash
   npm install
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000).

## Docker (optional)

**Existing stack** (unchanged):

```bash
docker compose up --build
```

**Hot-reload dev** (isolated project `vixu-hotreload`, own volumes; safe alongside other Docker apps):

```bash
cp .env.local.example .env.local   # if you have not already
npm run docker:hotreload:build
```

Open [http://localhost:3000](http://localhost:3000) (or the port from `VIXU_DEV_PORT` in `.env.docker` — see `.env.docker.example`). Edit files on your machine; the app reloads inside the container. Rebuild the image only when `Dockerfile.dev` or lockfiles change.

## Learn more

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Docs](https://supabase.com/docs)
