// Charts drawn as SVG, so they stay sharp, follow the theme and need no library.
import { useEffect, useMemo, useRef, useState } from "react";
import { date, num } from "../lib/format.js";

const SERIES = [["followers", "Followers"], ["following", "Following"], ["mutuals", "Mutuals"]];

/** Followers, following and mutuals over time, from one row per snapshot day. */
export function HistoryChart({ rows }) {
  const [hover, setHover] = useState(null);
  const wrap = useRef(null), box = useRef(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w > 0) setW(Math.max(280, w)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 220, L = 44, R = 10, T = 12, B = 28;
  const geo = useMemo(() => {
    if (rows.length < 2) return null;
    const vals = rows.flatMap((d) => SERIES.map(([k]) => d[k]));
    let min = Math.min(...vals), max = Math.max(...vals);
    if (min === max) { min = Math.max(0, min - 2); max += 2; }
    const pad = (max - min) * 0.08; min = Math.max(0, Math.floor(min - pad)); max = Math.ceil(max + pad);
    const t0 = Date.parse(rows[0].day), t1 = Date.parse(rows[rows.length - 1].day);
    const x = (d) => L + ((Date.parse(d.day) - t0) / Math.max(1, t1 - t0)) * (W - L - R);
    const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);
    return { min, max, x, y };
  }, [rows, W]);
  if (!geo) return <p className="muted small chart-empty">The graph fills in once you've taken snapshots on two different days.</p>;
  const { min, max, x, y } = geo;
  const ticks = [...new Set([min, Math.round((min + max) / 2), max])];
  const move = (e) => {
    const rect = box.current.getBoundingClientRect(), px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    rows.forEach((d, i) => { if (Math.abs(x(d) - px) < Math.abs(x(rows[best]) - px)) best = i; });
    setHover(best);
  };
  const h = hover != null ? rows[hover] : null;
  const prev = hover > 0 ? rows[hover - 1] : null;
  const share = h ? x(h) / W : 0;
  // Beside the crosshair, never on it, so the hovered dots stay visible; it flips sides past the middle.
  const shift = share < 0.5 ? "14px" : "calc(-100% - 14px)";
  const delta = (k) => { if (!prev) return ""; const d = h[k] - prev[k]; return d ? ` (${d > 0 ? "+" : ""}${num(d)})` : ""; };
  const short = { day: "numeric", month: "short" };
  return (
    <div className="chart" ref={wrap} onPointerLeave={() => setHover(null)}>
      <div className="legend" aria-hidden="true">{SERIES.map(([k, label]) => <span key={k}><i className={`k-${k}`} />{label}</span>)}</div>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Followers went from ${num(rows[0].followers)} to ${num(rows[rows.length - 1].followers)} between ${date(rows[0].day)} and ${date(rows[rows.length - 1].day)}`} onPointerMove={move} onPointerDown={move}>
        {ticks.map((v) => <g key={v}><line className="gridline" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{num(v)}</text></g>)}
        <text x={L} y={H - 6}>{date(rows[0].day, short)}</text>
        <text x={W - R} y={H - 6} textAnchor="end">{date(rows[rows.length - 1].day, short)}</text>
        {h && <line className="cursor" x1={x(h)} x2={x(h)} y1={T} y2={H - B} />}
        {SERIES.map(([k]) => (
          <g key={k} className={`s-${k}`}>
            <polyline points={rows.map((d) => `${x(d).toFixed(1)},${y(d[k]).toFixed(1)}`).join(" ")} />
            {h ? <circle className="hover-dot" cx={x(h)} cy={y(h[k])} r="4.5" /> : <circle cx={x(rows[rows.length - 1])} cy={y(rows[rows.length - 1][k])} r="3.5" />}
          </g>
        ))}
      </svg>
      {h && (
        <div className="tip" style={{ left: `${share * 100}%`, transform: `translateX(${shift})` }} role="status">
          <b>{date(h.day)}</b><br />{SERIES.map(([k, label]) => <span key={k}>{label} {num(h[k])}{delta(k)}<br /></span>)}
        </div>
      )}
    </div>
  );
}

/** Steps from 0 to 4 for the contribution squares, by quarters of the busiest day. */
export const level = (n, max) => (!n ? 0 : Math.min(4, Math.ceil((n / Math.max(1, max)) * 4)));

/** The year as weeks of squares, like a contribution graph. */
export function Heatmap({ days, label = "Contributions" }) {
  const [hover, setHover] = useState(null);
  if (!days.length) return null;
  const max = Math.max(...days.map(([, n]) => n));
  const first = new Date(`${days[0][0]}T00:00:00Z`).getUTCDay();
  const cells = [...Array(first).fill(null), ...days];
  const weeks = Math.ceil(cells.length / 7), S = 11, G = 3;
  const W = weeks * (S + G), H = 7 * (S + G);
  return (
    <div className="heatmap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${num(days.reduce((s, [, n]) => s + n, 0))} in ${days.length} days`} onPointerLeave={() => setHover(null)}>
        {cells.map((c, i) => c && (
          <rect key={c[0]} x={Math.floor(i / 7) * (S + G)} y={(i % 7) * (S + G)} width={S} height={S} rx="2.5" className={`lv${level(c[1], max)}`}
            onPointerEnter={() => setHover(c)} />
        ))}
      </svg>
      <p className="muted small heat-note" aria-live="polite">{hover ? `${num(hover[1])} on ${date(hover[0], { weekday: "short", day: "numeric", month: "short" })}` : <span className="heat-key">Less <i className="lv0" /><i className="lv1" /><i className="lv2" /><i className="lv3" /><i className="lv4" /> More</span>}</p>
    </div>
  );
}

/** One bar per month. */
export function MonthBars({ months, highlight }) {
  const max = Math.max(1, ...months);
  const M = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  return (
    <div className="month-bars" role="img" aria-label="Contributions by month">
      {months.map((n, i) => (
        <div key={i} className={i === highlight ? "on" : ""}><span style={{ height: `${Math.max(3, (n / max) * 100)}%` }} /><small>{M[i]}</small></div>
      ))}
    </div>
  );
}

/** Rows of labelled bars. `items` are { name, value, color?, href? }. */
export function Bars({ items, format = num }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="bars">
      {items.map((it) => {
        const Tag = it.href ? "a" : "div";
        return (
          <Tag key={it.name} className="bar-row" href={it.href} target={it.href ? "_blank" : undefined} rel={it.href ? "noopener noreferrer" : undefined}>
            <span className="name">{it.name}</span>
            <span className="track"><span className="fill" style={{ width: `${(it.value / max) * 100}%`, background: it.color || undefined }} /></span>
            <span className="amount">{format(it.value)}</span>
          </Tag>
        );
      })}
    </div>
  );
}
