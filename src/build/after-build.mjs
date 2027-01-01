// Runs once the pages are built. Adds a rule to every page about what it may load and where it may send things, and
// writes the text pages again as Markdown for AI assistants, with /llms.txt to find them.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import { GUIDES } from "../lib/guides.js";

/**
 * The browser enforces this: a page can only talk to this site and to GitHub's API (for the quick look), and only
 * show pictures from here and GitHub's avatars.
 */
const policy = (html) => {
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g)].filter(([, attrs]) => !/type="application\/ld\+json"/.test(attrs));
  const hashes = [...new Set(inline.map(([, , code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`))];
  return ["default-src 'none'", `script-src 'self' ${hashes.join(" ")}`.trim(), "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https://avatars.githubusercontent.com",
    "font-src 'self'", "connect-src 'self' https://api.github.com", "manifest-src 'self'", "base-uri 'none'", "form-action 'self'"].join("; ");
};

const PAGES = [...GUIDES.map((g) => ({ path: `guides/${g.slug}`, title: g.title, about: g.about })),
  { path: "faq", title: "Questions and answers", about: "Short answers about snapshots, privacy, GitHub's rules and Wrapped." },
  { path: "privacy", title: "Privacy Policy", about: "What's stored, why, for how long, and how to delete it." },
  { path: "terms", title: "Terms of Service", about: "The terms for using the site." }];

function markdown(html, site) {
  const down = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
  down.use(gfm);
  down.remove(["script", "style"]);
  down.remove((n) => n.nodeName === "ASIDE");
  down.addRule("links", { filter: (n) => n.nodeName === "A" && n.getAttribute("href"), replacement: (text, n) => `[${text}](${new URL(n.getAttribute("href"), site)})` });
  down.addRule("images", { filter: "img", replacement: (_, n) => (n.getAttribute("alt") ? `Picture: ${n.getAttribute("alt")}` : "") });
  return down.turndown(/<main[^>]*>([\s\S]*?)<\/main>/.exec(html)[1].replace(/<p class="crumb"><a href="\/guides">Guides<\/a><\/p>/, "")).trim();
}

const summary = `# My GH Stats

> A free, open-source website that shows someone's GitHub followers, who doesn't follow them back, their mutuals and, by comparing snapshots they take, who unfollowed them. It also makes a GitHub Wrapped: a year of someone's public GitHub activity as a shareable story.

- A quick look at any username works without signing in (counts and a few accounts from each list). Everything else needs "Continue with GitHub", which uses a GitHub App with no access to repositories or email.
- Follower lists are only read when the person presses "Take a snapshot". Nothing runs in the background. Unfollows before someone's first snapshot can't be shown, because GitHub keeps no record of them.
- Unfollowing and following back happen only for accounts the person picks, up to 10 at a time, one by one, within hourly and daily caps, because GitHub bans automated and bulk following.
- Wrapped works for any year since 2008 and any public username, once signed in. Private contributions are counted but never named.
- It can't show who viewed a GitHub profile. It isn't affiliated with GitHub.`;

export default function afterBuild() {
  let site;
  return {
    name: "after-build",
    hooks: {
      "astro:config:done": ({ config }) => { site = config.site; },
      "astro:build:done": async ({ dir, logger }) => {
        const out = fileURLToPath(dir), full = [summary];
        for (const { path } of PAGES) {
          const text = markdown(await readFile(join(out, path, "index.html"), "utf8"), site);
          await writeFile(join(out, `${path}.md`), `${text}\n`);
          full.push(text);
        }
        const list = (pages) => pages.map((p) => `- [${p.title}](${site}/${p.path}.md): ${p.about}`).join("\n");
        await writeFile(join(out, "llms.txt"), `${summary}

## Use it

- [My GH Stats](${site}/): the home page, with the quick look and sign-in
- [Wrapped](${site}/wrapped): a year on GitHub as a story
- [Demo](${site}/demo): the dashboard with made-up accounts, no sign-in needed

## Guides

${list(PAGES.filter((p) => p.path.startsWith("guides/")))}

## About

${list(PAGES.filter((p) => !p.path.startsWith("guides/")))}
- [Source code](https://github.com/nandhu-44/myghstats): MIT license, built with Astro and React
- [All of the above as one file](${site}/llms-full.txt)
`);
        await writeFile(join(out, "llms-full.txt"), `${full.join("\n\n---\n\n")}\n`);

        const pages = (await readdir(out, { recursive: true })).filter((f) => f.endsWith(".html"));
        for (const f of pages) {
          const html = await readFile(join(out, f), "utf8"), rule = `<meta http-equiv="Content-Security-Policy" content="${policy(html)}">`;
          if (!html.includes('<meta charset="utf-8">')) throw new Error(`${f} has no place for the content rule.`);
          await writeFile(join(out, f), html.replace('<meta charset="utf-8">', `<meta charset="utf-8">${rule}`));
        }
        logger.info(`${pages.length} pages protected, ${PAGES.length} written as Markdown`);
      },
    },
  };
}
