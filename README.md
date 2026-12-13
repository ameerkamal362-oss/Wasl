# وصل · Wasl — كل كاش بوصل

Confirmed digital receipts for cash between people. The payer taps **"سلّمت"** and the receiver taps **"استلمت"**, each with their own PIN, at the moment of handover. A confirmed receipt can never be edited or deleted.

Built for the CODED "Web with AI" FinTech bootcamp final project.

## Stack
- Next.js (App Router, TypeScript) + Tailwind CSS
- Supabase (Auth + Postgres with Row Level Security)
- Vercel (hosting)

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in your Supabase values
npm run dev
```

## Status
- [x] Brand, design and landing page
- [x] Supabase tables, RLS and login
- [x] PIN (bcrypt, lock after 5 wrong tries)
- [x] Cash transactions + two-sided confirmation + receipt, disputes, 24h objections, public verify page
- [ ] Loans with confirmed repayments and remaining balance

> وصل سجل بين طرفين، مش عقد قانوني. Wasl is a record between two parties, not a legal contract.
