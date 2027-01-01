// The small controls every page shares, on top of Radix Themes.
import { Button, Callout, IconButton, SegmentedControl, Theme } from "@radix-ui/themes";
import { Info, TriangleAlert } from "lucide-react";

/** The height of the bar that stays at the top of the page. The same as --bar in global.css. */
export const BAR = 61;

/** Wraps each React root. Light or dark comes from the class on <html> (see Base.astro). */
export const SiteTheme = ({ children }) => (
  <Theme accentColor="iris" grayColor="slate" radius="large" panelBackground="solid" hasBackground={false} appearance="inherit">{children}</Theme>
);

const KINDS = {
  default: { variant: "surface", color: "gray", highContrast: true }, primary: { variant: "solid", color: "iris" },
  quiet: { variant: "ghost", color: "gray" }, danger: { variant: "outline", color: "red" }, lime: { variant: "solid", color: "lime", highContrast: true },
};
/** A button, or a link that looks like one when it has an `href`. */
export function Btn({ kind = "default", icon = false, size = "2", href, children, className, ...props }) {
  const Tag = icon ? IconButton : Button;
  const look = { ...KINDS[kind], size, className: [className, `btn-${kind}`].filter(Boolean).join(" ") };
  return href ? <Tag asChild {...look}><a href={href} {...props}>{children}</a></Tag> : <Tag type="button" {...look} {...props}>{children}</Tag>;
}

/** Pick one of a few views. Each item is named for screen readers as well, since Radix draws the label twice. */
export const Choice = ({ label, value, options, onChange, size = "2" }) => (
  <div className="seg-wrap">
    <SegmentedControl.Root size={size} aria-label={label} value={String(value)} onValueChange={(v) => onChange(options.find(([x]) => String(x) === v)[0])}>
      {options.map(([v, text]) => <SegmentedControl.Item key={v} value={String(v)} aria-label={typeof text === "string" ? text : undefined}>{text}</SegmentedControl.Item>)}
    </SegmentedControl.Root>
  </div>
);

export function Stat({ icon: Icon, label, value, sub, tone = "", onClick, active }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className={`stat ${tone}`} onClick={onClick} type={onClick ? "button" : undefined} aria-pressed={onClick ? Boolean(active) : undefined}>
      <span className="label">{Icon && <Icon aria-hidden="true" />}{label}</span>
      <span className="value">{value}</span>
      {sub ? <span className="sub">{sub}</span> : <span />}
    </Tag>
  );
}

export function Notice({ warn, good, icon: Icon = warn ? TriangleAlert : Info, title, children, action }) {
  return (
    <Callout.Root className={`notice${good ? " good" : ""}`} color={warn ? "amber" : good ? "grass" : "gray"} highContrast={!warn && !good} role={warn ? "alert" : "status"}>
      <Callout.Icon><Icon size={17} aria-hidden="true" /></Callout.Icon>
      <div className="notice-text">{title && <strong>{title}</strong>}{children && <div>{children}</div>}{action && <div className="notice-act">{action}</div>}</div>
    </Callout.Root>
  );
}

const hue = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/** A GitHub avatar. The demo draws initials instead, so it never shows a real person's picture. */
export function Avatar({ id, login, url, size = 32, demo }) {
  if (demo || (!id && !url)) {
    return <span className="avatar initials" style={{ width: size, height: size, fontSize: size * 0.4, "--h": hue(login) }} aria-hidden="true">{String(login || "?").slice(0, 1).toUpperCase()}</span>;
  }
  const src = url ? `${url}${url.includes("?") ? "&" : "?"}s=${size * 2}` : `https://avatars.githubusercontent.com/u/${id}?v=4&s=${size * 2}`;
  return <img className="avatar" src={src} alt="" width={size} height={size} loading="lazy" decoding="async" />;
}

export const Spinner = () => <span className="spinner" aria-hidden="true" />;
