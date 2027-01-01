// GitHub Wrapped: a year on GitHub as a story, with a summary below it and pictures to share.
import { Select, TextField } from "@radix-ui/themes";
import { CalendarDays, ChevronLeft, ChevronRight, Download, Link2, Pause, Play, RotateCcw, Share2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { call, getConfig, SIGNIN } from "../lib/client.js";
import { demoWrapped } from "../lib/demo.js";
import { date, num, pct, plural } from "../lib/format.js";
import { cardBlob, drawCard } from "../lib/wrapped-card.js";
import { Avatar, Btn, Notice, SiteTheme, Spinner } from "./basics.jsx";
import { Bars, Heatmap, level, MonthBars } from "./charts.jsx";

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const SECONDS = 6;
const defaultYear = () => { const d = new Date(); return d.getUTCMonth() === 0 ? d.getUTCFullYear() - 1 : d.getUTCFullYear(); };

export default function Wrapped() {
  return <SiteTheme><Inner /></SiteTheme>;
}

function Inner() {
  const [cfg, setCfg] = useState(null);
  const [demo, setDemo] = useState(false);
  const [year, setYear] = useState(defaultYear);
  const [who, setWho] = useState(""), [typed, setTyped] = useState("");
  const [data, setData] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const y = Number(p.get("year")), u = p.get("user") || "";
    if (y >= 2008 && y <= new Date().getUTCFullYear()) setYear(y);
    if (LOGIN.test(u)) { setWho(u); setTyped(u); }
    setDemo(p.get("demo") === "1");
    getConfig().then(setCfg);
  }, []);

  const load = useCallback(async () => {
    setErr(""); setBusy(true);
    if (demo) { await new Promise((r) => setTimeout(r, 350)); setData(demoWrapped(year)); setBusy(false); return; }
    const q = new URLSearchParams({ year: String(year) }); if (who) q.set("login", who);
    const r = await call(`/api/wrapped?${q}`);
    setBusy(false);
    if (r.ok) setData(r.body); else { setData(null); setErr(r.body.error || "Couldn't make this Wrapped. Try again in a moment."); }
  }, [demo, year, who]);

  const ready = demo || (cfg && cfg.signedIn);
  useEffect(() => {
    if (!ready) return;
    load();
    const u = new URL(location.href);
    u.searchParams.set("year", String(year));
    if (who) u.searchParams.set("user", who); else u.searchParams.delete("user");
    history.replaceState(null, "", u);
  }, [ready, load, year, who]);

  if (!demo && !cfg) return <p className="status-line"><Spinner /> One moment</p>;
  if (!ready) return (
    <section className="panel gate wrapped-gate">
      <CalendarDays size={30} aria-hidden="true" />
      <h2>Sign in to open your Wrapped</h2>
      <p className="muted">GitHub only shares contribution details with signed-in apps, so My GH Stats needs your sign-in to read them. Nothing from your Wrapped is saved.</p>
      <div className="cta-row"><Btn kind="primary" size="3" href={SIGNIN}>Continue with GitHub</Btn><Btn size="3" href="/wrapped?demo=1">See a demo Wrapped</Btn></div>
    </section>
  );

  const firstYear = Math.max(2008, data?.joinedYear || 2008), last = new Date().getUTCFullYear();
  const years = Array.from({ length: last - firstYear + 1 }, (_, i) => String(last - i));
  return (
    <>
      {demo && <Notice title="This is a demo Wrapped, for a made-up account." action={<Btn kind="primary" href={SIGNIN}>Get yours</Btn>} />}
      <div className="wrap-controls">
        <Select.Root value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <Select.Trigger aria-label="Year" />
          <Select.Content position="popper">{years.map((y) => <Select.Item key={y} value={y}>{y}</Select.Item>)}</Select.Content>
        </Select.Root>
        {!demo && (
          <form className="wrap-who" onSubmit={(e) => { e.preventDefault(); const v = typed.trim().replace(/^@/, ""); if (!v || LOGIN.test(v)) setWho(v); else setErr("That isn't a GitHub username."); }}>
            <TextField.Root placeholder={`Anyone's username (yours: ${cfg.login})`} aria-label="GitHub username" value={typed} onChange={(e) => setTyped(e.target.value)} spellCheck={false} autoCapitalize="off" />
            <Btn type="submit">See their Wrapped</Btn>
            {who && <Btn kind="quiet" onClick={() => { setWho(""); setTyped(""); }}>Back to mine</Btn>}
          </form>
        )}
      </div>
      {err && <Notice warn title={err} />}
      {busy && !data && <div className="wrap-loading"><Spinner /> Counting {who ? `@${who}'s` : "your"} {year}</div>}
      {data && <Result s={data} busy={busy} own={!who} />}
    </>
  );
}

// ------------------------------------------------------------------ slides

function slidesFor(s, own) {
  const c = s.contributions, name = s.name || s.login, you = own ? "You" : name;
  const list = [
    { id: "intro", tone: "emerald", body: <><Avatar url={s.avatarUrl} login={s.login} size={92} demo={s.demo} /><p className="kicker">GitHub Wrapped</p><h2 className="huge">{s.year}</h2><p className="lead">{own ? `${name}, here's your year in code.` : `Here's ${name}'s year in code.`}</p></> },
    { id: "total", tone: "ink", body: <><p className="kicker">{you} made</p><p className="giant"><CountUp n={c.total} /></p><p className="lead">contributions in {s.year}{c.private ? `, ${num(c.private)} of them in private places` : ""}.</p><p className="note">{you === "You" ? "You" : "They"} showed up on {plural(s.activeDays, "day")}.</p></> },
  ];
  if (s.busiestDay) list.push({ id: "year", tone: "grid", body: <><p className="kicker">The whole year</p><MiniGrid days={s.days} /><p className="lead">The biggest day was <b>{date(s.busiestDay.date, { weekday: "long", day: "numeric", month: "long" })}</b>, with {plural(s.busiestDay.count, "contribution")}.</p></> });
  if (s.longestStreak.days >= 2) list.push({ id: "streak", tone: "mint", body: <><p className="kicker">Longest streak</p><p className="giant"><CountUp n={s.longestStreak.days} /></p><p className="lead">days in a row, from {date(s.longestStreak.from, { day: "numeric", month: "short" })} to {date(s.longestStreak.to, { day: "numeric", month: "short" })}.</p></> });
  if (s.busiestMonth) list.push({ id: "rhythm", tone: "coral", body: <><p className="kicker">Rhythm</p><h2 className="big">{s.busiestMonth.name}</h2><p className="lead">was the busiest month, and <b>{s.busiestWeekday.name}s</b> the busiest day of the week.</p><MonthBars months={s.months} highlight={s.busiestMonth.month} /><p className="note">{pct(s.weekendShare)} of it happened at weekends.</p></> });
  list.push({ id: "kinds", tone: "ink", body: <><p className="kicker">What it was</p><div className="tiles">{[["Commits", c.commits], ["Pull requests", c.prs], ["Issues", c.issues], ["Reviews", c.reviews]].map(([l, n]) => <div key={l}><b>{num(n)}</b><span>{l}</span></div>)}</div>{c.reposCreated > 0 && <p className="note">Plus {plural(c.reposCreated, "new repository", "new repositories")}.</p>}</> });
  if (s.languages.length) list.push({ id: "langs", tone: "emerald", body: <><p className="kicker">Top language</p><h2 className="big">{s.languages[0].name}</h2><div className="lang-bars">{s.languages.map((l) => <div key={l.name}><span className="dot" style={{ background: l.color || "#888" }} /><span>{l.name}</span><span className="bar"><i style={{ width: pct(l.share), background: l.color || undefined }} /></span><b>{pct(l.share)}</b></div>)}</div></> });
  if (s.repos.length) list.push({ id: "repos", tone: "cobalt", body: <><p className="kicker">Where the work went</p><ol className="repo-list">{s.repos.slice(0, 5).map((r) => <li key={r.name}><span className="repo-name">{r.name}</span><span>{plural(r.commits, "commit")}</span></li>)}</ol></> });
  if (own && s.follows && (s.follows.gained || s.follows.lost)) list.push({ id: "people", tone: "mint", body: <><p className="kicker">Your people</p><p className="giant">+{num(s.follows.gained)}</p><p className="lead">new followers found by your snapshots{s.follows.lost ? `, and ${num(s.follows.lost)} who left` : ""}.</p><p className="note">{num(s.followers)} followers now.</p></> });
  else if (s.newRepos.count) list.push({ id: "made", tone: "mint", body: <><p className="kicker">Fresh repos</p><p className="giant">{num(s.newRepos.count)}</p><p className="lead">public {s.newRepos.count === 1 ? "repository" : "repositories"} started in {s.year}{s.newRepos.stars ? `, with ${plural(s.newRepos.stars, "star")} so far` : ""}.</p></> });
  list.push({ id: "title", tone: "finale", body: <><p className="kicker">{s.year} in one line</p><h2 className="big">{s.archetype.title}</h2><p className="lead">{s.archetype.line}</p></> });
  return list;
}

/** A number that counts up from zero when its slide appears. */
function CountUp({ n }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(n); return; }
    let frame; const start = performance.now(), ms = 1100;
    const step = (t) => { const k = Math.min(1, (t - start) / ms); setV(Math.round(n * (1 - Math.pow(1 - k, 3)))); if (k < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [n]);
  return num(v);
}

function MiniGrid({ days }) {
  const max = Math.max(1, ...days.map(([, n]) => n));
  const first = new Date(`${days[0][0]}T00:00:00Z`).getUTCDay();
  const cells = [...Array(first).fill(null), ...days];
  return <div className="mini-grid" aria-hidden="true">{cells.map((d, i) => <i key={i} className={d ? `lv${level(d[1], max)}` : "blank"} style={{ animationDelay: `${Math.floor(i / 7) * 12}ms` }} />)}</div>;
}

function Story({ slides }) {
  const [at, setAt] = useState(0), [paused, setPaused] = useState(false);
  const still = useMemo(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const held = useRef(0), box = useRef(null);
  const go = useCallback((d) => setAt((i) => Math.max(0, Math.min(slides.length - 1, i + d))), [slides.length]);
  useEffect(() => { setAt(0); }, [slides]);
  useEffect(() => {
    if (paused || still || at >= slides.length - 1) return;
    const t = setTimeout(() => go(1), SECONDS * 1000);
    return () => clearTimeout(t);
  }, [at, paused, still, go, slides.length]);
  useEffect(() => {
    const key = (e) => {
      if (!box.current || !box.current.matches(":hover, :focus-within")) return;
      if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else if (e.key === " ") { e.preventDefault(); setPaused((p) => !p); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [go]);
  const slide = slides[at];
  const down = () => { held.current = Date.now(); };
  const up = (e) => {
    if (Date.now() - held.current > 350) return; // a long press only pauses
    const r = box.current.getBoundingClientRect();
    go(e.clientX - r.left < r.width / 3 ? -1 : 1);
  };
  return (
    <div className="story" ref={box} tabIndex={0} aria-roledescription="story" aria-label={`Slide ${at + 1} of ${slides.length}`}>
      <div className="story-bars" aria-hidden="true">{slides.map((s, i) => <i key={s.id} className={i < at ? "done" : i === at ? (paused || still ? "now still" : "now") : ""} style={{ "--s": `${SECONDS}s` }} />)}</div>
      <div key={slide.id} className={`slide tone-${slide.tone}`} onPointerDown={down} onPointerUp={up}>
        <div className="slide-body">{slide.body}</div>
      </div>
      <div className="story-nav">
        <button type="button" onClick={() => go(-1)} disabled={!at} aria-label="Previous slide"><ChevronLeft size={20} /></button>
        <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"}>{paused || still ? <Play size={18} /> : <Pause size={18} />}</button>
        {at < slides.length - 1
          ? <button type="button" onClick={() => go(1)} aria-label="Next slide"><ChevronRight size={20} /></button>
          : <button type="button" onClick={() => setAt(0)} aria-label="Start again"><RotateCcw size={18} /></button>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ result

function Result({ s, busy, own }) {
  const slides = useMemo(() => slidesFor(s, own), [s, own]);
  const c = s.contributions;
  return (
    <div className={`wrap-result${busy ? " dim" : ""}`}>
      <div className="wrap-stage">
        <Story slides={slides} />
        <Share s={s} own={own} />
      </div>
      <section className="panel">
        <div className="panel-head"><h2>{s.year} at a glance</h2><span className="muted small">@{s.login}</span></div>
        <div className="stats four">
          {[["Contributions", c.total], ["Active days", s.activeDays], ["Longest streak", s.longestStreak.days], ["Pull requests", c.prs]].map(([l, v]) => <div key={l} className="stat"><span className="label">{l}</span><span className="value">{num(v)}</span><span /></div>)}
        </div>
        <Heatmap days={s.days} />
      </section>
      <div className="cols">
        <section className="panel"><div className="panel-head"><h2>Languages</h2></div>{s.languages.length ? <Bars items={s.languages.map((l) => ({ name: l.name, value: l.commits, color: l.color }))} format={(n) => plural(n, "commit")} /> : <p className="muted">No public commits with a language.</p>}</section>
        <section className="panel"><div className="panel-head"><h2>Repositories</h2></div>{s.repos.length ? <Bars items={s.repos.map((r) => ({ name: r.name, value: r.commits, href: s.demo ? undefined : `https://github.com/${r.name}` }))} format={(n) => plural(n, "commit")} /> : <p className="muted">No public repositories with commits.</p>}</section>
      </div>
      <p className="muted small">From GitHub's contribution data, counted in UTC. Private contributions are counted but never named, and nothing here is saved.</p>
    </div>
  );
}

function Share({ s, own }) {
  const [said, setSaid] = useState(""), [busy, setBusy] = useState(""), [preview, setPreview] = useState(null);
  useEffect(() => {
    let url = null, gone = false;
    drawCard(s, "square").then(cardBlob).then((b) => { if (!gone && b) { url = URL.createObjectURL(b); setPreview(url); } });
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
  }, [s]);
  const file = (fmt) => `gh-stats-wrapped-${s.login}-${s.year}-${fmt}.png`;
  const note = (t) => { setSaid(t); setTimeout(() => setSaid(""), 3000); };
  async function download(fmt) {
    setBusy(fmt);
    const blob = await cardBlob(await drawCard(s, fmt));
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: file(fmt) });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setBusy("");
  }
  async function share() {
    setBusy("share");
    const text = `${own ? "My" : `@${s.login}'s`} ${s.year} on GitHub: ${num(s.contributions.total)} contributions. ${s.archetype.title}.`;
    const url = link();
    try {
      const blob = await cardBlob(await drawCard(s, "story"));
      const f = new File([blob], file("story"), { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text, url });
      else if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); note("Copied to share"); }
    } catch { /* cancelled */ }
    setBusy("");
  }
  function link() {
    const u = new URL(`${location.origin}/wrapped`); u.searchParams.set("year", String(s.year));
    if (!s.demo) u.searchParams.set("user", s.login); else u.searchParams.set("demo", "1");
    return u.toString();
  }
  async function copy() {
    try { await navigator.clipboard.writeText(link()); note("Link copied"); } catch { note("Couldn't copy"); }
  }
  return (
    <aside className="share">
      <h2>Share it</h2>
      <p className="muted small">Pictures are made on your device. Private repositories never appear in them.</p>
      {preview ? <img className="share-preview" src={preview} alt={`The square picture: ${s.archetype.title}, ${num(s.contributions.total)} contributions in ${s.year}`} /> : <span className="share-preview" aria-hidden="true" />}
      <div className="share-btns">
        <Btn kind="signal" onClick={share} disabled={Boolean(busy)}>{busy === "share" ? <Spinner /> : <Share2 size={16} aria-hidden="true" />}Share</Btn>
        <Btn onClick={() => download("story")} disabled={Boolean(busy)}>{busy === "story" ? <Spinner /> : <Download size={16} aria-hidden="true" />}Story picture</Btn>
        <Btn onClick={() => download("square")} disabled={Boolean(busy)}>{busy === "square" ? <Spinner /> : <Download size={16} aria-hidden="true" />}Square picture</Btn>
        <Btn kind="quiet" onClick={copy}><Link2 size={16} aria-hidden="true" />Copy link</Btn>
      </div>
      <p className="said" role="status">{said}</p>
    </aside>
  );
}
