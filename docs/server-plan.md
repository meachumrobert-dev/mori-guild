# Server move (planning only)

Regions and portals stay on GitHub Pages. This note is a cost sketch, not a build.

Cheapest path that still keeps the browser game:

- Keep the static client on Pages (free for this repo size).
- Add Supabase free tier for one Postgres table of shared seeds and a change log. Free tier covers a small guild: about 500 MB database and 50,000 monthly active users before a paid plan.
- A tiny backend (one Supabase Edge Function, or a $5/month always-on box) only if the free function quota is not enough. It would accept a seed record and return it. It would not run the world sim.

Rough monthly cost before any paid traffic: $0 on the free tier. First paid step is about $25/month for Supabase Pro if the free database cap is hit, plus $0 for Pages. Do not build this until Robert asks.
