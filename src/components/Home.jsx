// The live parts of the home page: the sign-in button, which knows if you're signed in, and the quick look.
import { TextField } from "@radix-ui/themes";
import { ArrowRight, Gift, LayoutDashboard, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { call, getConfig, SIGNIN } from "../lib/client.js";
import { num } from "../lib/format.js";
import { TABS } from "../lib/lists.js";
import { AccountGrid } from "./AccountList.jsx";
import { Avatar, Btn, Notice, SiteTheme, Spinner } from "./basics.jsx";

const MESSAGES = {
  cancelled: "Sign-in was cancelled on GitHub.",
  expired: "That sign-in link expired. Try again.",
  failed: "GitHub sign-in didn't work. Try again in a moment.",
  unavailable: "Sign-in isn't set up on this copy of My GH Stats.",
  deleted: "Your data was deleted, and My GH Stats no longer has access to your GitHub account.",
  busy: "Too many sign-in attempts from your network. Wait a few minutes and try again.",
  blocked: "This GitHub account can't use My GH Stats. If you think that's a mistake, open an issue on GitHub.",
};

const GitHubMark = () => <svg viewBox="0 0 16 16" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" /></svg>;

export function AccountCta() {
  const [cfg, setCfg] = useState(null);
  const [message] = useState(() => (typeof location !== "undefined" ? MESSAGES[new URLSearchParams(location.search).get("signin")] : null));
  useEffect(() => { getConfig().then(setCfg); }, []);
  const signedIn = cfg && cfg.signedIn;
  return (
    <SiteTheme>
      <div className="cta">
        {message && <Notice warn={!/deleted/.test(message)}>{message}</Notice>}
        <div className="cta-row">
          {signedIn ? (
            <>
              <Btn kind="primary" size="4" href="/dashboard"><LayoutDashboard size={19} aria-hidden="true" />Open your dashboard</Btn>
              <Btn size="4" href="/wrapped"><Gift size={19} aria-hidden="true" />Your Wrapped</Btn>
            </>
          ) : (
            <>
              <Btn kind="primary" size="4" href={SIGNIN}><GitHubMark />Continue with GitHub</Btn>
              <Btn size="4" href="/demo">Try the demo<ArrowRight size={18} aria-hidden="true" /></Btn>
            </>
          )}
        </div>
        <p className="muted small cta-note">{signedIn ? `Signed in as @${cfg.login}.` : <>Free and open source. Nothing changes on your account unless you pick people to unfollow or follow back. By continuing, you agree to the <a href="/terms">terms</a> and <a href="/privacy">privacy policy</a>.</>}</p>
      </div>
    </SiteTheme>
  );
}

const GH = "https://api.github.com";
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/** A lookup. Signed in, it goes through our server with your own GitHub sign-in; signed out, straight to GitHub. */
async function gh(path, viaServer) {
  const r = viaServer
    ? await call("/api/lookup?path=" + encodeURIComponent(path))
    : await fetch(GH + path, { headers: { accept: "application/vnd.github+json" } }).then(async (res) => ({ ok: res.ok, status: res.status, body: await res.json().catch(() => ({})), limit: res.headers.get("x-ratelimit-remaining") })).catch(() => ({ ok: false, status: 0, body: {} }));
  if (r.ok) return r.body;
  if (r.status === 404) throw new Error("GitHub has no account with that name.");
  if (r.status === 403 || r.status === 429) throw new Error(viaServer ? (r.body.error || "You've made a lot of lookups. Try again in a while.") : "GitHub's limit for lookups without signing in is used up for this hour. Sign in for far more.");
  throw new Error(r.body.error || r.body.message || "GitHub didn't answer. Try again in a moment.");
}

async function all(login, kind, onPage) {
  const out = [];
  for (let page = 1; page <= 50; page++) {
    const batch = await gh(`/users/${login}/${kind}?per_page=100&page=${page}`, true);
    out.push(...batch.map((a) => ({ login: a.login, id: a.id, type: a.type })));
    onPage(out.length);
    if (batch.length < 100) break;
  }
  return out.sort((a, b) => a.login.toLowerCase().localeCompare(b.login.toLowerCase()));
}

export function QuickLook() {
  const [cfg, setCfg] = useState(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const [res, setRes] = useState(null);
  const [tab, setTab] = useState("notFollowingBack");
  const pending = useRef(null);
  useEffect(() => {
    const u = new URLSearchParams(location.search).get("user");
    if (u && LOGIN.test(u)) { setName(u); pending.current = u; }
    getConfig().then(setCfg);
  }, []);
  const full = Boolean(cfg && cfg.signedIn);
  // A ?user= link looks the account up as soon as we know whether you're signed in.
  useEffect(() => { if (cfg && pending.current) { const u = pending.current; pending.current = null; look(null, u); } }, [cfg]);
  const tryName = (u) => { setName(u); look(null, u); };

  async function look(e, typed = name) {
    e?.preventDefault();
    const login = typed.trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//i, "").replace(/\/.*$/, "");
    if (!LOGIN.test(login)) { setErr("That isn't a GitHub username."); return; }
    setErr(""); setRes(null); setBusy("Looking them up");
    try {
      const user = await gh(`/users/${login}`, full);
      if (full) {
        const followers = await all(user.login, "followers", (n) => setBusy(`Reading followers: ${num(n)} of ${num(user.followers)}`));
        const following = await all(user.login, "following", (n) => setBusy(`Reading following: ${num(n)} of ${num(user.following)}`));
        const fol = new Set(followers.map((a) => a.id)), ing = new Set(following.map((a) => a.id));
        setRes({ user, full: true, lists: { followers, following, mutuals: followers.filter((a) => ing.has(a.id)), notFollowingBack: following.filter((a) => !fol.has(a.id)), youDontFollowBack: followers.filter((a) => !ing.has(a.id)) } });
      } else {
        const [followers, following] = await Promise.all([gh(`/users/${user.login}/followers?per_page=12`), gh(`/users/${user.login}/following?per_page=12`)]);
        setRes({ user, full: false, followers, following });
      }
      const u = new URL(location.href); u.searchParams.set("user", user.login); history.replaceState(null, "", u);
    } catch (ex) { setErr(ex.message); }
    setBusy("");
  }

  const tabs = TABS.filter(([k]) => k !== "unfollowers");
  return (
    <SiteTheme>
      <form className="lookup" onSubmit={look} role="search">
        <TextField.Root size="3" className="addr" placeholder="username" aria-label="GitHub username" value={name} onChange={(e) => setName(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" enterKeyHint="go">
          <TextField.Slot><Search size={17} aria-hidden="true" /><span className="addr-prefix" aria-hidden="true">github.com/</span></TextField.Slot>
        </TextField.Root>
        <Btn size="3" type="submit" disabled={Boolean(busy)}>{busy ? <Spinner /> : null}Look up</Btn>
      </form>
      <p className="muted small">{full ? "Full lists for any account, with your GitHub sign-in. Nothing about them is saved." : "Counts and a few accounts from each list, straight from GitHub. Sign in for full lists."}</p>
      {busy && <p className="status-line" role="status"><Spinner /> {busy}</p>}
      {err && <p className="bad" role="alert">{err}</p>}
      {res && (
        <div className="look-result">
          <a className="look-profile" href={res.user.html_url} target="_blank" rel="noopener noreferrer">
            <Avatar url={res.user.avatar_url} login={res.user.login} size={52} />
            <span><b>{res.user.name || res.user.login}</b><span className="muted">@{res.user.login}{res.user.type !== "User" ? ` · ${res.user.type}` : ""}</span></span>
          </a>
          <div className="stats three">
            <div className="stat"><span className="label">Followers</span><span className="value">{num(res.user.followers)}</span><span /></div>
            <div className="stat"><span className="label">Following</span><span className="value">{num(res.user.following)}</span><span /></div>
            <div className="stat"><span className="label">Public repos</span><span className="value">{num(res.user.public_repos)}</span><span /></div>
          </div>
          {res.full ? (
            <>
              <div className="tabs" role="tablist" aria-label="Lists">{tabs.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={k === tab} onClick={() => setTab(k)}>{label} <b>{num(res.lists[k].length)}</b></button>)}</div>
              {res.lists[tab].length ? <AccountGrid list={res.lists[tab]} limit={600} /> : <p className="empty">Nobody here.</p>}
            </>
          ) : (
            <>
              <div className="cols">
                <div><h3>Followers</h3>{res.followers.length ? <AccountGrid list={res.followers} /> : <p className="muted small">None.</p>}</div>
                <div><h3>Following</h3>{res.following.length ? <AccountGrid list={res.following} /> : <p className="muted small">None.</p>}</div>
              </div>
              <div className="locked">
                <div><b>See who doesn't follow back, and who unfollowed.</b><p className="muted small">Sign in for every follower of any account, your mutuals, and snapshots that catch unfollows.</p></div>
                <Btn kind="primary" href={SIGNIN}><GitHubMark />Continue with GitHub</Btn>
              </div>
            </>
          )}
          {res.full && (res.user.followers > 5000 || res.user.following > 5000) && <p className="muted small">Lists stop at 5,000 accounts each.</p>}
        </div>
      )}
      {!res && !busy && <p className="muted small try">Try <button type="button" className="linkish" onClick={() => tryName("octocat")}>octocat</button>, or your own username.</p>}
    </SiteTheme>
  );
}

