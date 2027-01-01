// Local development that mimics Vercel: the functions in api/ on API_PORT (3001), and Astro's dev server for the
// pages, which hands /api to them (see astro.config.mjs).
//   GHFS_MEMORY_STORE=1 AUTH_SECRET=... GITHUB_CLIENT_ID=... GITHUB_CLIENT_SECRET=... npm run dev
// Without a database URL, GHFS_MEMORY_STORE=1 keeps data in memory until the server stops.
// The tests use startDevServer alone; it also serves a built site from dist/, after `npm run build`.
import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const ROOT = resolve(new URL("..", import.meta.url).pathname);
const PUBLIC = join(ROOT, "dist");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
};

async function toRequest(req, origin) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  const body = chunks.length && !["GET", "HEAD"].includes(req.method) ? Buffer.concat(chunks) : undefined;
  return new Request(new URL(req.url, origin), { method: req.method, headers, body });
}

async function sendResponse(res, response) {
  const headers = {};
  response.headers.forEach((v, k) => { if (k !== "set-cookie") headers[k] = v; });
  const cookies = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
  if (cookies.length) headers["set-cookie"] = cookies;
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}

/** The function file for an /api path, like Vercel: an exact match, or a [param].mjs file in the same folder. */
async function apiFile(pathname) {
  const file = normalize(join(ROOT, pathname.replace(/\/+$/, "") + ".mjs"));
  if (!file.startsWith(join(ROOT, "api") + "/")) return null;
  try { await stat(file); return file; } catch { /* try a dynamic segment */ }
  try {
    const dynamic = (await readdir(dirname(file))).find((n) => /^\[[A-Za-z0-9_]+\]\.mjs$/.test(n));
    return dynamic ? join(dirname(file), dynamic) : null;
  } catch { return null; }
}

async function handleApi(req, res, pathname, origin) {
  const file = await apiFile(pathname);
  if (!file) return notFound(res);
  const mod = await import(pathToFileURL(file).href);
  const fn = mod[req.method];
  if (!fn) { res.writeHead(405, { allow: Object.keys(mod).join(", ") }); return res.end(); }
  await sendResponse(res, await fn(await toRequest(req, origin)));
}

async function handleStatic(res, pathname) {
  const path = extname(pathname) ? pathname : join(pathname, "index.html");
  const file = normalize(join(PUBLIC, path));
  if (!file.startsWith(PUBLIC)) return notFound(res);
  try {
    const data = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch { notFound(res); }
}

function notFound(res) { res.writeHead(404, { "content-type": "text/plain" }); res.end("Not found"); }

export function startDevServer(port = Number(process.env.PORT) || 3000) {
  const server = createServer(async (req, res) => {
    const origin = `http://${req.headers.host || `localhost:${port}`}`;
    const { pathname } = new URL(req.url, origin);
    try {
      if (pathname.startsWith("/api/")) await handleApi(req, res, pathname, origin);
      else await handleStatic(res, pathname);
    } catch (e) {
      console.error(e);
      if (!res.headersSent) res.writeHead(500);
      res.end("Server error");
    }
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apiPort = Number(process.env.API_PORT) || 3001;
  await startDevServer(apiPort);
  console.log(`My GH Stats functions on http://localhost:${apiPort}`);
  const astro = spawn("npx", ["astro", "dev"], { stdio: "inherit", env: { ...process.env, API_PORT: String(apiPort) } });
  astro.on("exit", (code) => process.exit(code ?? 0));
}
