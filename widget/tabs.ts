import { connect, type Call, type Hooks } from "./live";
import { pageTools, type Focus } from "./page";
import type { Choice } from "./filters";

type Packet =
  | { kind: "hello" }
  | { kind: "state"; call: Call }
  | {
      kind: "tab";
      id: string;
      tab: string;
      active: boolean;
      summary: string;
      poll: boolean;
    }
  | {
      kind: "run";
      id: string;
      tab: string;
      request: string;
      name: string;
      target?: string | Choice[];
    }
  | { kind: "reply"; id: string; request: string; value: object }
  | { kind: "mute"; id: string; value: boolean }
  | { kind: "interrupt"; id: string }
  | { kind: "caption" | "end"; id: string; message?: string };

export function coordinate(
  base: string,
  site: string,
  view: Pick<Hooks, "status" | "caption"> & { show: (target?: Focus) => void },
) {
  const key = "voice-guide:" + base + ":" + site;
  const tab = crypto.randomUUID();
  let bus: BroadcastChannel | undefined;
  try {
    if (navigator.locks && window.localStorage && window.sessionStorage)
      bus = new BroadcastChannel(key);
  } catch {
    /* Restricted storage falls back to single-page voice. */
  }
  const post = (data: Packet) => bus?.postMessage(data);
  const summaries = new Map<string, string>();
  let active = "",
    owner = false,
    call: Call | undefined,
    release: (() => void) | undefined;
  let link: ReturnType<typeof connect> | undefined;
  let lifetime = new AbortController();
  let pending:
    { request: string; resolve: (result: object) => void } | undefined;
  const page = pageTools(
    view.show,
    () => !!call && !document.hidden && active === tab,
  );
  function report() {
    if (!call) return;
    view.status(call.state, call.muted);
    if (owner) post({ kind: "state", call });
  }
  function present(focused = document.hasFocus(), poll = false) {
    if (!call) return;
    if (focused && !document.hidden) active = tab;
    summaries.set(tab, page.summary());
    post({
      kind: "tab",
      tab,
      id: call.id,
      active: active === tab && !document.hidden,
      summary: page.summary(),
      poll,
    });
  }
  async function route(
    name: string,
    target?: string | Choice[],
  ): Promise<object> {
    if (!call) return { error: "Call ended." };
    const id = call.id,
      recipient = active;
    if (name === "interrupt") {
      post({ kind: "interrupt", id });
      page.cancel();
      return {};
    }
    if (!recipient) return { error: "Focus the website tab." };
    if (name === "inspect_page" && bus) {
      summaries.clear();
      present(false, true);
      await new Promise((resolve) => setTimeout(resolve, 125));
    }
    if (call?.id !== id || active !== recipient)
      return { error: "Active tab changed." };
    const value =
      recipient === tab
        ? await page.run(name, target)
        : await new Promise<object>((resolve) => {
            const request = crypto.randomUUID();
            const timer = setTimeout(
              () => {
                if (pending?.request === request)
                  pending.resolve({ error: "Tab unavailable." });
              },
              name === "apply_filters" ? 90000 : 8000,
            );
            pending = {
              request,
              resolve: (result) => {
                clearTimeout(timer);
                pending = undefined;
                resolve(result);
              },
            };
            post({ kind: "run", id, tab: recipient, request, name, target });
          });
    if (recipient !== active)
      return { error: "Inspect the new active tab before continuing." };
    return name === "inspect_page"
      ? { ...value, openTabs: [...new Set(summaries.values())].slice(0, 10) }
      : value;
  }
  function reset(detach = false, message?: string) {
    const last = link;
    owner = false;
    link = undefined;
    call = undefined;
    active = "";
    pending?.resolve({ error: "Call ended." });
    lifetime.abort();
    page.cancel();
    summaries.clear();
    last?.stop(detach);
    release?.();
    release = undefined;
    view.caption("");
    view.status("ready", false, message);
  }
  function end(message?: string) {
    if (!call) return;
    if (bus && localStorage.getItem(key) === call.id)
      localStorage.removeItem(key);
    post({ kind: "end", id: call.id, message });
    reset(false, message);
  }
  function join(next: Call, fresh = false) {
    if (call || next.until < Date.now()) return;
    call = next;
    lifetime = new AbortController();
    const { signal } = lifetime;
    present(fresh || document.hasFocus());
    report();
    const acquire = async () => {
      if (signal.aborted) return;
      if (!fresh && bus && localStorage.getItem(key) !== next.id)
        return reset();
      if (next.until < Date.now())
        return end("Session ended. Start again to continue.");
      owner = true;
      if (bus) localStorage.setItem(key, next.id);
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      const resume = !fresh && next.state !== "connecting";
      if (resume) next.state = "reconnecting";
      report();
      link = connect(
        base,
        site,
        next,
        resume,
        {
          status: view.status,
          run: route,
          end,
          caption(message) {
            view.caption(message);
            post({ kind: "caption", id: next.id, message });
          },
        },
        () => {
          next.state = "live";
          report();
        },
      );
      return held;
    };
    if (!bus) {
      void acquire().catch(() => end("Could not start voice."));
      return;
    }
    void navigator.locks
      .request(
        key,
        fresh ? { ifAvailable: true } : { signal },
        async (lock) => {
          if (!lock) {
            reset();
            post({ kind: "hello" });
            return;
          }
          return acquire();
        },
      )
      .catch(() => {
        if (!signal.aborted) end("Could not start voice.");
      });
  }
  if (bus)
    bus.onmessage = async ({ data }: MessageEvent<Packet>) => {
      if (data.kind === "hello") {
        if (owner && call) post({ kind: "state", call });
        return;
      }
      if (data.kind === "state") {
        if (owner || localStorage.getItem(key) !== data.call.id) return;
        if (!call) join(data.call);
        else if (call.id === data.call.id) {
          Object.assign(call, data.call);
          report();
        }
        return;
      }
      if (!call || data.id !== call.id) return;
      switch (data.kind) {
        case "tab":
          summaries.set(data.tab, data.summary);
          if (data.active && active !== data.tab) {
            active = data.tab;
            page.cancel();
          }
          if (data.poll) present(false);
          break;
        case "interrupt":
          page.cancel();
          break;
        case "run":
          if (data.tab === tab) {
            const value = await page.run(data.name, data.target);
            if (call?.id === data.id)
              post({
                kind: "reply",
                id: data.id,
                request: data.request,
                value,
              });
          }
          break;
        case "reply":
          if (pending?.request === data.request) pending.resolve(data.value);
          break;
        case "caption":
          view.caption(data.message || "");
          break;
        case "end":
          reset(false, data.message);
          break;
        case "mute":
          call.muted = data.value;
          link?.mute(data.value);
          report();
          break;
      }
    };
  const focus = () => present(true);
  if (bus) {
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) focus();
    });
    document.addEventListener("pointerdown", focus);
    const restore = () => {
      const saved = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      const nav = performance.getEntriesByType(
        "navigation",
      )[0] as PerformanceNavigationTiming;
      if (
        saved &&
        (nav?.type === "reload" ||
          document.referrer.startsWith(location.origin + "/"))
      ) {
        const previous = JSON.parse(saved);
        if (previous.id === localStorage.getItem(key)) join(previous);
      }
      post({ kind: "hello" });
    };
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) restore();
    });
    restore();
  }
  window.addEventListener("pagehide", () => {
    if (!call) return;
    if (bus) sessionStorage.setItem(key, JSON.stringify(call));
    reset(!!bus);
  });
  return {
    start() {
      join(
        {
          id: crypto.randomUUID(),
          state: "connecting",
          muted: false,
          until: Date.now() + 600000,
        },
        true,
      );
    },
    end,
    toggle() {
      if (!call) return;
      call.muted = !call.muted;
      link?.mute(call.muted);
      post({ kind: "mute", id: call.id, value: call.muted });
      report();
    },
  };
}
