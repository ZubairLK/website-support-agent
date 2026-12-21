// Opt-in Gemini smoke test using synthetic speech on Windows. No real microphone or speakers.
import { chromium } from "playwright";
import { directory } from "./directory.mjs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const base = process.env.DEMO_URL || "http://localhost:4321";
function speech(words) {
  const dir = mkdtempSync(join(tmpdir(), "guide-speech-"));
  const file = join(dir, "sample.wav");
  try {
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        [
          "Add-Type -AssemblyName System.Speech",
          "$s=New-Object System.Speech.Synthesis.SpeechSynthesizer",
          "$s.SetOutputToWaveFile($env:TEST_WAVE)",
          "$s.Speak($env:TEST_TEXT)",
          "$s.Dispose()",
        ].join(";"),
      ],
      {
        env: { ...process.env, TEST_WAVE: file, TEST_TEXT: words },
        windowsHide: true,
      },
    );
    return readFileSync(file).toString("base64");
  } finally {
    unlinkSync(file);
    rmdirSync(dir);
  }
}
const scenarios = {
  directory: [
    [
      "Where is the large print checkbox? Just point to it without clicking it.",
      'website-support-agent[data-target="Large print"]',
    ],
    [
      "Search the library for astronomy in French. Use the topic box and press Enter.",
      '#results:has-text("The Night Sky")',
    ],
  ],
  gifts: [
    [
      "I need a birthday present for someone who loves tea. Keep it under fifty pounds, and I need it tomorrow.",
      '.filters:has(.chosen:text-is("Tea")):has(.chosen:text-is("Birthday")):has(.chosen:text-is("Under £50")):has(.chosen:text-is("Arrives tomorrow"))',
    ],
    [
      "Actually let's keep it under twenty pounds. Keep everything else the same.",
      '.filters:has(.chosen:text-is("Tea")):has(.chosen:text-is("Birthday")):has(.chosen:text-is("Under £20")):has(.chosen:text-is("Arrives tomorrow"))',
    ],
    [
      "Please add the stripe mug to my basket and open the basket.",
      ".basket .item",
    ],
  ],
  cars: [
    [
      "I'm after an automatic car in Manchester. My budget is under fifteen thousand pounds.",
      '.filters:has(.chosen:text-is("Manchester")):has(.chosen:text-is("Automatic")):has(.chosen:text-is("Under £15,000"))',
    ],
    [
      "Make it a manual instead, same city and budget.",
      '.filters:has(.chosen:text-is("Manchester")):has(.chosen:text-is("Manual")):has(.chosen:text-is("Under £15,000"))',
    ],
    ["Add that hatchback to my shortlist.", ".heart[aria-pressed=true]"],
    [
      "Now I also need at least seven seats. Keep the previous requirements even if nothing matches.",
      '.filters:has(.chosen:text-is("Manchester")):has(.chosen:text-is("Manual")):has(.chosen:text-is("Under £15,000")):has(.chosen:text-is("7+ seats")) + .results:has-text("0 cars found")',
    ],
  ],
  rooms: [
    [
      "Please show me the rooms in Manchester.",
      '[aria-pressed=true][data-voice*="Manchester"]',
    ],
    ["Open the Secret Library.", '.room-head h1:text-is("The Secret Library")'],
    [
      "Select eight players for me.",
      '[data-voice="Set 8 players"][aria-pressed=true]',
    ],
    [
      "Pick the second day on the date strip and select the first available time. Stop there, don't confirm anything.",
      'aside:has(.dates button:nth-child(2)[aria-pressed=true]):has(.times button:first-child[aria-pressed=true]):has([data-voice="Set 8 players"][aria-pressed=true])',
    ],
  ],
};
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"],
});
try {
  for (const [site, scenario] of Object.entries(scenarios)) {
    if (process.argv[2] && process.argv[2] !== site) continue;
    const page = await browser.newPage({
      viewport: { width: 1440, height: 920 },
    });
    page.on("console", (e) => {
      if (e.text().startsWith("guide:")) console.log(e.text());
    });
    page.on("pageerror", (e) => console.error(e.message));
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        this.muted = true;
        if (!this.muted) throw Error("Audio is not muted");
        return play.call(this);
      };
      const create = RTCPeerConnection.prototype.createDataChannel;
      RTCPeerConnection.prototype.createDataChannel = function (...params) {
        window.peer = this;
        const ch = create.apply(this, params);
        function read({ data }) {
          const frame = JSON.parse(
            typeof data === "string" ? data : new TextDecoder().decode(data),
          );
          for (const e of frame.events ?? [frame]) {
            if (e.event_type === "function_call")
              console.log("guide:", e.name, JSON.stringify(e.arguments));
            if (
              e.event_type === "output.transcript.delta" &&
              e.transcription_type !== "interim"
            )
              console.log("guide:", e.text);
            window.lastEvent = Date.now();
          }
        }
        ch.addEventListener("message", read);
        this.addEventListener("datachannel", (e) =>
          e.channel.addEventListener("message", read),
        );
        return ch;
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const audio = new AudioContext();
        await audio.resume();
        const dest = audio.createMediaStreamDestination();
        window.say = async (wav) => {
          const s = audio.createBufferSource();
          s.buffer = await audio.decodeAudioData(
            Uint8Array.from(atob(wav), (x) => x.charCodeAt(0)).buffer,
          );
          s.connect(dest);
          s.start();
        };
        return dest.stream;
      };
      document.addEventListener("click", (e) => {
        const el = e.target.closest("button,a");
        if (el)
          console.log(
            "guide: clicked",
            el.getAttribute("aria-label") || el.innerText,
          );
      });
    });
    try {
      console.log("Testing", site);
      if (site === "directory")
        await page.route(base + "/directory/", (route) =>
          route.fulfill({
            contentType: "text/html",
            body: directory.replace(
              "</html>",
              '<script defer src="/widget.js" data-site="library"></script></html>',
            ),
          }),
        );
      await page.goto(base + (site === "gifts" ? "/" : "/" + site + "/"), {
        waitUntil: "domcontentloaded",
      });
      const button = (name) => page.getByRole("button", { name, exact: true });
      await button("Ask by voice").click();
      await button("Start talking").click();
      await button("Mute microphone")
        .or(page.getByRole("alert"))
        .first()
        .waitFor({ timeout: 34000 });
      if (!(await button("Mute microphone").count()))
        throw Error(await page.getByRole("alert").innerText());
      await page.waitForTimeout(1000);
      for (const [text, selector] of scenario) {
        console.log("Saying", text);
        const started = Date.now();
        await page.evaluate((wav) => window.say(wav), speech(text));
        await page
          .locator(selector)
          .first()
          .waitFor({
            state: selector.startsWith("website") ? "attached" : "visible",
            timeout: 62000,
          });
        if (
          selector.startsWith(".filters") &&
          !selector.includes("0 cars found")
        ) {
          const names = await page
            .locator("[data-voice-match]")
            .evaluateAll((els) => els.map((el) => el.dataset.voiceMatch));
          assert.ok(names.length);
          await page.waitForFunction(
            (names) => {
              const pointed = document.querySelector("website-support-agent")
                .dataset.target;
              return names.some((name) => pointed?.includes(name));
            },
            names,
            { timeout: 18000 },
          );
          console.log(
            "Guide pointed at",
            await page
              .locator("website-support-agent")
              .getAttribute("data-target"),
          );
        }
        console.log(
          "Reached requested state in",
          Math.round((Date.now() - started) / 1000),
          "seconds including speech",
        );
        await page.waitForTimeout(4000);
        for (
          let j = 0;
          j < 32 &&
          (await page.evaluate(() => Date.now() - window.lastEvent < 2200));
          j++
        )
          await page.waitForTimeout(250);
      }
      const packets = await page.evaluate(
        async () =>
          [...(await window.peer.getStats())]
            .map(([, v]) => v)
            .find((v) => v.type === "inbound-rtp" && v.kind === "audio")
            ?.packetsReceived,
      );
      if (site === "gifts")
        assert.equal(
          (await page.locator(".item .count").innerText()).trim(),
          "1",
        );
      if (site === "directory") {
        assert.equal(await page.locator("#large").isChecked(), false);
        assert.equal(
          await page.locator("body").getAttribute("data-reminders"),
          null,
        );
      }
      if (site === "cars")
        assert.equal(await page.locator(".grid article").count(), 0);
      if (site === "rooms")
        assert.equal(
          await page.locator(".times button[aria-pressed=true]").count(),
          1,
        );
      assert.ok(packets > 1);
      console.log("PASS", site, packets, "received audio packets");
    } catch (e) {
      console.error(e.message);
      process.exitCode = 1;
    } finally {
      if (await page.getByRole("button", { name: "End call" }).count())
        await page.getByRole("button", { name: "End call" }).click();
      await page.close();
    }
  }
} finally {
  await browser.close();
}
