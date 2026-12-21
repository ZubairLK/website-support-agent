import {
  createElement,
  AudioLines,
  X,
  Mic,
  MicOff,
  PhoneOff,
  MousePointer2,
} from "lucide";
import { coordinate } from "./tabs";
import type { Focus } from "./page";
import type { Status } from "./live";
import css from "./widget.css";

const script = document.currentScript as HTMLScriptElement;
const base = new URL(script.src).origin;
const site = script.dataset.site || "general";
const prompts: Record<string, string> = {
  gifts: "Find a birthday gift for a gardener under £50 that arrives tomorrow.",
  cars: "Show me cars under £20,000 with room for seven.",
  rooms: "There are eight of us. What can we play in Manchester?",
};
const buttonText = script.dataset.label || "Ask by voice";
function mount() {
  if (document.querySelector("website-support-agent")) return;
  const host = document.createElement("website-support-agent");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${css}</style>
    <div class="ring" hidden></div><div class="pointer" hidden><span>AI</span></div>
    <section aria-label="Website Support Agent" class="dock">
      <button class="launch"></button>
      <div class="panel" hidden>
        <button aria-label="Close" class="close"></button>
        <h2>Ask by voice</h2><p class="example"></p>
        <p class="consent">Gemini will hear your voice and read page labels. The guide can point, scroll and click. You can stop at any time.</p>
        <p class="error" role="alert" hidden></p>
        <button class="start">Start talking</button>
      </div>
      <div class="active" hidden>
        <div class="caption" hidden></div>
        <div class="line"><div class="sound"></div><strong role="status"></strong>
        <button class="mute"></button><button class="stop" aria-label="End call"></button></div>
      </div>
    </section>`;
  const get = (q: string) => root.querySelector<HTMLElement>(q)!;
  const launch = get(".launch"),
    panel = get(".panel"),
    start = get(".start") as HTMLButtonElement;
  const error = get(".error"),
    bar = get(".active"),
    mute = get(".mute"),
    caption = get(".caption");
  const pointer = get(".pointer"),
    ring = get(".ring"),
    dock = get(".dock");
  launch.textContent = buttonText;
  launch.prepend(createElement(AudioLines));
  get(".sound").append(createElement(AudioLines));
  get(".stop").append(createElement(PhoneOff));
  get(".close").append(createElement(X));
  pointer.prepend(createElement(MousePointer2));
  get(".example").textContent =
    script.dataset.example || prompts[site] || "Show me around this page.";
  document.body.append(host);
  let clear = 0,
    frame = 0,
    hideCaption = 0;
  function show(target?: Focus) {
    cancelAnimationFrame(frame);
    clearTimeout(clear);
    const from = !pointer.style.transform
      ? `translate(${innerWidth / 2}px,${innerHeight - 100}px)`
      : pointer.style.transform;
    pointer.hidden = ring.hidden = true;
    dock.classList.remove("left");
    if (!target) {
      delete host.dataset.target;
      return;
    }
    const { element, label, press } = target;
    host.dataset.target = label;
    const position = () => {
      if (!element.isConnected) {
        show();
        return;
      }
      const rect = element.getBoundingClientRect();
      if (!rect.height || !rect.width) {
        show();
        return;
      }
      const x = Math.min(
        innerWidth - 61,
        rect.right - Math.min(30, rect.width / 5),
      );
      const y = Math.min(
        innerHeight - 70,
        rect.bottom - Math.min(21, rect.height / 4),
      );
      dock.classList.toggle(
        "left",
        rect.right > innerWidth - 280 &&
          rect.bottom > innerHeight - 156 &&
          innerWidth > 560,
      );
      pointer.hidden = ring.hidden = false;
      pointer.style.transform = `translate(${x}px,${y}px)`;
      ring.style.transform = `translate(${rect.x - 5}px,${rect.y - 5}px)`;
      ring.style.width = rect.width + 10 + "px";
      ring.style.height = rect.height + 10 + "px";
      frame = requestAnimationFrame(position);
    };
    position();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pointer.animate(
        [{ transform: from }, { transform: pointer.style.transform }],
        { duration: 780, easing: "cubic-bezier(.22,.78,.32,1)" },
      );
      ring.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 220,
        delay: 490,
        fill: "backwards",
      });
      if (press)
        pointer.animate([{ scale: 1 }, { scale: 0.75 }, { scale: 1 }], {
          duration: 300,
          delay: element.matches("[data-voice-filter],[data-voice-choice]")
            ? 1030
            : 1520,
        });
    }
    clear = window.setTimeout(() => show(), 10000);
  }
  let state: Status = "ready";
  function status(s: Status, muted: boolean, message?: string) {
    state = s;
    host.dataset.state = s;
    launch.hidden = s !== "ready" || !!message;
    bar.hidden = s === "ready";
    panel.hidden = !message;
    error.textContent = message || "";
    error.hidden = !message;
    get(".example").hidden = get(".consent").hidden = !!message;
    get("h2").textContent = message ? "Voice guide paused" : "Ask by voice";
    start.textContent = message ? "Try again" : "Start talking";
    mute.hidden = s !== "live";
    mute.setAttribute(
      "aria-label",
      muted ? "Unmute microphone" : "Mute microphone",
    );
    mute.replaceChildren(createElement(muted ? MicOff : Mic));
    get("strong").textContent =
      s === "live"
        ? muted
          ? "Mic muted"
          : "Listening"
        : s === "reconnecting"
          ? "Reconnecting…"
          : "Connecting…";
  }
  const supported =
    window.isSecureContext &&
    !!navigator.mediaDevices?.getUserMedia &&
    !!window.RTCPeerConnection;
  const tabs = supported
    ? coordinate(base, site, {
        show,
        status,
        caption(text) {
          clearTimeout(hideCaption);
          caption.hidden = !text;
          caption.textContent =
            text.length > 150 ? "…" + text.slice(-148) : text;
          hideCaption = window.setTimeout(() => {
            caption.hidden = true;
          }, 5600);
        },
      })
    : undefined;
  launch.onclick = () => {
    launch.hidden = true;
    panel.hidden = false;
    start.focus();
  };
  get(".close").onclick = () => {
    status("ready", false);
    launch.focus();
  };
  start.onclick = () => {
    if (!tabs) {
      status(
        "ready",
        false,
        "Open this website over HTTPS or localhost in a browser with microphone support.",
      );
      return;
    }
    tabs.start();
  };
  get(".stop").onclick = () => tabs?.end();
  mute.onclick = () => tabs?.toggle();
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (state !== "ready") tabs?.end();
    else if (!panel.hidden) status("ready", false);
  });
}
if (document.body) mount();
else document.addEventListener("DOMContentLoaded", mount, { once: true });
