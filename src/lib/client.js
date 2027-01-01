// Calls to this site's own functions in api/. Every answer is { ok, status, body }, and never throws.
export async function call(path, opts = {}) {
  try {
    const res = await fetch(path, { credentials: "same-origin", ...opts, headers: { accept: "application/json", ...(opts.headers || {}) } });
    let body = null;
    try { body = await res.json(); } catch { /* no JSON */ }
    return { ok: res.ok, status: res.status, body: body || {} };
  } catch {
    return { ok: false, status: 0, body: { error: "Couldn't reach My GH Stats. Check your connection and try again." } };
  }
}

export const post = (path, data) => call(path, {
  method: "POST", headers: { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data),
});

/** Who is signed in, and whether this copy of the site offers sign-in at all. Asked once per page. */
let config = null;
export const getConfig = () => (config ||= call("/api/config").then((r) => (r.ok ? r.body : { signIn: false, signedIn: false })));

export const SIGNIN = "/api/auth/login";
