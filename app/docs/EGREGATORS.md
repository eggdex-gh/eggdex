# Becoming an Eggregator

EggDex does not require accounts. Data trust is based on provenance:

1. **Verified** — seeded by the project maintainer (curated JSON batches; see [SEEDING.md](./SEEDING.md))
2. **Eggregator** — submitted with a personal invite code
3. **Unverified** — open public submissions (always labeled)

## How to request a code

Email [support@eggdex.org](mailto:support@eggdex.org?subject=Eggregator) with:

- Subject: `Eggregator`
- A short note that you care about the project
- Confirmation you'll report real shelf / purchase prices honestly

You'll receive a code like `EGG-A1B2-C3D4`. Enter it on the Submit page. Your prices will show the **Eggregator** badge and feed Trends + the Egg Debt Clock.

## How to mint codes (maintainer)

```bash
export SUPABASE_URL=...
export SUPABASE_SERVICE_ROLE_KEY=...

npm run invite -- create --label "Alice" --max-uses 50
npm run invite -- list
npm run invite -- deactivate --id <uuid>
```

Codes are stored as SHA-256 hashes only. The plaintext is printed once at creation.
