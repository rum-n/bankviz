# BankViz

A personal dashboard for DSK Bank statements. Upload CSV exports to see income, spending, categories, merchants and trends across accounts.

Built with Next.js, Prisma, PostgreSQL and Recharts.

## Local setup

Requires Node.js 20.9+ and a PostgreSQL database.

```bash
npm install
cp .env.example .env        # then fill in the values
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Open http://localhost:3000 and sign in with `AUTH_USERNAME` and `AUTH_PASSWORD` from `.env`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit tests |
| `npm run lint` | Lint |
| `npm run recategorize` | Preview re-applying the category rules to existing transactions; add `-- --apply` to save |

## How imports work

- The account is detected from the IBAN in the file header.
- Re-uploading a statement, or uploading overlapping ones, skips transactions already imported. Identical purchases on the same day are kept as separate transactions.
- Categories are assigned on import by the keyword rules in `src/lib/csv-parser.ts`. They can be changed per transaction on the Transactions page.
- Internal transfers (to an account in your own name) are left out of income and spending.

## Deployment

`railway.toml` configures Railway: it builds the app, applies migrations on start and checks `/api/health`. Set the variables from `.env.example` in the Railway project.
