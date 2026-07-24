# EggDex

Map-first egg price tracker. Auth-light: verified seeds, eggregator invite codes, and unlabeled public submissions marked unverified.

## Layout

```
app/   ← Vite + React + Supabase application
```

## Quick start

```bash
cd app
cp .env.example .env.local   # add Supabase keys
npm install
npm run dev
```

Open http://localhost:5173

Full setup (migrations, seed, eggregator invites): see [`app/README.md`](app/README.md).

## Deploy notes

If hosting on Vercel/Netlify, set **Root Directory** to `app`.
