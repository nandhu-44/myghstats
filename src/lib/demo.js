// Made-up data for the demo, in the same shape the API returns. Nothing here is a real account, and the demo never
// links to GitHub profiles.
const A = ["pixel", "null", "quantum", "rusty", "async", "lambda", "tiny", "cosmic", "neon", "sudo", "hex", "bit", "stack", "cloud", "retro", "byte", "echo", "fuzzy", "vector", "kernel"];
const B = ["otter", "panda", "falcon", "koala", "lynx", "heron", "moth", "yak", "gecko", "bison", "wren", "orca", "ibis", "newt", "crab", "tapir"];

/** A small seeded random generator, so the demo looks the same on every visit. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const DAY = 86400e3;
const iso = (t) => new Date(t).toISOString();

export function demoMe(now = Date.now()) {
  const r = rng(44);
  const pool = Array.from({ length: 260 }, (_, i) => {
    const login = `${A[i % A.length]}-${B[Math.floor(i / A.length) % B.length]}${i >= A.length * B.length ? i : ""}`;
    const type = i % 41 === 7 ? "Organization" : i % 53 === 11 ? "Bot" : "User";
    return [login, 1000 + i, type];
  });
  const followers = pool.slice(0, 186);
  const following = pool.filter((_, i) => (i >= 120 && i < 250) || (i < 120 && r() < 0.42));
  const events = [];
  // Changes found by snapshots over the last four months, newest first.
  for (let k = 0; k < 34; k++) {
    const at = now - Math.floor(r() * 118 * DAY) - 3600e3;
    const who = pool[Math.floor(r() * pool.length)];
    const kind = k % 5 === 0 ? "unfollowed_you" : k % 7 === 0 ? "you_unfollowed" : k % 9 === 0 ? "you_followed" : "followed_you";
    events.push({ kind, login: who[0], id: who[1], type: who[2], at: iso(at) });
  }
  // Three people who left for good, and aren't followers any more.
  for (const [i, days] of [[240, 2], [251, 5], [257, 21]]) events.push({ kind: "unfollowed_you", login: pool[i][0], id: pool[i][1], type: pool[i][2], at: iso(now - days * DAY - 7200e3) });
  events.push({ kind: "followed_you", login: pool[3][0], id: pool[3][1], type: pool[3][2], at: iso(now - 1 * DAY) });
  events.sort((a, b) => (a.at < b.at ? 1 : -1));
  // A snapshot every few days, as someone who checks in now and then would have.
  // Worked out backwards from today's real counts, so the line ends where the lists do.
  const mutuals = followers.filter((a) => following.some((b) => b[1] === a[1])).length;
  const daily = [];
  let f = followers.length, g = following.length, m = mutuals;
  for (let d = 0; d <= 120; d += 1 + Math.floor(r() * 4)) {
    daily.unshift({ day: iso(now - d * DAY).slice(0, 10), followers: f, following: g, mutuals: m });
    f -= Math.round(r() * 1.6 - 0.2); g -= Math.round(r() * 1.2 - 0.4); m -= Math.round(r() * 0.9 - 0.2);
  }
  return {
    user: { id: 1, login: "demo-octo", name: "Demo Octo", avatarUrl: null, lastSnapshotAt: iso(now - 5 * 3600e3), needsReauth: false, lastError: null, trackingSince: iso(now - 121 * DAY) },
    followers, following, events, daily, installUrl: null, demo: true,
  };
}

export function demoInsights() {
  const r = rng(7), pick = (n) => Array.from({ length: n }, (_, i) => `${A[(i * 7) % A.length]}-${B[(i * 3) % B.length]}`);
  const notable = pick(8).map((login, i) => ({ login, followers: Math.round(9000 / (i + 1) + r() * 90), following: Math.round(r() * 80) }));
  const followForFollow = pick(4).map((login, i) => ({ login: `${login}${i + 2}`, followers: 30 + i * 11, following: 2400 + i * 900 }));
  const newAccounts = pick(3).map((login, i) => ({ login: `${login}-new`, createdAt: iso(Date.now() - (i + 1) * 17 * DAY) }));
  return { notable, followForFollow, newAccounts, medianFollowers: 23, combinedReach: 61842, total: 186, analysed: 186, truncated: false };
}

/** A Wrapped for the demo, shaped like /api/wrapped's answer. */
export function demoWrapped(year) {
  const r = rng(year);
  const days = [];
  const start = Date.UTC(year, 0, 1), end = Date.UTC(year, 11, 31);
  const months = Array(12).fill(0), weekdays = Array(7).fill(0);
  for (let t = start; t <= end; t += DAY) {
    const d = new Date(t), m = d.getUTCMonth(), wd = d.getUTCDay();
    const busy = (m === 2 || m === 3 || m === 9) ? 1.8 : 1, weekend = wd === 0 || wd === 6 ? 0.55 : 1;
    const streak = m === 2 && d.getUTCDate() >= 3 && d.getUTCDate() <= 26; // a three-week run in March
    const n = r() < (streak ? 0 : 0.27) ? 0 : Math.max(streak ? 1 : 0, Math.round(r() * r() * 14 * busy * weekend));
    days.push([iso(t).slice(0, 10), n]); months[m] += n; weekdays[wd] += n;
  }
  const total = days.reduce((s, [, n]) => s + n, 0);
  let best = { days: 0, from: null, to: null }, run = 0, from = null;
  for (const [d, n] of days) { if (n) { if (!run) from = d; run++; if (run > best.days) best = { days: run, from, to: d }; } else run = 0; }
  const bd = days.reduce((b, d) => (d[1] > b[1] ? d : b));
  const maxAt = (a) => a.reduce((b, n, i) => (n > a[b] ? i : b), 0);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const bm = maxAt(months), bw = maxAt(weekdays);
  return {
    login: "demo-octo", name: "Demo Octo", avatarUrl: null, year, joinedYear: 2017,
    contributions: { total, commits: Math.round(total * 0.71), prs: 64, issues: 23, reviews: 41, reposCreated: 6, private: 212 },
    days, activeDays: days.filter(([, n]) => n).length, longestStreak: best,
    busiestDay: { date: bd[0], count: bd[1] }, busiestMonth: { month: bm, name: MONTHS[bm], count: months[bm] },
    busiestWeekday: { day: bw, name: WEEKDAYS[bw], count: weekdays[bw] }, months,
    weekendShare: Math.round(((weekdays[0] + weekdays[6]) / total) * 100) / 100,
    repos: [
      { name: "demo-octo/terminal-garden", commits: 412, stars: 1290, language: "Rust", color: "#dea584" },
      { name: "demo-octo/tiny-charts", commits: 233, stars: 341, language: "TypeScript", color: "#3178c6" },
      { name: "open-otters/otter-cli", commits: 151, stars: 5120, language: "Go", color: "#00ADD8" },
      { name: "demo-octo/dotfiles", commits: 98, stars: 44, language: "Shell", color: "#89e051" },
      { name: "demo-octo/notes-ml", commits: 61, stars: 12, language: "Python", color: "#3572A5" },
    ],
    languages: [
      { name: "Rust", color: "#dea584", commits: 412, share: 0.43 }, { name: "TypeScript", color: "#3178c6", commits: 233, share: 0.24 },
      { name: "Go", color: "#00ADD8", commits: 151, share: 0.16 }, { name: "Shell", color: "#89e051", commits: 98, share: 0.1 },
      { name: "Python", color: "#3572A5", commits: 61, share: 0.07 },
    ],
    newRepos: { count: 6, stars: 1403, top: "terminal-garden" },
    followers: 186, following: 171,
    follows: { gained: 58, lost: 9, followedBack: 12, unfollowed: 5 },
    archetype: { key: "polyglot", title: "The Polyglot", line: "5 languages in one year. Pick a favourite? Never." },
    demo: true,
  };
}
