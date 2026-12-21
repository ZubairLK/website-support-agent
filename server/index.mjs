import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { Failure, connector } from "./gemini.mjs";

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
};
const positive = (value, otherwise) =>
  Number.isSafeInteger(+value) && +value > 0 ? +value : otherwise;
const format = /^[a-f0-9-]{36}$/i;

async function readOffer(req) {
  const parts = [];
  let bytes = 0;
  for await (const data of req) {
    bytes += data.length;
    if (bytes > 80000) throw new Failure("invalid", 413);
    parts.push(data);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString());
  } catch {
    throw new Failure("invalid", 400);
  }
}

export function website(
  env = process.env,
  connect = connector(env.GEMINI_API_KEY),
) {
  const origins = new Set(
    (env.ALLOWED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const seconds = Math.min(600, positive(env.SESSION_SECONDS, 180));
  const perHour = positive(env.CALLS_PER_HOUR, 10);
  const dayLimit = positive(env.DAILY_CALLS, 60);
  const sessions = new Map(),
    clients = new Map();
  let day = 0,
    total = 0;
  function admit(req, time) {
    const today = Math.floor(time / 86400000);
    if (day !== today) {
      day = today;
      total = 0;
    }
    if (total >= dayLimit) throw new Failure("limit", 429);
    for (const [key, c] of clients) if (c.expires <= time) clients.delete(key);
    const address =
      (env.RAILWAY_ENVIRONMENT_ID &&
        req.headers["x-forwarded-for"]?.split(",").at(-1)?.trim()) ||
      req.socket.remoteAddress;
    const client = clients.get(address) ?? {
      expires: time + 3600000,
      count: 0,
    };
    if (client.count >= perHour) throw new Failure("limit", 429);
    client.count++;
    total++;
    clients.set(address, client);
  }
  return createServer(async (req, res) => {
    const path = (req.url || "/").split("?")[0];
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    const json = (code, data) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (path === "/healthz") return json(200, { ok: true });
    if (path === "/api/voice") {
      const from = req.headers.origin;
      const own = "https://" + req.headers.host;
      const localOrigin =
        from === "http://" + req.headers.host &&
        /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(from);
      if (
        !from ||
        from === "null" ||
        !(origins.has(from) || from === own || localOrigin)
      )
        return json(403, { error: "origin" });
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Origin", from);
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
      }
      if (
        req.method !== "POST" ||
        !req.headers["content-type"]?.startsWith("application/json")
      )
        return json(400, { error: "invalid" });
      try {
        const data = await readOffer(req);
        const { site, sdp, session, resume } = data || {};
        if (
          !format.test(session) ||
          typeof site !== "string" ||
          !/^[a-zA-Z0-9_-]{1,64}$/.test(site) ||
          typeof sdp !== "string" ||
          !sdp.startsWith("v=0") ||
          typeof resume !== "boolean"
        )
          throw new Failure("invalid", 400);
        const time = Date.now();
        for (const [k, v] of sessions) if (v.until <= time) sessions.delete(k);
        const key = [from, site, session].join("|");
        let entry = sessions.get(key);
        if (resume && !entry) throw new Failure("expired", 410);
        if (!resume && entry) throw new Failure("busy", 409);
        if (!entry) {
          admit(req, time);
          entry = { until: time + seconds * 1000, reconnects: 0 };
          sessions.set(key, entry);
        }
        if (entry.busy) throw new Failure("busy", 409);
        if (entry.reconnects++ >= 8) throw new Failure("limit", 429);
        entry.busy = true;
        try {
          const result = await connect(sdp, entry.id);
          entry.id = result.id;
          return json(200, {
            sdp: result.sdp,
            remainingMs: Math.max(0, entry.until - Date.now()),
          });
        } finally {
          entry.busy = false;
        }
      } catch (error) {
        const problem =
          error instanceof Failure ? error : new Failure("unavailable");
        return json(problem.status, { error: problem.message });
      }
    }
    if (!["GET", "HEAD"].includes(req.method))
      return json(405, { error: "method" });
    const file =
      {
        "/": "gifts.html",
        "/gifts/": "gifts.html",
        "/cars/": "cars.html",
        "/rooms/": "rooms.html",
      }[path] ?? path.slice(1);
    if (
      file !== "notices.txt" &&
      !/^(?:assets\/)?[a-zA-Z0-9_-]+\.(html|css|js|png|woff2|webp)$/.test(file)
    )
      return json(404, { error: "not found" });
    try {
      const body = await readFile(join("dist", file));
      if (file === "widget.js")
        res.setHeader("Access-Control-Allow-Origin", "*");
      if (file.startsWith("assets/"))
        res.setHeader("Cache-Control", "public,max-age=3600");
      res.writeHead(200, {
        "Content-Type": types[extname(file)] ?? "text/plain; charset=utf-8",
        "Content-Length": body.length,
      });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      return json(404, { error: "not found" });
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const port = positive(process.env.PORT, 4321);
  website().listen(port, "0.0.0.0", () =>
    console.log("Voice demos ready on port " + port),
  );
}
