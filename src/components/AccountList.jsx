// A grid of accounts: avatars, names and what kind of account each is. With `picking`, each has a box to tick.
import { Avatar } from "./basics.jsx";
import { dateTime } from "../lib/format.js";

const typeClass = (t) => String(t || "User").toLowerCase();

export function AccountGrid({ list, demo, picking, isPicked, why, onToggle, disabled, limit }) {
  const shown = limit ? list.slice(0, limit) : list;
  return (
    <ul className="accts">
      {shown.map((a) => {
        const inner = (
          <>
            <Avatar id={a.id} login={a.login} demo={demo} />
            <span className="login">{a.login}</span>
            {a.when ? <span className="when">{dateTime(a.when)}</span> : a.type !== "User" && <span className={`type ${typeClass(a.type)}`}>{a.type === "Organization" ? "Org" : a.type}</span>}
          </>
        );
        if (picking) {
          const blocked = why(a);
          return (
            <li key={a.id}>
              <label className={`acct pick${blocked ? " off" : ""}${isPicked(a) ? " on" : ""}`} title={blocked || a.login}>
                <input type="checkbox" checked={isPicked(a)} disabled={Boolean(blocked) || disabled} onChange={(e) => onToggle(a, e.target.checked)} aria-label={a.login} />
                {inner}
                {blocked && <span className="why">{blocked}</span>}
              </label>
            </li>
          );
        }
        return (
          <li key={a.id}>
            {demo
              ? <span className="acct">{inner}</span>
              : <a className="acct" href={`https://github.com/${a.login}`} target="_blank" rel="noopener noreferrer">{inner}</a>}
          </li>
        );
      })}
    </ul>
  );
}
