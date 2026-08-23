# CollegeCompass-AI

CollegeCompass-AI is a source-aware college admissions workspace. Students can build college collections, research official university pages, review source-backed requirements, compare fit, ask scoped AI questions, and turn next steps into tasks.

Built with Next.js 16, React 19, TypeScript, Supabase, Featherless AI, and optional Tavily search.

## Features

- Authenticated student profiles and reusable data scopes.
- College catalog filtering by country, city, major, and degree.
- Create, manage, and delete College Collections.
- Official-domain research using Tavily discovery and validated source ingestion.
- Saved facts, requirements, deadlines, citations, AI results, and chat history.
- Personalized requirements checklist with source links and user-owned overrides.
- Fit, list-improvement, and grounded question workflows that use only the selected profile scope.
- Action planner for source-backed and manually created tasks.

## Prerequisites

- Node.js 22 or later
- A Supabase project
- A Featherless API key for AI features
- A Tavily API key for the optional **Find pages** research search

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local`, then fill in the values.

3. In the Supabase SQL Editor, run the migration files in `supabase/migrations/` in filename order, followed by `supabase/seed.sql`.

4. In Supabase **Authentication → URL Configuration**, add:

   ```text
   http://localhost:3000/auth/callback
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000).

## Environment variables

Use the names and placeholders in `.env.example`. Do not commit a real `.env.local` file.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. Safe to expose to the browser. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase publishable/anon key used with Row Level Security. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only key for verified source ingestion and the demo-user script. |
| `FEATHERLESS_API_KEY` | Yes for AI | Server-only API key for AI extraction and analysis. |
| `FEATHERLESS_MODEL_*` | No | Optional model overrides; defaults are provided in code. |
| `TAVILY_API_KEY` | No | Server-only key enabling official-university-page discovery. |
| `NEXT_PUBLIC_APP_URL` | Yes | Local or production site URL used for redirects and AI attribution. |
| `DEMO_ADMIN_PASSWORD` | No | Only used by the local demo-user helper. Do not use the example value in production. |

Never prefix `SUPABASE_SERVICE_ROLE_KEY`, `FEATHERLESS_API_KEY`, or `TAVILY_API_KEY` with `NEXT_PUBLIC_`.

## Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket. The `.gitignore` prevents secrets and generated folders from being uploaded.
2. In Vercel, choose **Add New → Project**, import the repository, and keep the detected **Next.js** framework preset.
3. Under **Project Settings → Environment Variables**, add every required value from `.env.example` for Production. Add the same values to Preview if preview deployments need authentication and AI features.
4. Set `NEXT_PUBLIC_APP_URL` to your production URL, for example:

   ```text
   https://your-project.vercel.app
   ```

   If you add a custom domain, update the value to that domain and redeploy.

5. In Supabase **Authentication → URL Configuration**, add the matching callback URL:

   ```text
   https://your-project.vercel.app/auth/callback
   ```

   If you use a custom domain, add `https://your-custom-domain.com/auth/callback` as well. Keep the localhost callback for local development.

6. Deploy. Vercel uses `npm run build` automatically. You can verify the same build locally with:

   ```bash
   npm run lint
   npm test
   npm run build
   ```

## Optional demo account

After configuring Supabase locally, this command provisions a confirmed demo account and sample workspace:

```bash
npm run demo:user
```

It requires a real `SUPABASE_SERVICE_ROLE_KEY`. Use a unique `DEMO_ADMIN_PASSWORD` for any public environment.

## Security and data handling

- Student-owned records are protected by Supabase Row Level Security.
- Research accepts only public HTTPS pages on the selected university's verified domain. Private/local addresses, unsafe redirects, unsupported content, and oversized responses are rejected.
- Tavily is used only to find public pages on that verified domain; it is not treated as evidence.
- Sourced facts are stored separately from AI interpretations. AI outputs are schema-validated and should be reviewed against their cited sources before acting.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Create the production build. |
| `npm run start` | Run the production server locally. |
| `npm run lint` | Run ESLint. |
| `npm test` | Run the Vitest suite. |
| `npm run demo:user` | Create/update the local demo user and workspace. |
