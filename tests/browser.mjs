// Headless, muted, deterministic WebRTC fixture. No cloud calls or real microphones.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { chromium } from "playwright";
import { website } from "../server/index.mjs";
import { Failure } from "../server/gemini.mjs";

async function serve(app) {
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  return "http://127.0.0.1:" + app.address().port;
}
const host = createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end(`<h1>External website</h1>
  <p data-voice-ignore>PRIVATE</p><input value="PRIVATE">
  <button id="unsafe">Buy now</button>
  <button data-voice-allow id="safe">View options</button><script>
  document.body.onclick=e=>{if(e.target.id)window.pressed=e.target.id}
  </script><script src="${base}/widget.js" defer></script>`);
});
const external = await serve(host);
let quota = true,
  calls = 0;
const server = website({ ALLOWED_ORIGINS: external }, async (_, __, id) => {
  calls++;
  if (quota) throw new Failure("quota", 429);
  return { sdp: "test", id: id ?? crypto.randomUUID() };
});
const base = await serve(server);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--mute-audio"],
});
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 920 },
  reducedMotion: "reduce",
});
const errors = [];
ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
await ctx.addInitScript(() => {
  if (location.protocol === "about:") return;
  window.outputs = {};
  navigator.mediaDevices.getUserMedia = async () => {
    window.mic = new AudioContext().createMediaStreamDestination().stream;
    return window.mic;
  };
  window.RTCPeerConnection = class {
    iceGatheringState = "complete";
    localDescription = { sdp: "v=0 fake offer" };
    addTrack() {}
    async createOffer() {}
    async setLocalDescription() {}
    async setRemoteDescription() {
      this.stream.readyState = "open";
      this.stream.onopen();
    }
    createDataChannel() {
      const stream = (this.stream = {
        send(raw) {
          const msg = JSON.parse(raw);
          if (msg.event_type === "function_result")
            window.outputs[msg.call_id] = msg.result;
        },
      });
      window.voice = (name, target) => {
        const call_id = crypto.randomUUID();
        stream.onmessage({
          data: JSON.stringify({
            call_id,
            event_type: "function_call",
            name,
            arguments:
              name === "apply_filters" ? { choices: target } : { target },
          }),
        });
        return call_id;
      };
      window.outOfCredit = () =>
        stream.onmessage({
          data: JSON.stringify({
            event_type: "interaction.failed",
            error: { status: "RESOURCE_EXHAUSTED" },
          }),
        });
      return stream;
    }
    close() {}
  };
});
async function invoke(p, name, target) {
  const id = await p.evaluate(([n, t]) => window.voice(n, t), [name, target]);
  await p.waitForFunction((key) => !!window.outputs[key], id, {
    timeout: 16000,
  });
  return p.evaluate((key) => window.outputs[key], id);
}
const button = (p, name) => p.getByRole("button", { name, exact: true });
const apply = async (p, ...pairs) => {
  const result = await invoke(
    p,
    "apply_filters",
    pairs.map(([filter, value]) => ({ filter, value })),
  );
  assert.ok(result.applied, result.error);
  return result;
};
const launch = async (p) => {
  await button(p, "Ask by voice").click();
  await button(p, "Start talking").click();
};
const click = async (p, matcher, tool = "click") => {
  const { controls } = await invoke(p, "inspect_page");
  const item = controls.find((c) => matcher.test(c.label));
  assert.ok(item, "Missing " + matcher);
  const result = await invoke(p, tool, item.id);
  assert.ok(!result.error, JSON.stringify(result));
  return result;
};
const ready = (p) => button(p, "Mute microphone").waitFor({ timeout: 6000 });
const end = async (p) => {
  await button(p, "End call").click();
  await button(p, "Ask by voice").waitFor();
};
try {
  const p = await ctx.newPage();
  await p.goto(external);
  await launch(p);
  await p.getByRole("alert").waitFor({ timeout: 4000 });
  assert.match(await p.getByRole("alert").innerText(), /still browse/);
  assert.equal(
    await p.evaluate(() => window.mic.getTracks()[0].readyState),
    "ended",
  );
  quota = false;
  await button(p, "Try again").click();
  await ready(p);
  const read = await invoke(p, "inspect_page");
  assert.ok(!JSON.stringify(read).includes("PRIVATE"));
  assert.ok(
    (await invoke(p, "apply_filters", [{ filter: "Order", value: "Buy now" }]))
      .error,
  );
  assert.ok((await click(p, /Buy now/)).manualOnly);
  assert.equal(await p.evaluate(() => window.pressed), undefined);
  await click(p, /View options/);
  assert.equal(await p.evaluate(() => window.pressed), "safe");
  await p.evaluate(() => window.outOfCredit());
  await p.getByRole("alert").waitFor();
  assert.match(await p.getByRole("alert").innerText(), /still browse/);
  assert.equal(
    await p.evaluate(() => window.mic.getTracks()[0].readyState),
    "ended",
  );
  await button(p, "Close").click();
  await button(p, "Buy now").click();
  assert.equal(await p.evaluate(() => window.pressed), "unsafe");
  console.log(
    "PASS third-party embed, click scope, protected inputs, quota errors, retry and mic release",
  );
  await p.goto(base);
  await launch(p);
  await ready(p);
  assert.equal((await invoke(p, "inspect_page")).filters.length, 6);
  assert.equal(await p.locator("article").count(), 12);
  await apply(
    p,
    ["Interest", "Tea"],
    ["Interest", "Coffee"],
    ["Material", "Ceramic"],
    ["Sort", "Lowest price"],
  );
  assert.deepEqual(await p.locator("article h3").allTextContents(), [
    "Sunday stripe mug",
    "Blush tea set",
    "Slow coffee set",
  ]);
  await apply(p, ["Interest", "Tea"], ["Occasion", "Wedding"]);
  assert.deepEqual(await p.locator("article h3").allTextContents(), [
    "Blush tea set",
  ]);
  await p.locator(".product-image").click();
  await p.locator(".details").waitFor();
  await p.getByRole("link", { name: "Back to gifts" }).click();
  await p.locator(".filters").waitFor();
  assert.equal(await p.locator("article").count(), 1);
  await button(p, "Clear all filters").click();
  await click(p, /^Garden$/);
  await apply(p, ["Delivery", "Arrives tomorrow"], ["Budget", "Under £50"]);
  assert.equal(await p.locator("article").count(), 1);
  await click(p, /^Add Sage/);
  await click(p, /^Open basket/);
  assert.equal(await p.locator(".item").count(), 1);
  await click(p, /^Remove Sage/);
  assert.equal(await p.locator(".item").count(), 0);
  await end(p);
  console.log("PASS gift filtering and basket");
  await p.goto(base + "/cars/");
  await launch(p);
  await ready(p);
  assert.equal((await invoke(p, "inspect_page")).filters.length, 13);
  assert.equal(await p.locator("article").count(), 12);
  const bad = await invoke(p, "apply_filters", [
    { filter: "Location", value: "York" },
    { filter: "Fuel", value: "Unknown" },
  ]);
  assert.ok(bad.error);
  assert.equal(await p.locator(".chosen").count(), 0);
  await apply(
    p,
    ["Fuel", "Electric"],
    ["Location", "Manchester"],
    ["Body type", "SUV"],
  );
  assert.equal(await p.locator("article").count(), 0);
  await apply(p, ["Location", "Any"]);
  assert.deepEqual(await p.locator("article h2").allTextContents(), [
    "Summit EV",
  ]);
  await button(p, "Clear all filters").click();
  await apply(p, ["Max price", "Under £20,000"], ["Seats", "7+ seats"]);
  assert.equal(await p.locator("article").count(), 2);
  await click(p, /^Shortlist Tourer/);
  await click(p, /^Shortlist Voyager/);
  await click(p, /^Compare shortlist/);
  assert.equal(await p.locator(".compare article").count(), 2);
  const startCalls = calls;
  const second = await ctx.newPage();
  await second.goto(base + "/cars/#car-0");
  await ready(second);
  await second.bringToFront();
  await second.locator("h1").click();
  assert.ok((await invoke(p, "inspect_page")).openTabs.length >= 2);
  await click(p, /^Mileage/, "point_at");
  assert.match(
    await second.locator("website-support-agent").getAttribute("data-target"),
    /Mileage/,
  );
  assert.equal(startCalls, calls);
  await button(second, "Mute microphone").click();
  await button(p, "Unmute microphone").waitFor();
  await p.reload();
  await p.waitForFunction(
    () => !!document.querySelector("website-support-agent"),
  );
  await second.waitForFunction(() => !!window.mic);
  assert.equal(
    await second.evaluate(() => window.mic.getAudioTracks()[0].enabled),
    false,
  );
  await end(second);
  await second.close();
  await p.bringToFront();
  console.log("PASS car comparison, tab control, ownership transfer and mute");
  await p.goto(base + "/rooms/", { waitUntil: "domcontentloaded" });
  await launch(p);
  await ready(p);
  await click(p, /^Filter rooms · Manchester/);
  assert.equal(await p.locator(".card").count(), 4);
  await click(p, /^The Secret Library/);
  const days = (await invoke(p, "inspect_page")).controls.filter((c) =>
    c.label.startsWith("Choose "),
  );
  let day = days.at(-1);
  for (const option of days.slice(-6).reverse()) {
    await invoke(p, "click", day.id);
    if (await p.locator(".times button:enabled").count()) break;
    day = (await invoke(p, "inspect_page")).controls.find(
      (c) => c.label === option.label,
    );
  }
  assert.ok(await p.locator(".dates").evaluate((el) => el.scrollLeft > 0));
  await click(p, /^Set 8 players/);
  await click(p, /^\d\d:\d\d/);
  await click(p, /^Continue with/);
  await click(p, /^Confirm booking/);
  assert.equal(
    await p.locator("aside h2").innerText(),
    "Demo booking confirmed",
  );
  await end(p);
  console.log(
    "PASS Manchester, date strip, eight players, time and simulated booking",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
  host.close();
}
