// Unit tests for the site's own logic in src/lib. Run: npm test
import assert from "node:assert";
import test from "node:test";
import { demoMe, demoWrapped } from "../src/lib/demo.js";
import { compute, eligibility } from "../src/lib/lists.js";
import { ago, plural } from "../src/lib/format.js";

const a = (login, id, type = "User") => [login, id, type];

test("lists: mutuals, who doesn't follow back, and unfollowers who haven't come back", () => {
  const now = Date.parse("2026-06-10T00:00:00Z");
  const d = {
    followers: [a("alice", 1), a("Bob", 2), a("carol", 3)],
    following: [a("bob", 2), a("dave", 4), a("acme", 5, "Organization")],
    events: [
      { kind: "followed_you", id: 6, login: "erin", type: "User", at: "2026-06-09T00:00:00Z" },
      { kind: "unfollowed_you", id: 6, login: "erin", type: "User", at: "2026-06-05T00:00:00Z" },
      { kind: "unfollowed_you", id: 7, login: "frank", type: "User", at: "2026-06-08T00:00:00Z" },
      { kind: "unfollowed_you", id: 3, login: "carol", type: "User", at: "2026-05-01T00:00:00Z" },
    ],
  };
  const v = compute(d, now);
  assert.deepStrictEqual(v.mutuals.map((x) => x.login), ["Bob"]);
  assert.deepStrictEqual(v.notFollowingBack.map((x) => x.login), ["acme", "dave"]);
  assert.deepStrictEqual(v.youDontFollowBack.map((x) => x.login), ["alice", "carol"]);
  // erin came back later, carol follows again, so only frank is an unfollower now.
  assert.deepStrictEqual(v.unfollowers.map((x) => x.login), ["frank"]);
  assert.strictEqual(v.recent.length, 3, "only the last 7 days count as recent");
  assert.strictEqual(eligibility(v, { id: 1 }, "follow"), "");
  assert.strictEqual(eligibility(v, { id: 2 }, "follow"), "already following");
  assert.strictEqual(eligibility(v, { id: 4 }, "follow"), "doesn't follow you");
  assert.strictEqual(eligibility(v, { id: 1 }, "unfollow"), "you don't follow");
});

test("the demo looks like the API and is the same on every visit", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const one = demoMe(now), two = demoMe(now);
  assert.deepStrictEqual(one, two);
  assert.ok(one.followers.length > 100 && one.following.length > 100);
  assert.ok(compute(one, now).unfollowers.length >= 3);
  const w = demoWrapped(2026);
  assert.strictEqual(w.days.length, 365);
  assert.strictEqual(w.contributions.total, w.days.reduce((s, [, n]) => s + n, 0));
  assert.strictEqual(demoWrapped(2024).days.length, 366, "leap years have a day more");
});

test("words and numbers", () => {
  assert.strictEqual(plural(1, "follower"), "1 follower");
  assert.strictEqual(plural(1200, "follower"), "1,200 followers");
  const now = Date.parse("2026-06-10T12:00:00Z");
  assert.strictEqual(ago("2026-06-10T11:59:30Z", now), "just now");
  assert.strictEqual(ago("2026-06-10T09:00:00Z", now), "3 hours ago");
  assert.strictEqual(ago("2026-06-09T06:00:00Z", now), "yesterday");
});
