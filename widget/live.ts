import type { Choice } from "./filters";
export type Status = "ready" | "connecting" | "reconnecting" | "live";
export type Hooks = {
  status: (state: Status, muted: boolean, message?: string) => void;
  run: (name: string, target?: string | Choice[]) => Promise<object>;
  end: (message?: string) => void;
  caption: (text: string) => void;
};
export type Call = { id: string; until: number; muted: boolean; state: Status };
const quota =
  "Voice is temporarily unavailable. You can still browse and use the site. Please try again later.";
function failure(code: string) {
  switch (code) {
    case "limit":
    case "quota":
      return quota;
    case "origin":
      return "Voice isn't enabled on this website. You can keep browsing.";
    case "configuration":
      return "Voice isn't set up yet. You can keep browsing.";
    case "expired":
      return "This voice session has ended. Start another to continue.";
    default:
      return "We couldn't connect the voice guide. You can keep browsing or try again.";
  }
}
export function connect(
  base: string,
  site: string,
  call: Call,
  resume: boolean,
  hooks: Hooks,
  ready: () => void,
) {
  const controller = new AbortController();
  const { signal } = controller;
  const player = new Audio();
  const peer = new RTCPeerConnection();
  const channels = new Set<RTCDataChannel>();
  let mic: MediaStreamTrack | undefined;
  let timer = window.setTimeout(() => hooks.end(failure("timeout")), 30000);
  let hint = 0,
    turn = 0,
    spoken = "",
    shown = false,
    online = false;
  const sources = new Map<string, string>();
  const seen = new Set<string>();
  let queue = Promise.resolve();
  function stop(detach = false) {
    if (signal.aborted) return;
    controller.abort();
    clearTimeout(timer);
    clearTimeout(hint);
    mic?.stop();
    player.pause();
    player.srcObject = null;
    const channel = [...channels].find((ch) => ch.readyState === "open");
    if (channel)
      channel.send(
        JSON.stringify({
          event_type: detach
            ? "interaction.disconnect"
            : "interaction.complete",
        }),
      );
    if (detach || !channel) peer.close();
    else window.setTimeout(() => peer.close(), 900);
  }
  function onReady() {
    if (online || signal.aborted) return;
    online = true;
    clearTimeout(timer);
    timer = window.setTimeout(
      () => hooks.end(failure("expired")),
      Math.max(0, call.until - Date.now()),
    );
    ready();
  }
  function receive(e: any, channel: RTCDataChannel) {
    if (signal.aborted) return;
    const type = e.event_type || e.type;
    if (type === "error" || type === "interaction.failed") {
      const detail = JSON.stringify(e.error || e).slice(0, 1600);
      return hooks.end(
        failure(
          /credit|quota|billing|exhausted|429|402/i.test(detail)
            ? "quota"
            : "unavailable",
        ),
      );
    }
    if (type === "interaction.completed" || type === "interaction.cancelled")
      return hooks.end();
    if (type === "output.transcript.start")
      sources.set(e.transcript_id, e.source);
    if (type === "output.transcript.stop") sources.delete(e.transcript_id);
    if (
      type === "output.transcript.delta" &&
      e.transcription_type !== "interim" &&
      e.text
    ) {
      clearTimeout(hint);
      if (sources.get(e.transcript_id) === "user") {
        spoken = "";
        shown = false;
        turn++;
        hooks.caption("");
        void hooks.run("interrupt");
      } else {
        spoken = (spoken + e.text).slice(-600);
        hooks.caption(spoken);
        if (!shown)
          hint = window.setTimeout(() => {
            queue = queue
              .then(async () => {
                if (signal.aborted || shown || !spoken) return;
                const result = await hooks.run("hint", spoken);
                if ("pointedAt" in result) shown = true;
              })
              .catch(() => {});
          }, 320);
      }
    }
    if (type !== "function_call" || !e.call_id || seen.has(e.call_id)) return;
    seen.add(e.call_id);
    clearTimeout(hint);
    const request = turn;
    if (["click", "point_at", "apply_filters"].includes(e.name)) shown = true;
    queue = queue
      .then(async () => {
        if (signal.aborted) return;
        let args: { target?: string; choices?: Choice[] } = {};
        try {
          args =
            typeof e.arguments === "string"
              ? JSON.parse(e.arguments)
              : e.arguments;
        } catch {}
        const result =
          request !== turn
            ? { error: "Interrupted. Follow the latest request." }
            : ["inspect_page", "point_at", "click", "apply_filters"].includes(
                  e.name,
                )
              ? await hooks.run(
                  e.name,
                  e.name === "apply_filters" ? args?.choices : args?.target,
                )
              : { error: "Unknown tool." };
        // A filter click shows the criteria. Keep the spoken-name fallback available
        // for the recommendation if Gemini does not issue an explicit point_at.
        if ("error" in result || "applied" in result) shown = false;
        if (!signal.aborted && channel.readyState === "open")
          channel.send(
            JSON.stringify({
              event_type: "function_result",
              name: e.name,
              call_id: e.call_id,
              result,
              is_error: "error" in result,
            }),
          );
      })
      .catch(() => hooks.end(failure("unavailable")));
  }
  function bind(channel: RTCDataChannel) {
    channels.add(channel);
    channel.binaryType = "arraybuffer";
    channel.onopen = onReady;
    if (channel.readyState === "open") onReady();
    channel.onclose = () => {
      channels.delete(channel);
      if (!signal.aborted && channels.size === 0)
        hooks.end("The call ended. You can start again.");
    };
    channel.onmessage = ({ data }) => {
      try {
        const message = JSON.parse(
          typeof data === "string" ? data : new TextDecoder().decode(data),
        );
        for (const event of message.events ?? [message])
          receive(event, channel);
      } catch {
        hooks.end(failure("unavailable"));
      }
    };
  }
  bind(peer.createDataChannel("events"));
  peer.ondatachannel = (e) => {
    if (e.channel.label === "events") bind(e.channel);
  };
  peer.onconnectionstatechange = () => {
    if (!signal.aborted && ["failed", "closed"].includes(peer.connectionState))
      hooks.end(failure("unavailable"));
  };
  peer.ontrack = ({ track }) => {
    if (signal.aborted || track.kind !== "audio") return;
    player.srcObject = new MediaStream([track]);
    void player.play().catch(() => {
      if (!signal.aborted) hooks.end("Allow audio playback to hear the guide.");
    });
  };
  async function start() {
    const input = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    mic = input.getAudioTracks()[0];
    if (signal.aborted) {
      mic.stop();
      return;
    }
    mic.enabled = !call.muted;
    mic.onended = () => hooks.end();
    peer.addTrack(mic, input);
    await peer.setLocalDescription(await peer.createOffer());
    if (peer.iceGatheringState !== "complete")
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(resolve, 2500);
        peer.onicegatheringstatechange = () => {
          if (peer.iceGatheringState === "complete") {
            clearTimeout(timeout);
            resolve();
          }
        };
      });
    const response = await fetch(base + "/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      signal,
      body: JSON.stringify({
        site,
        session: call.id,
        resume,
        sdp: peer.localDescription?.sdp,
      }),
    });
    const reply = await response.json().catch(() => ({}));
    if (signal.aborted) return;
    if (!response.ok)
      return hooks.end(
        failure(
          reply.error ||
            ([429, 402].includes(response.status) ? "quota" : "unavailable"),
        ),
      );
    call.until = Date.now() + reply.remainingMs;
    await peer.setRemoteDescription({ type: "answer", sdp: reply.sdp });
  }
  void start().catch((error) => {
    if (signal.aborted) return;
    hooks.end(
      error.name === "NotAllowedError"
        ? "Allow microphone access to talk, or keep browsing."
        : error.name === "NotFoundError"
          ? "Connect a microphone and try again."
          : failure("unavailable"),
    );
  });
  return {
    stop,
    mute(value: boolean) {
      if (mic) mic.enabled = !value;
    },
  };
}
