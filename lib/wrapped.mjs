// GitHub Wrapped: one year of someone's public GitHub activity, from GitHub's GraphQL API, worked out
// on request and never stored. Follows and unfollows come from the snapshots the person asked for.
import { graphql } from "./github.mjs";

export const FIRST_YEAR = 2008; // GitHub opened in 2008

const QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login name avatarUrl createdAt
    followers { totalCount }
    following { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions totalIssueContributions totalPullRequestContributions
      totalPullRequestReviewContributions totalRepositoryContributions restrictedContributionsCount
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 25) {
        contributions { totalCount }
        repository { nameWithOwner isPrivate stargazerCount primaryLanguage { name color } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes { name createdAt stargazerCount isFork }
    }
  }
}`;

/** The year a Wrapped opens on: last year until February, when the new one has a month in it. */
export function defaultYear(now = new Date()) {
  return now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
}

export async function fetchWrapped(login, year, token) {
  const data = await graphql(QUERY, { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` }, token);
  return data && data.user;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The longest run of days in a row with at least one contribution. */
function streaks(days) {
  let best = { days: 0, from: null, to: null }, run = 0, start = null;
  for (const [date, n] of days) {
    if (n > 0) { if (!run) start = date; run++; if (run > best.days) best = { days: run, from: start, to: date }; }
    else run = 0;
  }
  return best;
}

/** Picks the one title that fits the year best. Pure, like everything below, so it's easy to test. */
export function archetype(s) {
  const c = s.contributions, top = s.languages[0];
  if (!c.total) return { key: "quiet", title: "The Quiet Year", line: "Nothing public this year. Sometimes the best work happens offline." };
  if (c.reviews >= 20 && c.reviews >= 1.2 * Math.max(c.prs, 1)) return { key: "reviewer", title: "The Code Whisperer", line: "You read more pull requests than you opened. Every team needs one of you." };
  if (s.longestStreak.days >= 30) return { key: "streak", title: "The Streak Machine", line: `${s.longestStreak.days} days in a row. The green squares fear you.` };
  if (s.weekendShare >= 0.4 && c.total >= 30) return { key: "weekend", title: "The Weekend Warrior", line: "Saturdays are for side projects, and you proved it." };
  if (c.prs >= 50) return { key: "prs", title: "The PR Machine", line: `${c.prs} pull requests. Reviewers know your avatar by heart.` };
  if (c.issues >= 30 && c.issues > c.prs) return { key: "issues", title: "The Bug Hunter", line: "You found them, you filed them, you made the software better." };
  if (s.languages.length >= 4 && top && top.share < 0.45) return { key: "polyglot", title: "The Polyglot", line: `${s.languages.length} languages in one year. Pick a favourite? Never.` };
  if (s.busiestMonth && s.busiestMonth.count >= 0.35 * c.total && c.total >= 30) return { key: "sprinter", title: "The Sprinter", line: `${s.busiestMonth.name} was a blur. One big push, then you rested.` };
  if (s.activeDays >= 150) return { key: "daily", title: "The Daily Shipper", line: `${s.activeDays} active days. Showing up is the whole trick.` };
  return { key: "steady", title: "The Steady Builder", line: "No drama, just progress, one commit at a time." };
}

/**
 * Turns GitHub's answer into the numbers the Wrapped shows. `events` are this site's recorded
 * follows for the signed-in person, or null when it's someone else's Wrapped.
 */
export function summarizeWrapped(user, year, events = null) {
  const cc = user.contributionsCollection;
  const inYear = (d) => d.slice(0, 4) === String(year);
  const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
    .filter((d) => inYear(d.date)).map((d) => [d.date, d.contributionCount]);
  const total = cc.contributionCalendar.totalContributions;
  const active = days.filter(([, n]) => n > 0);
  const months = Array(12).fill(0), weekdays = Array(7).fill(0);
  for (const [date, n] of days) {
    const d = new Date(`${date}T00:00:00Z`);
    months[d.getUTCMonth()] += n; weekdays[d.getUTCDay()] += n;
  }
  const maxAt = (arr) => arr.reduce((b, n, i) => (n > arr[b] ? i : b), 0);
  const bm = maxAt(months), bw = maxAt(weekdays);
  const busiestDay = active.reduce((b, d) => (!b || d[1] > b[1] ? d : b), null);

  const publicRepos = cc.commitContributionsByRepository.filter((r) => r.repository && !r.repository.isPrivate);
  const repos = publicRepos.slice(0, 5).map((r) => ({
    name: r.repository.nameWithOwner, commits: r.contributions.totalCount, stars: r.repository.stargazerCount,
    language: r.repository.primaryLanguage ? r.repository.primaryLanguage.name : null,
    color: r.repository.primaryLanguage ? r.repository.primaryLanguage.color : null,
  }));
  // Languages, weighted by commits to repositories written in them.
  const langs = new Map();
  for (const r of publicRepos) {
    const l = r.repository.primaryLanguage;
    if (!l) continue;
    const cur = langs.get(l.name) || { name: l.name, color: l.color, commits: 0 };
    cur.commits += r.contributions.totalCount;
    langs.set(l.name, cur);
  }
  const langTotal = [...langs.values()].reduce((s, l) => s + l.commits, 0);
  const languages = [...langs.values()].sort((a, b) => b.commits - a.commits).slice(0, 5)
    .map((l) => ({ ...l, share: langTotal ? Math.round((l.commits / langTotal) * 100) / 100 : 0 }));

  const made = (user.repositories ? user.repositories.nodes : []).filter((r) => r && !r.isFork && inYear(r.createdAt));
  const mine = events ? events.filter((e) => inYear(new Date(e.at).toISOString())) : null;

  const s = {
    login: user.login, name: user.name || null, avatarUrl: user.avatarUrl, year,
    joinedYear: Number(String(user.createdAt).slice(0, 4)) || null,
    contributions: {
      total, commits: cc.totalCommitContributions, prs: cc.totalPullRequestContributions, issues: cc.totalIssueContributions,
      reviews: cc.totalPullRequestReviewContributions, reposCreated: cc.totalRepositoryContributions, private: cc.restrictedContributionsCount,
    },
    days,
    activeDays: active.length,
    longestStreak: streaks(days),
    busiestDay: busiestDay ? { date: busiestDay[0], count: busiestDay[1] } : null,
    busiestMonth: total ? { month: bm, name: MONTHS[bm], count: months[bm] } : null,
    busiestWeekday: total ? { day: bw, name: WEEKDAYS[bw], count: weekdays[bw] } : null,
    months,
    weekendShare: total ? Math.round(((weekdays[0] + weekdays[6]) / total) * 100) / 100 : 0,
    repos,
    languages,
    newRepos: { count: made.length, stars: made.reduce((n, r) => n + r.stargazerCount, 0), top: made.sort((a, b) => b.stargazerCount - a.stargazerCount)[0]?.name || null },
    followers: user.followers.totalCount,
    following: user.following.totalCount,
    follows: mine ? {
      gained: mine.filter((e) => e.kind === "followed_you").length,
      lost: mine.filter((e) => e.kind === "unfollowed_you").length,
      followedBack: mine.filter((e) => e.kind === "you_followed").length,
      unfollowed: mine.filter((e) => e.kind === "you_unfollowed").length,
    } : null,
  };
  s.archetype = archetype(s);
  return s;
}
