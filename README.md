# Vixu

URL2Creative — Next.js app to turn product URLs into marketing visuals. Stack: Next.js 16, Supabase, Tailwind.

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

```bash
docker compose up --build
```

## Learn more

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Docs](https://supabase.com/docs)
