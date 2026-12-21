export type Args = {
  target?: string;
  direction?: string;
  text?: string;
  key?: string;
  option?: string;
};
export const clean = (value?: string | null) =>
  value?.replace(/\s+/g, " ").trim().slice(0, 210) ?? "";
const excluded =
  "[hidden],[inert],[aria-hidden=true],[data-voice-ignore],[contenteditable],iframe,script,style";
const fields = "input,textarea,select";
const interactive =
  "button,a[href],summary,[role=button],[role=tab],[role=option],[role=menuitem],[role=checkbox],[role=radio]";
const sensitive =
  /password|passcode|passphrase|secret|security.?code|credit.?card|card.?number|one.?time|\botp\b|\bpin\b|\bcvv\b|\bcvc\b|\bssn\b|email|e-mail|phone|address|birth|username|full.?name|first.?name|last.?name|api.?key/i;

export function publicOption(option: HTMLOptionElement) {
  return (
    !option.matches(":disabled") &&
    !option.closest(excluded + ",[aria-disabled=true]") &&
    getComputedStyle(option).display !== "none"
  );
}
function fieldName(
  el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
) {
  if (
    !el.hasAttribute("data-voice-allow") ||
    el.matches(":disabled,[readonly]")
  )
    return "";
  if (
    el instanceof HTMLInputElement &&
    !["text", "search", "checkbox", "radio"].includes(el.type)
  )
    return "";
  if (el instanceof HTMLSelectElement && el.multiple) return "";
  const labels = Array.from(el.labels ?? []).filter(
    (l) => !l.closest(excluded) && l.getClientRects().length,
  );
  const labelText = labels
    .flatMap((l) => Array.from(l.childNodes))
    .map((n) => {
      if (n.nodeType === Node.TEXT_NODE) return n.textContent;
      if (
        !(n instanceof HTMLElement) ||
        n.matches(excluded + "," + fields) ||
        n.querySelector(excluded + "," + fields) ||
        !n.getClientRects().length
      )
        return "";
      return n.innerText;
    })
    .join(" ")
    .trim();
  const name =
    accessibleName(el) || clean(labelText || el.getAttribute("placeholder"));
  const hint = el.getAttribute("autocomplete") ?? "";
  if (
    !["", "on", "off"].includes(hint.toLowerCase()) ||
    sensitive.test(
      [
        name,
        labelText,
        el.name,
        el.id,
        el.getAttribute("placeholder"),
        el.getAttribute("aria-label"),
      ].join(" "),
    )
  )
    return "";
  return name;
}
function accessibleName(el: HTMLElement) {
  const explicit = clean(el.dataset.voice || el.getAttribute("aria-label"));
  if (explicit) return explicit;
  const ids = el.getAttribute("aria-labelledby");
  if (!ids) return "";
  const root = el.closest("[data-voice-root]") ?? document.body;
  return clean(
    ids
      .split(/\s+/)
      .map((id) => {
        const node = document.getElementById(id);
        if (
          !node ||
          !root.contains(node) ||
          !node.getClientRects().length ||
          node.closest(excluded + "," + fields) ||
          node.querySelector(excluded + "," + fields)
        )
          return "";
        return node.innerText;
      })
      .join(" "),
  );
}
function label(el: HTMLElement) {
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  )
    return fieldName(el);
  const named = accessibleName(el);
  if (named) return named;
  if (el.querySelector(`:is(${excluded},${fields}):not(svg)`)) return "";
  return clean(el.innerText);
}

function permitted(el: HTMLElement) {
  if (
    !el.hasAttribute("data-voice-allow") ||
    el.matches(":disabled") ||
    el.closest("[aria-disabled=true]")
  )
    return false;
  if (el instanceof HTMLButtonElement) return el.type === "button" || !el.form;
  if (el instanceof HTMLAnchorElement)
    return (
      !!el.getAttribute("href") &&
      el.origin === location.origin &&
      el.protocol === location.protocol &&
      !el.target &&
      !el.hasAttribute("download") &&
      !document.querySelector("base[target]")
    );
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  )
    return !!fieldName(el);
  return el.matches(interactive) && !el.closest("form,button,a,label");
}
export function describe(element: HTMLElement) {
  if (
    element.closest(excluded) ||
    !element.getClientRects().length ||
    getComputedStyle(element).visibility !== "visible" ||
    (element.checkVisibility &&
      !element.checkVisibility({ checkOpacity: true }))
  )
    return;
  const text = label(element);
  if (!text) return;
  const allowed = permitted(element);
  const canType =
    allowed &&
    element.matches(
      "input:not([type]),input[type=text],input[type=search],textarea",
    );
  const select =
    allowed && element instanceof HTMLSelectElement ? element : undefined;
  const options = select
    ? Array.from(select.options)
        .filter(publicOption)
        .map((o) => clean(o.label))
        .filter(Boolean)
        .slice(0, 100)
    : undefined;
  const selected =
    element.matches(
      "[aria-pressed=true],[aria-current=page],[aria-checked=true],[aria-selected=true],:checked",
    ) || undefined;
  const expanded = element.hasAttribute("aria-expanded")
    ? element.getAttribute("aria-expanded") === "true"
    : undefined;
  const role =
    element.getAttribute("role") ||
    (element instanceof HTMLInputElement
      ? element.type
      : element.tagName.toLowerCase());
  return {
    label: text,
    role,
    canClick: allowed && !canType && !select,
    selected,
    expanded,
    canType: canType || undefined,
    keys: canType
      ? [
          "Escape",
          "ArrowDown",
          "ArrowUp",
          ...((element as HTMLInputElement).form ? [] : ["Enter"]),
        ]
      : undefined,
    options,
    current:
      select &&
      Array.from(select.selectedOptions)
        .filter(publicOption)
        .map((o) => clean(o.label))[0],
  };
}
export function elements() {
  const roots = document.querySelectorAll<HTMLElement>("[data-voice-root]");
  const nodes = new Set<HTMLElement>();
  for (const root of roots.length ? roots : [document.body]) {
    for (const el of root.querySelectorAll<HTMLElement>(
      interactive + "," + fields + ",h1,h2,h3,[data-voice]",
    )) {
      if (
        !el.matches(interactive + "," + fields) &&
        el.parentElement?.closest("button,a[href],[role=button]")
      )
        continue;
      nodes.add(el);
    }
    for (const el of root.querySelectorAll<HTMLElement>(
      "main p,main dt,main dd,main li,[role=status],[role=alert]",
    )) {
      if (
        !el.closest("form,button,a,table,[data-voice]") &&
        !el.querySelector("button,a,[data-voice]")
      )
        nodes.add(el);
    }
  }
  return [...nodes];
}
export function signature(el: HTMLElement, info: ReturnType<typeof describe>) {
  return JSON.stringify([
    location.href,
    info,
    el instanceof HTMLAnchorElement ? el.href : null,
  ]);
}
