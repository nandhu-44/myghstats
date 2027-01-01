# Running your own copy of My GH Stats

This guide covers deploying My GH Stats yourself, how it's put together, and how to work on the code.
If you only want to use it, go to [myghstats.vercel.app](https://myghstats.vercel.app).

- [Modes](#modes)
- [Deploy to Vercel](#deploy-to-vercel)
- [Environment variables](#environment-variables)
- [Local development](#local-development)
- [Architecture](#architecture)
- [Snapshots](#snapshots)
- [Limits](#limits)
- [Following and unfollowing](#following-and-unfollowing)

## Modes

| Mode | When | What you get |
| --- | --- | --- |
| Quick look | Visitor signed out | Counts and a few accounts per list, fetched from GitHub by the browser |
| Signed in | After "Continue with GitHub" | Full lists, snapshots on request, history, insights, Wrapped, follow and unfollow |
| Demo | `/demo` and `/wrapped?demo=1` | The dashboard and a Wrapped with made-up accounts, nothing fetched |

The site is an [Astro](https://astro.build) build (React and Radix Themes) in `src/`, plus serverless functions in `api/`.

## Deploy to Vercel

1. **Fork and import** the repo at [vercel.com/new](https://vercel.com/new) (framework preset "Astro"; `vercel.json` sets it too).
   Everything except sign-in works at this point.
2. **Create a GitHub App** (Settings → Developer settings → GitHub Apps → New GitHub App):
   - Callback URL: `https://<your-site>/api/auth/callback`
   - Keep "Expire user authorization tokens" on, and untick the webhook's "Active"
   - Account permissions → **Followers: Read and write** (needed only for unfollow and follow back)
   - Where can this GitHub App be installed: **Any account**
   - Setup URL: `https://<your-site>/dashboard?installed=1`, with **Redirect on update** ticked
   - Leave "Request user authorization (OAuth) during installation" off
   - Generate a client secret
3. **Add a database:** in the Vercel project, Storage → Create Database → Neon. That sets `DATABASE_URL`.
   Any Postgres works. Tables are created on first use.
4. **Set the [environment variables](#environment-variables)** for Production and Preview, then redeploy.
5. **Set `SITE_URL`** to your site's address, for links, the sitemap and share cards.
6. **Replace the legal pages.** `src/pages/privacy.astro` and `src/pages/terms.astro` name the operator of myghstats.vercel.app.
   Rewrite them for yourself, your hosting providers and your jurisdiction.

## Environment variables

| Variable | Required | Value |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | For sign-in | The App's client ID |
| `GITHUB_CLIENT_SECRET` | For sign-in | The App's client secret |
| `AUTH_SECRET` | For sign-in | 32+ random characters (`openssl rand -base64 48`). Changing it signs everyone out. |
| `DATABASE_URL` | For sign-in | Set by the Neon integration (`POSTGRES_URL` also works) |
| `SITE_URL` | No | Your site's address, used when building (default: `https://myghstats.vercel.app`) |
| `GITHUB_APP_SLUG` | For follow and unfollow | The App's name in `github.com/apps/<slug>`. Powers the Install button. |
| `GHFS_RATE_LIMITS` | No | `off` turns off the request limits, for example in local testing |
| `GHFS_SYNC_COOLDOWN_SECONDS` | No | Seconds between manual syncs (default 120) |
| `GHFS_MEMORY_STORE` | No | `1` keeps data in memory instead of Postgres (development and tests only) |
| `GHFS_GITHUB_API`, `GHFS_GITHUB_WEB` | No | Point at another GitHub API and web host (used by the tests) |

## Local development

```bash
npm install
npm run dev        # the site on http://localhost:4321, the functions on :3001
```

`npm run dev` starts the functions in `api/` and Astro's dev server, which hands `/api` to them. To try sign-in without a database, set `GHFS_MEMORY_STORE=1` plus the GitHub App variables.

```bash
npm test                                           # web app, against a fake GitHub
cd cli && python3 -m unittest discover -s tests    # command-line tool
```

[GitHub Actions](../.github/workflows/test.yml) runs both suites on every push to `main` and on every pull request,
on Node 22 and 24 and on Python 3.10 and 3.13.

## Architecture

```
api/        serverless functions (sign-in, snapshots, lookups, insights, Wrapped, follow actions)
lib/        shared server code (GitHub client, storage, sessions, crypto, limits, sign-in routes, Wrapped)
src/        the site: Astro pages, React components, styles, guides, and the build step that adds the
            content security policy, llms.txt and Markdown copies (src/build/after-build.mjs)
public/     icons, the share card and the web manifest
cli/        standalone Python tool
scripts/    local dev server that mimics Vercel
tests/      Node tests against a fake GitHub
```

Signing in stores the account and its encrypted GitHub token (AES-256-GCM), and reads no follower lists. Each snapshot,
taken when the person presses **Take a snapshot**, is compared with the last one to find follows and unfollows, because GitHub keeps no record of unfollows. Data lives in the
`public` schema:

| Table | Holds |
| --- | --- |
| `ghfs_user` | Account, encrypted tokens, sync status |
| `ghfs_session` | Hashed session ids |
| `ghfs_edge` | Who follows whom now |
| `ghfs_event` | Follows and unfollows found |
| `ghfs_daily` | Follower, following and mutual counts for each day with a snapshot |
| `ghfs_action` | Follows and unfollows made from the dashboard, for the limits. Survives account deletion; pruned after two days. |
| `ghfs_deleted` | Numeric ids of accounts that deleted their data or were blocked, with deletion dates and a `blocked` flag |
| `ghfs_rate` | Request counts for rate limits, under hashed keys (no IP addresses) |

## Snapshots

My GH Stats only reads someone's follower lists when they press **Take a snapshot** (`POST /api/sync`). There's no
scheduled job, and signing in doesn't take a snapshot either. The first snapshot is a baseline; each later one records
the follows and unfollows since the one before. Unfollows between two snapshots are found; someone who follows and
unfollows between them isn't.

### Wrapped

`GET /api/wrapped?year=<year>[&login=<username>]` asks GitHub's GraphQL API for a year of contribution data
(`contributionsCollection`) with the signed-in person's token, and `lib/wrapped.mjs` turns it into the numbers the page
shows: totals, the calendar, longest streak, busiest day, month and weekday, languages and repositories weighted by
commits, and a title. Private repositories are never named. For the signed-in person's own Wrapped, follows and
unfollows found by their snapshots that year are added. Nothing is stored.

### Functions

Vercel's Hobby plan allows 12 functions per deployment. My GH Stats uses 9: the four sign-in routes share
`api/auth/[action].mjs` (their handlers are in `lib/auth/`).

## Limits

So one visitor or script can't run up calls for everyone, the server counts requests (`RATE_LIMITS` in
`lib/ratelimit.mjs`). Over a limit, the API answers `429` with `Retry-After`.

| Action | Limit |
| --- | --- |
| Starting or finishing sign-in | 20 per 10 minutes per IP |
| Lookups of other accounts | 600 an hour per account |
| Follower insights | 20 an hour per account |
| Snapshots | 30 an hour per account, plus a two-minute cooldown |
| Wrapped | 40 an hour per account |

Accounts with more than 10,000 followers or following aren't tracked (`MAX_ACCOUNTS_PER_LIST` in `lib/config.mjs`).

### Deleted and blocked accounts

**Delete my data** removes the account and everything tied to it, but keeps a row in `ghfs_deleted` with the numeric GitHub
id. The follow-limit records in `ghfs_action` also survive, until they're pruned after two days (on the next follow or unfollow). So deleting
and signing in again can't reset the follow and unfollow limits. The Privacy Policy and Terms describe this.

To block an account, run this in your database with its numeric GitHub id. It deletes the account's data, ends its
sessions, and turns it away at sign-in from then on:

```sql
insert into ghfs_deleted (user_id, blocked) values (12345, true)
on conflict (user_id) do update set blocked = true, last_deleted_at = now();
delete from ghfs_user where id = 12345;
```

To unblock it: `update ghfs_deleted set blocked = false where user_id = 12345;`. You can find a username's id at
`https://api.github.com/users/<username>`.

## Following and unfollowing

GitHub's [Acceptable Use Policies](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies)
ban automated or bulk following, so these limits (`FOLLOW_LIMITS` in `lib/config.mjs`) are enforced on the server:

- Only accounts the person ticks and confirms, at most 10 per batch. Nothing runs on a schedule.
- Following is only offered for people who already follow them.
- Changes go out one at a time: 1.5 seconds apart for unfollows, 3 seconds for follows.
- 100 unfollows an hour (300 a day) and 20 follows an hour (50 a day) per account.

Each person also has to **install the App on their own account** once, because GitHub refuses follows from an App that
isn't installed, even when the permission was approved. A first sign-in goes straight to GitHub's install page. After
that, the dashboard shows an **Install on GitHub** step while it's missing. The install asks for no access to repositories.
