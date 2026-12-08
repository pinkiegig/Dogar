# Dogar Sabzi — AI visibility fixes (8 Dec 2026)

Hostinger AI visibility score was 34/100 (first scan 24 Nov). These files fix the
checks that matter for a one-page shop. The MCP / WebMCP checks (Agent interaction
0/10) are intentionally left out — an AI agent ordering sabzi directly is overkill.

## Files

- `sitemap.xml` — lists the homepage. Single-page app, so there is only one real URL.
  Put it in the `public/` folder — Vite copies `public/` into `dist/` on build, and
  the deploy workflow uploads `./dist`. Files at repo root are NEVER deployed.
- `robots.txt` — allows all crawlers including AI crawlers (GPTBot, OAI-SearchBot,
  ClaudeBot, PerplexityBot, meta-webindexer) and declares the sitemap. `public/` folder.
- `llms.txt` — tells AI tools what the shop sells and how ordering works. `public/` folder.
  No prices inside — they change daily, so the live site stays the source of truth.
- `localbusiness-schema.html` — copy the `<script>` block into the `<head>` of
  index.html, before `</head>`. Machine-readable shop info for AI and Google.

## Before deploying — deploy is broken right now

GitHub deploys failed twice last night (7 Dec 22:55 commit 7ab41d4, 8 Dec 00:03
commit b564db1; build passed, deploy failed — 3rd failure since 23 Nov). Add these
files to the pinkiegig/Dogar repo, then open GitHub Actions, read the 4 annotations
on the failed deploy job (commit b564db1) BEFORE re-running the deploy.

## Gaps — need the user's values

- Phone number (`telephone`) and opening hours (`openingHours`) are NOT in the
  schema — no verified values were available. Give them and they go straight in.
- No `sameAs` social links — no Dogar Sabzi social profiles were confirmed.

## After deploy

Click "Scan again" in Hostinger → Analytics → AI visibility. Sitemap, robots.txt,
llms.txt and JSON-LD checks should pass. Realistic new score is roughly 55–65
(MCP items stay 0 — fine for this shop). Re-scan only after the deploy succeeds.
