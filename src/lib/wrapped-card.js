// Draws a Wrapped as a picture to save or share: a story (1080 × 1920) or a square post (1080 × 1080).
import { date, num } from "./format.js";

export const FORMATS = { story: [1080, 1920], square: [1080, 1080] };
const SANS = '"Space Grotesk Variable", "Space Grotesk", system-ui, sans-serif';
const MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';
const RAMP = ["#1f1f1f", "#064e3b", "#059669", "#10b981", "#6ee7b7"];

async function fonts() {
  try { await Promise.all([document.fonts.load(`700 80px ${SANS}`), document.fonts.load(`500 40px ${SANS}`), document.fonts.load(`700 80px ${MONO}`)]); } catch { /* the stand-in fonts are fine */ }
}

function fit(c, text, max, size, weight = 700, family = SANS) {
  let s = size;
  do { c.font = `${weight} ${s}px ${family}`; s -= 2; } while (c.measureText(text).width > max && s > 20);
  return s + 2;
}

function round(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

/** The summary of a year as a canvas. */
export async function drawCard(s, format = "story") {
  await fonts();
  const [W, H] = FORMATS[format], tall = format === "story";
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), P = 84;
  // Background: near-black with an emerald glow and a cobalt one.
  c.fillStyle = "#0a0a0a"; c.fillRect(0, 0, W, H);
  const g1 = c.createRadialGradient(W * 0.15, H * 0.08, 0, W * 0.15, H * 0.08, W * 0.9); g1.addColorStop(0, "rgba(16,185,129,.5)"); g1.addColorStop(1, "rgba(16,185,129,0)");
  c.fillStyle = g1; c.fillRect(0, 0, W, H);
  const g2 = c.createRadialGradient(W * 0.95, H * 0.9, 0, W * 0.95, H * 0.9, W * 0.7); g2.addColorStop(0, "rgba(37,99,235,.35)"); g2.addColorStop(1, "rgba(37,99,235,0)");
  c.fillStyle = g2; c.fillRect(0, 0, W, H);

  let y = tall ? 150 : 110;
  c.fillStyle = "#6ee7b7"; c.font = `700 ${tall ? 34 : 28}px ${MONO}`; c.textBaseline = "alphabetic";
  c.fillText(`GITHUB WRAPPED ${s.year}`, P, y);
  c.fillStyle = "rgba(245,245,245,.7)"; c.font = `500 ${tall ? 40 : 32}px ${SANS}`;
  c.fillText(`@${s.login}`, P, y += tall ? 66 : 52);

  // The title.
  c.fillStyle = "#ffffff";
  const title = s.archetype.title;
  const ts = fit(c, title, W - P * 2, tall ? 104 : 84);
  c.font = `700 ${ts}px ${SANS}`;
  c.fillText(title, P, y += tall ? 150 : 110);

  // The big number.
  y += tall ? 190 : 140;
  c.fillStyle = "#6ee7b7"; c.font = `800 ${fit(c, num(s.contributions.total), W - P * 2, tall ? 210 : 150, 800, MONO)}px ${MONO}`;
  c.fillText(num(s.contributions.total), P - 6, y);
  c.fillStyle = "rgba(245,245,245,.75)"; c.font = `500 ${tall ? 40 : 32}px ${SANS}`;
  c.fillText("contributions", P, y += tall ? 64 : 50);

  // Four facts.
  const facts = [
    ["Longest streak", s.longestStreak.days ? `${num(s.longestStreak.days)} days` : "None"],
    ["Biggest day", s.busiestDay ? date(s.busiestDay.date, { day: "numeric", month: "short" }) : "None"],
    ["Top language", s.languages[0]?.name || "None"],
    ["Active days", num(s.activeDays)],
  ];
  const cw = (W - P * 2 - 28) / 2, ch = tall ? 170 : 128;
  y += tall ? 70 : 44;
  facts.forEach(([label, value], i) => {
    const x = P + (i % 2) * (cw + 28), yy = y + Math.floor(i / 2) * (ch + 28);
    c.fillStyle = "rgba(255,255,255,.07)"; round(c, x, yy, cw, ch, 28); c.fill();
    c.fillStyle = "rgba(245,245,245,.65)"; c.font = `500 ${tall ? 30 : 24}px ${SANS}`; c.fillText(label, x + 30, yy + (tall ? 58 : 46));
    c.fillStyle = "#ffffff"; c.font = `700 ${fit(c, value, cw - 60, tall ? 54 : 42)}px ${SANS}`; c.fillText(value, x + 30, yy + (tall ? 128 : 98));
  });
  y += ch * 2 + 28;

  // The year as squares, if there's room.
  if (tall && s.days.length) {
    const max = Math.max(1, ...s.days.map(([, n]) => n));
    const first = new Date(`${s.days[0][0]}T00:00:00Z`).getUTCDay();
    const cells = [...Array(first).fill(null), ...s.days], weeks = Math.ceil(cells.length / 7);
    const gap = 4, size = (W - P * 2 - gap * (weeks - 1)) / weeks;
    const top = y + 80;
    cells.forEach((d, i) => {
      if (!d) return;
      const lv = !d[1] ? 0 : Math.min(4, Math.ceil((d[1] / max) * 4));
      c.fillStyle = RAMP[lv]; round(c, P + Math.floor(i / 7) * (size + gap), top + (i % 7) * (size + gap), size, size, 3); c.fill();
    });
  }

  // Where it came from.
  c.fillStyle = "rgba(245,245,245,.55)"; c.font = `500 ${tall ? 30 : 24}px ${SANS}`;
  c.fillText(location.host.replace(/^www\./, ""), P, H - (tall ? 90 : 64));
  c.textAlign = "right"; c.fillText("My GH Stats", W - P, H - (tall ? 90 : 64)); c.textAlign = "left";
  return cv;
}

export const cardBlob = (cv) => new Promise((r) => cv.toBlob(r, "image/png"));
