// The signed-in dashboard, and the demo, which is the same page with made-up data.
import { AlertDialog, Button, Flex, Progress, TextField } from "@radix-ui/themes";
import { ArrowLeftRight, Camera, Check, ChevronRight, Gift, LogOut, Search, UserCheck, UserMinus, UserPlus, Users, UserX, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { call, post, SIGNIN } from "../lib/client.js";
import { demoInsights, demoMe } from "../lib/demo.js";
import { ago, date, dateTime, num, plural } from "../lib/format.js";
import { compute, eligibility, kindLabel, LIMITS, TAB_ACTION, TABS } from "../lib/lists.js";
import { AccountGrid } from "./AccountList.jsx";
import { Avatar, BAR, Btn, Notice, SiteTheme, Spinner, Stat } from "./basics.jsx";
import { Bars, HistoryChart } from "./charts.jsx";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STAT_ICONS = { followers: Users, following: UserCheck, mutuals: ArrowLeftRight, notFollowingBack: UserMinus, youDontFollowBack: UserPlus, unfollowers: UserX };

export default function Dashboard({ demo = false }) {
  return <SiteTheme><Inner demo={demo} /></SiteTheme>;
}

function Inner({ demo }) {
  const [data, setData] = useState(() => (demo ? demoMe() : null));
  const [state, setState] = useState(demo ? "ready" : "loading"); // loading, ready, signedOut, unavailable, error
  const [notice, setNotice] = useState(null);
  const [status, setStatus] = useState("");
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    if (demo) return;
    const r = await call("/api/me");
    if (r.status === 401) return setState("signedOut");
    if (r.status === 503) return setState("unavailable");
    if (!r.ok) { setStatus(r.body.error || "Couldn't load your dashboard."); return setState("error"); }
    setData(r.body); setState("ready");
    return r.body;
  }, [demo]);

  useEffect(() => {
    if (demo) return;
    load().then((d) => {
      if (!d) return;
      const p = new URLSearchParams(location.search);
      if (d.user.needsReauth) setNotice({ warn: true, title: "Your GitHub sign-in has expired.", text: d.user.lastError || "Sign in again to take new snapshots. Your history is safe.", action: <Btn kind="primary" href={SIGNIN}>Sign in again</Btn> });
      else if (p.get("install") === "needed") setNotice(installNotice(d.installUrl));
      else if (p.get("setup_action") === "install" || p.get("installed")) setNotice({ good: true, title: "The My GH Stats app is installed.", text: "Unfollow and follow back are ready." });
      if (p.toString()) history.replaceState(null, "", location.pathname);
    });
  }, [demo, load]);

  async function snapshot() {
    if (demo) { setStatus("This is the demo, so nothing is fetched. Sign in to take a real snapshot."); return; }
    setSyncing(true); setStatus("");
    const r = await post("/api/sync");
    setSyncing(false);
    if (r.ok) {
      if (r.body.skipped) setStatus(r.body.message);
      else if (r.body.baseline) setStatus(`First snapshot saved: ${plural(r.body.counts.followers, "follower")} and ${num(r.body.counts.following)} following. Take another later to see who came and went.`);
      else setStatus(r.body.changes ? `Snapshot saved, with ${plural(r.body.changes, "change")} since the last one.` : "Snapshot saved. Nothing changed since the last one.");
      await load();
    } else if (r.status === 401 && r.body.reauth) {
      setNotice({ warn: true, title: r.body.error, action: <Btn kind="primary" href={SIGNIN}>Sign in again</Btn> });
    } else setStatus(r.body.error || "The snapshot didn't work. Try again in a moment.");
  }

  async function signOut() {
    if (demo) { location.href = "/"; return; }
    await post("/api/auth/logout");
    location.href = "/";
  }

  if (state === "loading") return <Skeleton />;
  if (state === "signedOut") return (
    <section className="panel gate">
      <h1>Sign in to see your dashboard</h1>
      <p className="muted">Your followers, mutuals, who doesn't follow back and who unfollowed you, from snapshots you take when you want.</p>
      <Flex gap="3" wrap="wrap" justify="center"><Btn kind="primary" size="3" href={SIGNIN}>Continue with GitHub</Btn><Btn size="3" href="/demo">Try the demo</Btn></Flex>
    </section>
  );
  if (state === "unavailable") return <Notice warn title="Sign-in isn't set up on this copy of My GH Stats.">You can still <a href="/">take a quick look</a> at any account, or open the <a href="/demo">demo</a>.</Notice>;
  if (state === "error") return <Notice warn title={status} action={<Btn onClick={() => location.reload()}>Try again</Btn>} />;

  const u = data.user;
  return (
    <>
      {demo && <Notice title="This is the demo, with made-up accounts." action={<Btn kind="primary" href={SIGNIN}>Continue with GitHub</Btn>}>Everything works the way it does for you, except nothing is fetched from or sent to GitHub.</Notice>}
      {notice && <Notice warn={notice.warn} good={notice.good} title={notice.title} action={notice.action}>{notice.text}</Notice>}
      <header className="dash-head">
        <Avatar url={u.avatarUrl} login={u.login} size={56} demo={demo} />
        <div className="who">
          <h1>{u.name || u.login}</h1>
          <p className="muted">@{u.login} · {u.lastSnapshotAt ? <>last snapshot <span title={dateTime(u.lastSnapshotAt)}>{ago(u.lastSnapshotAt)}</span></> : "no snapshot yet"}</p>
        </div>
        <div className="head-actions">
          <Btn kind="primary" onClick={snapshot} disabled={syncing} aria-busy={syncing}>{syncing ? <Spinner /> : <Camera size={16} aria-hidden="true" />}{syncing ? "Taking snapshot" : "Take a snapshot"}</Btn>
          <Btn href={demo ? "/wrapped?demo=1" : "/wrapped"}><Gift size={16} aria-hidden="true" />Wrapped</Btn>
          <Btn kind="quiet" onClick={signOut}><LogOut size={16} aria-hidden="true" />{demo ? "Leave demo" : "Sign out"}</Btn>
        </div>
      </header>
      {status && <p className="status-line" role="status">{status}</p>}
      {u.lastSnapshotAt ? <Body data={data} setData={setData} demo={demo} setNotice={setNotice} /> : <FirstSnapshot onTake={snapshot} busy={syncing} />}
      {!demo && <DataPanel />}
    </>
  );
}

function installNotice(url) {
  return {
    warn: true, title: "Install the My GH Stats app to turn on unfollow and follow back.",
    text: "GitHub only lets My GH Stats change who you follow once its app is installed on your account. It asks for no access to your repositories.",
    action: url ? <Btn kind="primary" href={url}>Install on GitHub</Btn> : "On GitHub, open the My GH Stats app page, choose Install, pick your account, then come back here.",
  };
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your dashboard">
      <div className="dash-head"><span className="skel circle" /><span className="skel line" style={{ width: 220 }} /></div>
      <div className="stats">{Array.from({ length: 6 }, (_, i) => <span key={i} className="skel stat-skel" />)}</div>
      <span className="skel block" />
    </div>
  );
}

function FirstSnapshot({ onTake, busy }) {
  return (
    <section className="panel first-snap">
      <Camera size={30} aria-hidden="true" />
      <h2>Take your first snapshot</h2>
      <p>My GH Stats saves your followers and following only when you ask. Take one now, and another whenever you're curious: each one is compared with the last, so you'll see who followed and who left in between.</p>
      <Btn kind="primary" size="3" onClick={onTake} disabled={busy}>{busy ? <Spinner /> : <Camera size={17} aria-hidden="true" />}{busy ? "Taking snapshot" : "Take my first snapshot"}</Btn>
      <p className="muted small">It reads your public follower lists from GitHub. Nothing runs in the background, ever.</p>
    </section>
  );
}

function Body({ data, setData, demo, setNotice }) {
  const view = useMemo(() => compute(data), [data]);
  const [tab, setTab] = useState(view.unfollowers.length ? "unfollowers" : "notFollowingBack");
  const listRef = useRef(null);
  const show = (key) => { setTab(key); const top = listRef.current.getBoundingClientRect().top + scrollY - BAR - 12; scrollTo({ top, behavior: "smooth" }); };

  return (
    <>
      <div className="stats six">
        {TABS.map(([key, label]) => {
          const Icon = STAT_ICONS[key];
          const sub = key === "unfollowers" ? "since your first snapshot" : key === "followers" ? gain(data.daily) : null;
          return <Stat key={key} icon={Icon} label={label} value={num(view[key].length)} sub={sub} tone={key === "unfollowers" && view[key].length ? "bad" : ""} onClick={() => show(key)} active={tab === key} />;
        })}
      </div>
      <div className="cols">
        <Recent view={view} events={data.events} demo={demo} />
        <section className="panel"><div className="panel-head"><h2>Over time</h2><span className="muted small">{plural(data.daily.length, "day")} with a snapshot</span></div><HistoryChart rows={data.daily} /></section>
      </div>
      <div ref={listRef}><Lists view={view} tab={tab} setTab={setTab} data={data} setData={setData} demo={demo} setNotice={setNotice} /></div>
      <Insights demo={demo} />
      <Timeline events={data.events} demo={demo} />
    </>
  );
}

/** "+12 since 3 Oct" under the follower count. */
function gain(daily) {
  if (daily.length < 2) return null;
  const d = daily[daily.length - 1].followers - daily[0].followers;
  return `${d > 0 ? "+" : ""}${num(d)} since ${date(daily[0].day, { day: "numeric", month: "short" })}`;
}

function Recent({ view, events, demo }) {
  const groups = [["followed_you", ["new follower", "new followers"], "good"], ["unfollowed_you", ["unfollowed you"], "bad"], ["you_followed", ["you followed"], ""], ["you_unfollowed", ["you unfollowed"], ""]]
    .map(([kind, [one, many = one], tone]) => [kind, one, many, tone, view.recent.filter((e) => e.kind === kind)]).filter((g) => g[4].length);
  return (
    <section className="panel">
      <div className="panel-head"><h2>Last 7 days</h2></div>
      {groups.length ? (
        <div className="recent">
          {groups.map(([kind, one, many, tone, list]) => (
            <div key={kind}>
              <p className={`recent-label ${tone}`}><b>{num(list.length)}</b> {list.length === 1 ? one : many}</p>
              <div className="chips">{list.slice(0, 12).map((e) => demo ? <span key={e.id + e.at} className="chip">{e.login}</span> : <a key={e.id + e.at} className="chip" href={`https://github.com/${e.login}`} target="_blank" rel="noopener noreferrer">{e.login}</a>)}{list.length > 12 && <span className="chip muted">+{list.length - 12}</span>}</div>
            </div>
          ))}
        </div>
      ) : <p className="muted">{events.length ? "No changes in the last week." : "Nothing to compare yet. Take another snapshot later, and changes show up here."}</p>}
    </section>
  );
}

function Lists({ view, tab, setTab, data, setData, demo, setNotice }) {
  const [query, setQuery] = useState("");
  const [types, setTypes] = useState(() => new Set());
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(() => new Map());
  const [confirming, setConfirming] = useState(false);
  const [run, setRun] = useState(null); // { action, total, done, errors, now, stopped }
  const stop = useRef(false);
  const tabsRef = useRef(null);
  useEffect(() => {
    const el = tabsRef.current?.querySelector('[aria-selected="true"]');
    const box = tabsRef.current;
    if (el && box && box.scrollWidth > box.clientWidth) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [tab]);
  const action = TAB_ACTION[tab], lim = LIMITS[action];
  const full = view[tab];

  const counts = useMemo(() => full.reduce((c, a) => ({ ...c, [a.type]: (c[a.type] || 0) + 1 }), {}), [full]);
  const q = query.trim().toLowerCase();
  const shown = full.filter((a) => (!q || a.login.toLowerCase().includes(q)) && (!types.size || types.has(a.type)));
  const canPick = full.some((a) => !eligibility(view, a, action));

  const changeTab = (key) => { if (run && !run.finished) return; setTab(key); setPicked(new Map()); setTypes(new Set()); };
  const toggle = (a, on) => setPicked((m) => {
    const n = new Map(m);
    if (on) { if (n.size >= lim.batch) return m; n.set(a.id, a); } else n.delete(a.id);
    return n;
  });

  async function go() {
    setConfirming(false);
    const people = [...picked.values()];
    stop.current = false;
    let st = { action, total: people.length, done: 0, errors: [], now: "" };
    setRun(st);
    const update = (patch) => { st = { ...st, ...patch }; setRun(st); };
    for (const a of people) {
      if (stop.current) { update({ now: "You stopped it." }); break; }
      update({ now: `@${a.login}` });
      if (demo) { await sleep(500); applyLocal(a); update({ done: st.done + 1 }); continue; }
      let r, retried = false;
      for (;;) {
        r = await post("/api/follow", { action, login: a.login });
        if (r.status === 429 && !r.body.limit && !retried && (r.body.retryAfter || 0) <= 60) {
          retried = true; const wait = Math.max(1, r.body.retryAfter || 1);
          update({ now: `GitHub asked to slow down. Waiting ${wait} seconds…` });
          await sleep(wait * 1000); continue;
        }
        break;
      }
      if (r.ok) { applyLocal(a); update({ done: st.done + 1 }); }
      else if (r.status === 409 || r.status === 404) update({ errors: [...st.errors, `@${a.login}: ${r.body.error || "skipped"}`] });
      else {
        if (r.body.needsInstall) setNotice(installNotice(r.body.installUrl || data.installUrl));
        else if (r.body.needsPermission) setNotice({ warn: true, title: r.body.error, text: "GitHub only adds it when you approve My GH Stats again. Your data stays.", action: <Btn kind="primary" onClick={reauthorize}>Re-authorize with GitHub</Btn> });
        else if (r.status === 401) setNotice({ warn: true, title: r.body.error || "Your GitHub sign-in expired.", action: <Btn kind="primary" href={SIGNIN}>Sign in again</Btn> });
        update({ now: r.body.error || "GitHub refused the change.", errors: [...st.errors, `@${a.login}: ${r.body.error || "failed"}`] });
        break;
      }
      await sleep(lim.gapMs);
    }
    update({ finished: true });
    setPicked(new Map()); setPicking(false);
  }

  function applyLocal(a) {
    setData((d) => {
      const following = action === "unfollow" ? d.following.filter((c) => c[1] !== a.id) : d.following.some((c) => c[1] === a.id) ? d.following : [...d.following, [a.login, a.id, a.type]];
      return { ...d, following, events: [{ kind: action === "follow" ? "you_followed" : "you_unfollowed", login: a.login, id: a.id, type: a.type, at: new Date().toISOString() }, ...d.events] };
    });
  }

  const verb = action === "follow" ? "Follow back" : "Unfollow";
  const running = run && !run.finished;
  return (
    <section className="panel lists">
      <div className="tabs" role="tablist" aria-label="Lists" ref={tabsRef}>
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={key === tab} onClick={() => changeTab(key)} disabled={running && key !== tab}>{label} <b>{num(view[key].length)}</b></button>
        ))}
      </div>
      <div className="toolbar">
        <TextField.Root className="search" type="search" placeholder="Filter by username" aria-label="Filter by username" value={query} onChange={(e) => setQuery(e.target.value)} spellCheck={false}>
          <TextField.Slot><Search size={15} aria-hidden="true" /></TextField.Slot>
        </TextField.Root>
        {Object.keys(counts).length > 1 && (
          <div className="chips" role="group" aria-label="Kinds of account">
            {Object.keys(counts).sort().map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={types.has(t)} onClick={() => setTypes((s) => { const n = new Set(s); n.has(t) ? n.delete(t) : n.add(t); return n; })}>{t === "Organization" ? "Orgs" : `${t}s`} {num(counts[t])}</button>
            ))}
          </div>
        )}
        {(canPick || picking) && <Btn className="pick-toggle" kind={picking ? "default" : "quiet"} onClick={() => { setPicking(!picking); setPicked(new Map()); }} disabled={running}>{picking ? <><X size={15} aria-hidden="true" />Done</> : <><Check size={15} aria-hidden="true" />{action === "follow" ? "Pick to follow back" : "Pick to unfollow"}</>}</Btn>}
      </div>
      {picking && <p className="muted small">{action === "follow" ? `Tick people who follow you, up to ${lim.batch} at a time. Each gets a notification from GitHub.` : `Tick accounts to unfollow, up to ${lim.batch} at a time. GitHub doesn't tell them.`}</p>}
      {shown.length ? (
        <AccountGrid list={shown} demo={demo} picking={picking} isPicked={(a) => picked.has(a.id)} why={(a) => eligibility(view, a, action)} onToggle={toggle} disabled={running} />
      ) : <p className="empty">{tab === "unfollowers" && !full.length ? "No unfollows recorded yet. They show up when a snapshot finds someone gone." : q || types.size ? "Nobody matches." : "Nobody here."}</p>}

      {picking && (
        <div className="action-bar">
          <span><b>{num(picked.size)}</b> picked <span className="muted">of up to {lim.batch}</span></span>
          <Btn kind="quiet" onClick={() => setPicked(new Map())} disabled={!picked.size}>Clear</Btn>
          <Btn kind={action === "unfollow" ? "danger" : "primary"} disabled={!picked.size} onClick={() => setConfirming(true)}>{verb}{picked.size ? ` ${num(picked.size)}` : ""}</Btn>
        </div>
      )}

      {run && (
        <div className="run" aria-live="polite">
          <div className="run-head">
            <strong>{running ? <><Spinner /> {action === "follow" ? "Following back" : "Unfollowing"} {num(Math.min(run.done + run.errors.length + 1, run.total))} of {num(run.total)}</> : `Done: ${num(run.done)} of ${num(run.total)} ${action === "follow" ? "followed back" : "unfollowed"}`}</strong>
            {running ? <Btn kind="quiet" onClick={() => { stop.current = true; }}>Stop</Btn> : <Btn kind="quiet" onClick={() => setRun(null)}>Close</Btn>}
          </div>
          <Progress value={((run.done + run.errors.length) / run.total) * 100} />
          {run.now && <p className="muted small">{run.now}</p>}
          {run.errors.length > 0 && <ul className="run-errors">{run.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      )}

      <AlertDialog.Root open={confirming} onOpenChange={setConfirming}>
        <AlertDialog.Content maxWidth="460px">
          <AlertDialog.Title size="4">{action === "follow" ? `Follow back ${plural(picked.size, "person", "people")}?` : `Unfollow ${plural(picked.size, "account")}?`}</AlertDialog.Title>
          <AlertDialog.Description size="2">
            {action === "follow" ? "My GH Stats will follow these people from your account. Each of them gets a notification from GitHub." : "My GH Stats will unfollow these accounts from your account. GitHub doesn't notify them, and you can follow them again later."}
          </AlertDialog.Description>
          <ul className="confirm-list">{[...picked.values()].map((a) => <li key={a.id}>@{a.login}</li>)}</ul>
          <p className="muted small">They go one at a time, about {lim.gapMs / 1000} seconds apart. To stay inside GitHub's rules, My GH Stats allows {lim.perHour} {action === "follow" ? "follows" : "unfollows"} an hour and {lim.perDay} a day.</p>
          <Flex gap="3" mt="4" justify="end">
            <AlertDialog.Cancel><Button variant="soft" color="gray">Cancel</Button></AlertDialog.Cancel>
            <AlertDialog.Action><Button color={action === "unfollow" ? "red" : "jade"} onClick={go}>{verb} {num(picked.size)}</Button></AlertDialog.Action>
          </Flex>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </section>
  );
}

async function reauthorize() {
  const r = await post("/api/auth/reauthorize");
  location.href = (r.ok && r.body.next) || SIGNIN;
}

function Insights({ demo }) {
  const [d, setD] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function load() {
    if (demo) { setD(demoInsights()); return; }
    setBusy(true); setErr("");
    const r = await call("/api/insights");
    setBusy(false);
    if (r.ok) setD(r.body); else setErr(r.body.error || "Couldn't load insights.");
  }
  const link = (login) => (demo ? undefined : `https://github.com/${login}`);
  const Chip = ({ login, children }) => (demo
    ? <span className="chip">{login} {children}</span>
    : <a className="chip" href={link(login)} target="_blank" rel="noopener noreferrer">{login} {children}</a>);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Follower insights</h2>
        {!d && <Btn onClick={load} disabled={busy}>{busy ? <><Spinner />Looking up followers</> : <>Load insights<ChevronRight size={15} aria-hidden="true" /></>}</Btn>}
      </div>
      {!d && <p className="muted small">Looks up each follower's own numbers on GitHub, for up to 3,000 followers. Nothing from this is saved.</p>}
      {err && <p className="bad small">{err}</p>}
      {d && (
        <>
          <dl className="facts three">
            <div><dt>Combined reach</dt><dd>{num(d.combinedReach)}<small>followers of your followers</small></dd></div>
            <div><dt>Typical follower</dt><dd>{num(d.medianFollowers)}<small>followers of their own (median)</small></dd></div>
            <div><dt>Looked at</dt><dd>{num(d.analysed)}<small>of {num(d.total)} followers{d.truncated ? ", the first 3,000" : ""}</small></dd></div>
          </dl>
          <div className="cols">
            <div><h3>Your most-followed followers</h3><Bars items={d.notable.map((a) => ({ name: a.login, value: a.followers, href: link(a.login) }))} /></div>
            <div>
              <h3>Likely follow-for-follow</h3>
              <p className="muted small">Accounts that follow lots of people but have few followers.</p>
              {d.followForFollow.length ? <div className="chips">{d.followForFollow.map((a) => <Chip key={a.login} login={a.login}><span className="muted">{num(a.following)} following</span></Chip>)}</div> : <p className="muted small">None.</p>}
              <h3>New accounts</h3>
              {d.newAccounts.length ? <div className="chips">{d.newAccounts.map((a) => <Chip key={a.login} login={a.login}><span className="muted">joined {date(a.createdAt)}</span></Chip>)}</div> : <p className="muted small">None from the last 90 days.</p>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function Timeline({ events, demo }) {
  const [all, setAll] = useState(false);
  const rows = all ? events : events.slice(0, 50);
  return (
    <section className="panel">
      <div className="panel-head"><h2>Timeline</h2><span className="muted small">Every change your snapshots found</span></div>
      {events.length ? (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Change</th><th>Account</th><th>Found</th></tr></thead>
              <tbody>{rows.map((e) => (
                <tr key={e.kind + e.id + e.at}>
                  <td><span className={`kind ${e.kind}`}>{kindLabel[e.kind] || e.kind}</span></td>
                  <td>{demo ? e.login : <a href={`https://github.com/${e.login}`} target="_blank" rel="noopener noreferrer">{e.login}</a>}</td>
                  <td className="muted">{dateTime(e.at)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {events.length > 50 && !all && <Btn kind="quiet" onClick={() => setAll(true)}>Show all {num(events.length)}</Btn>}
        </>
      ) : <p className="muted">No changes yet.</p>}
    </section>
  );
}

function DataPanel() {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function del() {
    setBusy(true);
    const r = await call("/api/account", { method: "DELETE" });
    if (r.ok) location.href = "/?signin=deleted";
    else { setBusy(false); setErr(r.body.error || "Couldn't delete your data. Try again."); }
  }
  return (
    <section className="panel danger-zone">
      <div className="panel-head"><h2>Your data</h2></div>
      <p className="muted">My GH Stats keeps your follower lists, the changes your snapshots found and a count for each snapshot day. Read exactly what's kept in the <a href="/privacy">privacy policy</a>. Deleting erases it all and removes My GH Stats' access on GitHub.</p>
      {err && <p className="bad small">{err}</p>}
      <AlertDialog.Root>
        <AlertDialog.Trigger><Button color="red" variant="outline" disabled={busy}>{busy ? <Spinner /> : null}Delete my data</Button></AlertDialog.Trigger>
        <AlertDialog.Content maxWidth="440px">
          <AlertDialog.Title size="4">Delete everything?</AlertDialog.Title>
          <AlertDialog.Description size="2">Your lists, snapshots and timeline are erased, and My GH Stats' access to your GitHub account is revoked. This can't be undone.</AlertDialog.Description>
          <Flex gap="3" mt="5" justify="end">
            <AlertDialog.Cancel><Button variant="soft" color="gray">Cancel</Button></AlertDialog.Cancel>
            <AlertDialog.Action><Button color="red" onClick={del}>Delete my data</Button></AlertDialog.Action>
          </Flex>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </section>
  );
}
