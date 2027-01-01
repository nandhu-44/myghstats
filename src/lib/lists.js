// The lists on the dashboard, worked out from what /api/me returns.
const byLogin = (a, b) => a.login.toLowerCase().localeCompare(b.login.toLowerCase());
const unpack = (c) => ({ login: c[0], id: c[1], type: c[2] });

export const TABS = [
  ["notFollowingBack", "Not following back"],
  ["youDontFollowBack", "You don't follow back"],
  ["mutuals", "Mutuals"],
  ["unfollowers", "Unfollowed you"],
  ["followers", "Followers"],
  ["following", "Following"],
];

/** What picking people on each list does. */
export const TAB_ACTION = { notFollowingBack: "unfollow", following: "unfollow", mutuals: "unfollow", unfollowers: "unfollow", youDontFollowBack: "follow", followers: "follow" };

/** The same limits the server enforces (lib/config.mjs), so the page can explain them up front. */
export const LIMITS = { unfollow: { batch: 10, perHour: 100, perDay: 300, gapMs: 1500 }, follow: { batch: 10, perHour: 20, perDay: 50, gapMs: 3000 } };

export function compute(d, now = Date.now()) {
  const followers = d.followers.map(unpack).sort(byLogin);
  const following = d.following.map(unpack).sort(byLogin);
  const fol = new Set(followers.map((a) => a.id)), ing = new Set(following.map((a) => a.id));
  // Unfollowed you: the latest follow event for that account is an unfollow, and they still don't follow you.
  const last = new Map();
  for (const e of d.events.slice().reverse()) if (e.kind === "unfollowed_you" || e.kind === "followed_you") last.set(e.id, e);
  const unfollowers = [...last.values()]
    .filter((e) => e.kind === "unfollowed_you" && !fol.has(e.id))
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((e) => ({ login: e.login, id: e.id, type: e.type, when: e.at }));
  const recent = d.events.filter((e) => Date.parse(e.at) >= now - 7 * 86400e3);
  return {
    followers, following,
    mutuals: followers.filter((a) => ing.has(a.id)),
    notFollowingBack: following.filter((a) => !fol.has(a.id)),
    youDontFollowBack: followers.filter((a) => !ing.has(a.id)),
    unfollowers, recent,
  };
}

/** Why an account can't be picked for this action, or "" if it can. */
export function eligibility(view, a, action) {
  const ing = view.following.some((x) => x.id === a.id), fol = view.followers.some((x) => x.id === a.id);
  if (action === "unfollow") return ing ? "" : "you don't follow";
  if (!fol) return "doesn't follow you";
  return ing ? "already following" : "";
}

export const kindLabel = { followed_you: "Followed you", unfollowed_you: "Unfollowed you", you_followed: "You followed", you_unfollowed: "You unfollowed" };
