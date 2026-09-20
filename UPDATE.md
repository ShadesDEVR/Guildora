# Guildora deploy note

Site files are on branch main.

After Pages rebuild:
1. Hard refresh the site
2. Settings → Roblox Integration → save Rank bot
3. Redeploy Worker if needed: `cd worker && npx wrangler deploy`

Worker is separate from this repo deploy.
