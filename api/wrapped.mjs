// GET /api/wrapped?year=2026[&login=<username>]: a year on GitHub, for the signed-in person or any
// public account, using the signed-in person's own GitHub sign-in. Worked out on request, not stored.
import { signInConfigured } from "../lib/config.mjs";
import { fail, handle, json } from "../lib/http.mjs";
import { rateLimit } from "../lib/ratelimit.mjs";
import { currentUser } from "../lib/session.mjs";
import { ReauthError, accessTokenFor } from "../lib/snapshot.mjs";
import { getStore } from "../lib/store.mjs";
import { FIRST_YEAR, defaultYear, fetchWrapped, summarizeWrapped } from "../lib/wrapped.mjs";

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

export const GET = handle(async (request) => {
  if (!signInConfigured()) return fail(503, "Sign-in isn't set up on this site yet.");
  const params = new URL(request.url).searchParams;
  const year = params.has("year") ? Number(params.get("year")) : defaultYear();
  if (!Number.isInteger(year) || year < FIRST_YEAR || year > new Date().getUTCFullYear()) return fail(400, "Pick a year from 2008 to this year.");
  const asked = (params.get("login") || "").replace(/^@/, "");
  if (asked && !LOGIN.test(asked)) return fail(400, "That isn't a GitHub username.");

  const store = await getStore();
  const user = await currentUser(request, store);
  if (!user) return fail(401, "You're not signed in.");
  const limited = await rateLimit(store, "wrapped", user.id);
  if (limited) return limited;
  const login = asked || user.login, own = login.toLowerCase() === String(user.login).toLowerCase();
  try {
    const token = await accessTokenFor(store, user);
    const gh = await fetchWrapped(login, year, token);
    if (!gh) return fail(404, `GitHub has no account @${login}.`);
    const events = own ? await store.getEvents(user.id, 100000) : null;
    return json(summarizeWrapped(gh, year, events));
  } catch (e) {
    if (e instanceof ReauthError) return fail(401, e.message, { reauth: true });
    if (e.rateLimited) return fail(429, "GitHub's rate limit is used up for now. Try again later.");
    if (e.name === "GitHubError") return fail(/Could not resolve to a User/i.test(e.message) ? 404 : 502, /Could not resolve/i.test(e.message) ? `GitHub has no account @${login}.` : e.message);
    throw e;
  }
});
