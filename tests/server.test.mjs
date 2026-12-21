import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { website } from "../server/index.mjs";
import { classify, connector } from "../server/gemini.mjs";
const origin = "https://shop.example";
async function setup(t, connect, extra = {}) {
  const s = website({ ALLOWED_ORIGINS: origin, ...extra }, connect);
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  t.after(() => s.close());
  const base = "http://127.0.0.1:" + s.address().port;
  const request = (overrides = {}, from = origin) =>
    fetch(base + "/api/voice", {
      method: "POST",
      headers: { origin: from, "content-type": "application/json" },
      body: JSON.stringify({
        sdp: "v=0",
        session: crypto.randomUUID(),
        site: "general",
        resume: false,
        ...overrides,
      }),
    });
  return { base, request };
}
test("no API secrets, unknown origin or invalid payload", async (t) => {
  const { base, request } = await setup(t, () => {
    throw Error("should never call");
  });
  assert.equal(
    (await request({}, "https://shop.example.unrelated.example")).status,
    403,
  );
  assert.equal((await request({ sdp: "not an offer" })).status, 400);
  assert.equal((await request({ sdp: "v=0" + "a".repeat(90000) })).status, 413);
  for (const file of [
    "/.env",
    "/server/index.mjs",
    "/assets/../.git/config",
    "/package.json",
  ]) {
    assert.equal((await fetch(base + file)).status, 404);
  }
});
test("quota and billing errors have a safe visitor message", async (t) => {
  for (const status of [429, 402])
    assert.equal(classify(status).message, "quota");
  const adapter = connector("private", async () =>
    Response.json(
      { error: { message: "Private billing data. Credits exhausted." } },
      { status: 403 },
    ),
  );
  const { request } = await setup(t, adapter);
  const res = await request();
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { error: "quota" });
});
test("reconnect only within the same site and cap new calls", async (t) => {
  const keys = [];
  const { request } = await setup(
    t,
    async (site, offer, id) => {
      keys.push(id);
      return { sdp: "v=0 test", id: "private-session" };
    },
    { DAILY_CALLS: 1 },
  );
  const session = crypto.randomUUID();
  const initial = await (await request({ session })).json();
  assert.ok(initial.remainingMs <= 180000);
  assert.ok(!("id" in initial));
  assert.equal(
    (await request({ session, site: "rooms", resume: true })).status,
    410,
  );
  assert.equal((await request({ session, resume: true })).status, 200);
  assert.deepEqual(keys, [undefined, "private-session"]);
  assert.equal((await request()).status, 429);
});
test("unconfigured provider leaves the catalogue available", async (t) => {
  const { base, request } = await setup(t);
  assert.deepEqual(await (await request()).json(), { error: "configuration" });
  assert.equal((await fetch(base + "/healthz")).status, 200);
});
