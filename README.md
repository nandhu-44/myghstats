<p align="center">
  <a href="https://myghstats.vercel.app"><img src="public/og.png" alt="GH Stats: who follows you back, who unfollowed you, and your Wrapped" width="720"></a>
</p>

<h1 align="center">GH Stats</h1>

<p align="center">
  <strong>Find out who unfollowed you on GitHub, and get a Wrapped for your year.</strong><br>
  Followers, mutuals, who doesn't follow back, and snapshots that catch every change. Free and open source.
</p>

<p align="center">
  <a href="https://myghstats.vercel.app"><strong>Open GH Stats</strong></a> ·
  <a href="https://myghstats.vercel.app/demo"><strong>Try the demo</strong></a> ·
  <a href="https://myghstats.vercel.app/wrapped?demo=1">See a demo Wrapped</a>
</p>

<p align="center">
  <a href="https://github.com/nandhu-44/ghfstats/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/nandhu-44/ghfstats/test.yml?branch=main&style=flat-square&label=tests" alt="Tests"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-8b7cff?style=flat-square" alt="MIT license"></a>
  <a href="https://github.com/nandhu-44/ghfstats/stargazers"><img src="https://img.shields.io/github/stars/nandhu-44/ghfstats?style=flat-square&color=d2f36b" alt="GitHub stars"></a>
  <img src="https://img.shields.io/badge/built%20with-Astro-8b7cff?style=flat-square&logo=astro&logoColor=white" alt="Built with Astro">
</p>

---

GitHub tells you when someone follows you, but never when they leave. GH Stats does: take a snapshot of your followers
whenever you like, and each one is compared with the last, so you see exactly who came and who went.

## Features

- **Unfollowers:** who stopped following you, and roughly when, found by comparing your snapshots
- **Not following back:** people you follow who don't follow you, and followers you haven't followed back
- **Mutuals:** who follows you and whom you follow back, with bots and organizations marked
- **GitHub Wrapped:** any year as a story, with your total, longest streak, biggest day, busiest month, languages and
  top repositories, and a title that sums it up. Share it as a story or square picture, or look up a friend's.
- **History:** every follow and unfollow your snapshots found, and a graph of your numbers
- **Follower insights:** your most-followed followers, likely follow-for-follow accounts and your combined reach
- **Tidy up safely:** unfollow or follow back up to 10 at a time, picked by you, inside GitHub's rules
- **Quick look:** counts and a few accounts from any profile, without signing in

## Snapshots only when you ask

GH Stats reads your follower lists only when you press **Take a snapshot**. Nothing runs in the background, and signing
in doesn't read your lists either. GitHub keeps no record of unfollows, so changes before your first snapshot can't be
shown: take one now, and another whenever you're curious.

## Your data stays yours

- Only your own account is stored. Usernames you look up, your insights and your Wrapped are never saved.
- Your GitHub token is encrypted, and GH Stats asks for no access to your repositories or email.
- No ads, no analytics, no tracking scripts, and every page carries a content security policy that only lets it talk to
  this site and GitHub.
- **Delete my data** on the dashboard erases everything and revokes access in one click.

Read the [Privacy Policy](https://myghstats.vercel.app/privacy) for exactly what's stored and for how long.

## Plays by GitHub's rules

GitHub [bans automated and bulk following](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies),
so GH Stats never follows or unfollows anyone on its own. You pick each account and confirm. Changes go out one at a
time, following is only offered for people who already follow you, and every account has hourly and daily caps.

## Prefer the terminal?

[`cli/ghfstats.py`](cli/ghfstats.py) does the same from the command line. It needs only Python 3 and the standard library,
and keeps its snapshots on your machine.

```bash
python3 cli/ghfstats.py octocat --html report.html
```

## Run it yourself

You need Node.js 22.12 or later.

```bash
git clone https://github.com/nandhu-44/ghfstats.git
cd ghfstats
npm install
npm run dev
```

The [self-hosting guide](docs/self-hosting.md) covers deploying on Vercel with your own GitHub App and database, the
architecture and the tests.

## How it's built

A static site made with [Astro](https://astro.build), React and [Radix Themes](https://www.radix-ui.com), plus
serverless functions on Vercel and Postgres on Neon.

| Folder | What's in it |
| --- | --- |
| `src` | The pages, components, styles, guides and the build step that adds the content security policy |
| `api` | Sign-in, snapshots, lookups, insights, Wrapped and follow actions |
| `lib` | Server code: GitHub, storage, sessions, encryption and limits |
| `cli` | The command-line tool |
| `tests` | Tests against a fake GitHub, run with `npm test` |

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/nandhu-44/ghfstats/issues). For code changes, start
with the [self-hosting guide](docs/self-hosting.md).

## Support

If GH Stats saved you some scrolling, you can [sponsor me on GitHub](https://github.com/sponsors/nandhu-44)
or [buy me a chai](https://buymeachai.in/nandhu).

## License

[MIT](LICENSE) © 2026 Nandhu Krishnan A. Not affiliated with, endorsed by or sponsored by GitHub.
