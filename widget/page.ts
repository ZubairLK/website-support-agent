import { menus, applyFilters, type Choice } from "./filters";
export type Focus = { element: HTMLElement; label: string; press: boolean };
const clean = (value?: string | null) =>
  value?.replace(/\s+/g, " ").trim().slice(0, 210) ?? "";
const wait = (n: number) => new Promise((resolve) => setTimeout(resolve, n));
const hidden =
  "[hidden],[inert],[aria-hidden=true],[data-voice-ignore],[contenteditable],input,textarea,select";
function label(el: HTMLElement) {
  if (
    el.querySelector(
      "[data-voice-ignore],input,textarea,select,[contenteditable]",
    )
  )
    return clean(el.dataset.voice || el.getAttribute("aria-label"));
  return clean(
    el.dataset.voice || el.getAttribute("aria-label") || el.innerText,
  );
}
function allowed(el: HTMLElement) {
  if (
    !el.hasAttribute("data-voice-allow") ||
    el.matches(":disabled,[aria-disabled=true]")
  )
    return false;
  if (el instanceof HTMLButtonElement) return el.type === "button" || !el.form;
  if (el instanceof HTMLAnchorElement)
    return (
      el.origin === location.origin &&
      !el.target &&
      !el.download &&
      !el.hasAttribute("download")
    );
  return false;
}
function inView(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  if (
    rect.top < 10 ||
    rect.bottom > innerHeight - 108 ||
    rect.left < 0 ||
    rect.right > innerWidth
  )
    return false;
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.scrollWidth <= p.clientWidth) continue;
    const box = p.getBoundingClientRect();
    if (rect.left < box.left - 1 || rect.right > box.right + 1) return false;
  }
  return true;
}

export function pageTools(
  show: (focus?: Focus) => void,
  active: () => boolean,
) {
  const prefix = crypto.randomUUID().slice(0, 6);
  const ids = new WeakMap<HTMLElement, { id: string; label: string }>();
  let seq = 0,
    step: AbortController | undefined;
  function controls() {
    const roots = document.querySelectorAll<HTMLElement>("[data-voice-root]");
    const nodes = new Set<HTMLElement>();
    for (const root of roots.length ? roots : [document.body]) {
      for (const el of root.querySelectorAll<HTMLElement>(
        "button,a[href],[role=button],h1,h2,h3,[data-voice]",
      ))
        nodes.add(el);
      // Supplement controls with public copy. Never read a form's values or editable content.
      for (const el of root.querySelectorAll<HTMLElement>(
        "main p,main dt,main dd,main li",
      )) {
        if (
          !el.closest("form,button,a,table,[data-voice]") &&
          !el.querySelector("button,a,[data-voice]")
        )
          nodes.add(el);
      }
    }
    return [...nodes]
      .flatMap((element) => {
        if (
          element.closest(hidden) ||
          !element.getClientRects().length ||
          getComputedStyle(element).visibility !== "visible"
        )
          return [];
        const text = label(element);
        if (!text) return [];
        let ref = ids.get(element);
        if (!ref || ref.label !== text) {
          ref = { id: prefix + "-" + ++seq, label: text };
          ids.set(element, ref);
        }
        return [
          {
            element,
            ...ref,
            canClick: allowed(element),
            selected:
              element.matches(
                "[aria-pressed=true],[aria-current=page],[aria-checked=true]",
              ) || undefined,
          },
        ];
      })
      .slice(0, 110);
  }
  function inspect() {
    const list = controls();
    const filters = menus(list).map((c) => c.menu);
    return {
      title: clean(document.title),
      ...(filters.length ? { filters } : {}),
      controls: list.map(({ element, ...rest }) => ({
        ...rest,
        inView: inView(element),
      })),
    };
  }
  const cancel = () => {
    step?.abort();
    show();
  };
  async function run(
    name: string,
    target?: string | Choice[],
  ): Promise<object> {
    if (name === "interrupt") {
      cancel();
      return { interrupted: true };
    }
    if (!active()) return { error: "Focus the website tab first." };
    if (name === "inspect_page") return inspect();
    if (name === "apply_filters" && Array.isArray(target)) {
      const result = await applyFilters(target, controls, (id) =>
        run("click", id),
      );
      return { ...result, ...inspect() };
    }
    if (
      typeof target !== "string" ||
      !target ||
      !["point_at", "click", "hint"].includes(name)
    )
      return { error: "Unknown action." };
    const list = controls();
    const spoken = target.toLowerCase();
    const item =
      name === "hint"
        ? list
            .filter((c) => {
              const word = (
                c.element.dataset.voiceMatch || c.label
              ).toLowerCase();
              return word.length > 4 && spoken.includes(word);
            })
            .sort((a, b) => b.label.length - a.label.length)[0]
        : list.find((c) => c.id === target) ||
          list.find((c) => c.label.toLowerCase() === spoken);
    if (!item)
      return { error: "Control not found. Inspect the active page again." };
    const { element } = item;
    const press = name === "click" && item.canClick;
    const current = new AbortController();
    step?.abort();
    step = current;
    const signal = current.signal;
    const valid = () =>
      !signal.aborted &&
      active() &&
      element.isConnected &&
      label(element) === item.label &&
      !element.closest(hidden) &&
      element.getClientRects().length;
    for (const type of ["wheel", "pointerdown", "keydown"])
      window.addEventListener(type, cancel, { signal, capture: true });
    const changed = {
      error:
        "The page changed or the visitor took over. Stop and inspect again.",
    };
    try {
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!inView(element)) {
        element.scrollIntoView({
          block: "center",
          inline: "center",
          behavior: smooth ? "smooth" : "instant",
        });
        for (let n = 0, still = 0; smooth && n < 25 && still < 3; n++) {
          const a = element.getBoundingClientRect();
          await wait(60);
          if (!valid()) return changed;
          const b = element.getBoundingClientRect();
          still = a.x === b.x && a.y === b.y ? still + 1 : 0;
        }
      }
      if (!valid()) return changed;
      show({ element, label: item.label, press });
      await wait(smooth ? 780 : 70);
      if (!valid()) return changed;
      if (!press) return { pointedAt: item.label, manualOnly: !item.canClick };
      const menu = element.matches("[data-voice-filter],[data-voice-choice]");
      await wait(menu ? 410 : 900);
      if (!valid() || !allowed(element)) return changed;
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      );
      if (!hit || !element.contains(hit))
        return {
          error: "This control is covered. Ask the visitor to reveal it.",
        };
      element.click();
      await wait(menu ? 240 : 480);
      if (!active() || signal.aborted) return changed;
      return { clicked: item.label, ...inspect() };
    } finally {
      current.abort();
      if (current === step) step = undefined;
    }
  }
  return {
    run,
    cancel,
    summary: () =>
      clean(
        document.querySelector<HTMLElement>("[data-voice-summary]")?.dataset
          .voiceSummary || document.title,
      ),
  };
}
