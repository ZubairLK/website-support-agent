import {
  clean,
  describe,
  elements,
  signature,
  publicOption,
  type Args,
} from "./controls";
export type Focus = { element: HTMLElement; label: string; press: boolean };
const wait = (n: number) => new Promise((resolve) => setTimeout(resolve, n));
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

  const ids = new WeakMap<HTMLElement, { id: string; stamp: string }>();
  let seq = 0,
    step: AbortController | undefined;
  const backLinks = new Map<string, string>();
  function previous() {
    const nav = window.navigation;
    const entry = nav?.currentEntry;
    if (!entry || entry.index < 1) return;
    const before = nav.entries()[entry.index - 1];
    if (
      before?.sameDocument &&
      before.key &&
      backLinks.get(entry.key) === before.key
    )
      return before;
  }
  function controls() {
    const items = elements().flatMap((element) => {
      const info = describe(element);
      if (!info) return [];
      const stamp = signature(element, info);
      let ref = ids.get(element);
      if (ref?.stamp !== stamp) {
        ref = { id: prefix + "-" + ++seq, stamp };
        ids.set(element, ref);
      }
      return [{ element, ...ref, ...info, inView: inView(element) }];
    });
    if (items.length > 110)
      items.sort((a, b) => Number(b.inView) - Number(a.inView));
    return items.slice(0, 110);
  }
  let observed = new Set<string>();
  function inspect() {
    const list = controls();
    observed = new Set(list.map((c) => c.id));
    return {
      title: clean(document.title),
      canGoBack: !!previous(),
      controls: list.map(({ element, stamp, ...rest }) => rest),
    };
  }
  const cancel = (forget = true) => {
    step?.abort();
    if (forget) observed.clear();
    show();
  };
  async function run(name: string, args: Args = {}): Promise<object> {
    if (name === "interrupt") {
      cancel(false);
      return { interrupted: true };
    }
    if (!active()) return { error: "Focus the website tab first." };
    if (name === "inspect_page") return inspect();
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (name === "scroll" || name === "go_back") {
      if (!observed.size) return { error: "Inspect the page first." };
      show();
      if (name === "scroll") {
        const delta = Math.floor(innerHeight * 0.72);
        const y =
          args.direction === "up"
            ? scrollY - delta
            : args.direction === "down"
              ? scrollY + delta
              : args.direction === "top"
                ? 0
                : args.direction === "bottom"
                  ? document.documentElement.scrollHeight
                  : undefined;
        if (y === undefined) return { error: "Unknown direction." };
        window.scrollTo({ top: y, behavior: smooth ? "smooth" : "instant" });
        await wait(smooth ? 650 : 80);
      } else {
        const to = previous();
        if (!to)
          return { error: "No previous permitted navigation on this page." };
        try {
          await window.navigation.traverseTo(to.key).finished;
        } catch {
          return { error: "Navigation was cancelled." };
        }
        await wait(240);
      }
      if (!active()) return { error: "Active tab changed." };
      return inspect();
    }
    const { target } = args;
    if (
      typeof target !== "string" ||
      !target ||
      ![
        "click",
        "move_mouse",
        "type_text",
        "select_option",
        "press_key",
        "hint",
      ].includes(name)
    )
      return { error: "Unknown action or missing target." };
    const list = controls();
    const item =
      name === "hint"
        ? list
            .filter((c) => {
              const word = (
                c.element.dataset.voiceMatch || c.label
              ).toLowerCase();
              return word.length > 4 && target.toLowerCase().includes(word);
            })
            .sort((a, b) => b.label.length - a.label.length)[0]
        : list.find((c) => c.id === target && observed.has(target));
    if (!item)
      return {
        error: "Control changed. Inspect the active page and use a fresh ID.",
      };
    const { element } = item;
    const press = name === "click" && item.canClick;
    if (
      name === "type_text" &&
      (!item.canType ||
        typeof args.text !== "string" ||
        !args.text.trim() ||
        args.text.length > 300 ||
        /[\r\n]/.test(args.text))
    )
      return { error: "Cannot type that text in this control." };
    if (name === "press_key" && (!args.key || !item.keys?.includes(args.key)))
      return { error: "Key not allowed here." };
    if (
      name === "select_option" &&
      (!args.option || !item.options?.includes(args.option))
    )
      return {
        error:
          "Use an exact option from a native select. For a button, click to open its choices.",
      };
    const current = new AbortController();
    step?.abort();
    step = current;
    const signal = current.signal;
    const valid = () =>
      !signal.aborted &&
      active() &&
      element.isConnected &&
      signature(element, describe(element)) === item.stamp &&
      elements().includes(element);
    for (const type of ["wheel", "pointerdown", "keydown"])
      window.addEventListener(
        type,
        (event) => {
          if (event.isTrusted) cancel();
        },
        { signal, capture: true },
      );
    const changed = {
      error:
        "The page changed or the visitor took over. Stop and inspect again.",
    };
    try {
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

      if (
        name === "move_mouse" ||
        name === "hint" ||
        (name === "click" && !press)
      )
        return { pointedAt: item.label, manualOnly: !item.canClick };
      await wait(smooth ? 410 : 80);
      if (!valid()) return changed;
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      );
      if (!hit || !element.contains(hit))
        return {
          error: "This control is covered. Ask the visitor to reveal it.",
        };
      const from = window.navigation?.currentEntry;
      const href =
        element instanceof HTMLAnchorElement ? element.href : undefined;
      if (press) element.click();
      else {
        element.focus({ preventScroll: true });
        if (!valid() || document.activeElement !== element) return changed;
        if (
          name === "type_text" &&
          (element instanceof HTMLInputElement ||
            element instanceof HTMLTextAreaElement)
        ) {
          const text = args.text!;
          if (element.maxLength >= 0 && text.length > element.maxLength)
            return { error: "Text exceeds field limit." };
          if (
            !element.dispatchEvent(
              new InputEvent("beforeinput", {
                data: text,
                inputType: "insertReplacementText",
                bubbles: true,
                cancelable: true,
              }),
            ) ||
            !valid()
          )
            return changed;
          const proto =
            element instanceof HTMLInputElement
              ? HTMLInputElement.prototype
              : HTMLTextAreaElement.prototype;
          Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(
            element,
            text,
          );
          element.dispatchEvent(
            new InputEvent("input", {
              bubbles: true,
              inputType: "insertReplacementText",
              data: text,
            }),
          );
          element.dispatchEvent(new Event("change", { bubbles: true }));
        } else if (name === "press_key") {
          element.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: args.key,
              bubbles: true,
              cancelable: true,
            }),
          );
          if (element.isConnected)
            element.dispatchEvent(
              new KeyboardEvent("keyup", { key: args.key, bubbles: true }),
            );
        } else if (
          name === "select_option" &&
          element instanceof HTMLSelectElement
        ) {
          const matches = Array.from(element.options).filter(
            (o) => publicOption(o) && clean(o.label) === args.option,
          );
          if (matches.length !== 1)
            return { error: "Option label missing or ambiguous." };
          if (!matches[0].selected) {
            element.selectedIndex = matches[0].index;
            element.dispatchEvent(new Event("input", { bubbles: true }));
            element.dispatchEvent(new Event("change", { bubbles: true }));
          }
        } else return changed;
      }
      await wait(260);
      if (!active() || signal.aborted) return changed;
      const to = window.navigation?.currentEntry;
      if (
        href === location.href &&
        from?.key &&
        to?.key &&
        from.index + 1 === to.index
      )
        backLinks.set(to.key, from.key);
      return {
        ...(press
          ? { clicked: item.label }
          : { dispatched: name, control: item.label }),
        ...inspect(),
      };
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
