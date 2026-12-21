import { button, escape, icon } from "./common";

type Choice<T> = {
  label: string;
  matches?: (item: T) => boolean;
  order?: (a: T, b: T) => number;
};
export type Group<T> = {
  name: string;
  multiple?: boolean;
  choices: Choice<T>[];
};

export function values<T>(
  name: string,
  items: T[],
  get: (item: T) => string | string[],
): Group<T> {
  const labels = [...new Set(items.flatMap(get))].sort();
  return {
    name,
    multiple: true,
    choices: labels.map((label) => ({
      label,
      matches: (item: T) => [get(item)].flat().includes(label),
    })),
  };
}
export function thresholds<T>(
  name: string,
  levels: number[],
  format: (n: number) => string,
  test: (item: T, n: number) => boolean,
): Group<T> {
  return {
    name,
    choices: levels.map((n) => ({
      label: format(n),
      matches: (item) => test(item, n),
    })),
  };
}
export function filters<T>(items: T[], groups: Group<T>[], render: () => void) {
  const selected = groups.map(() => new Set<number>());
  let open = -1;
  const clear = () => {
    selected.forEach((s) => s.clear());
    open = -1;
  };
  function results(ids: number[], skip = -1) {
    const matches = ids.filter((id) =>
      groups.every(
        (group, g) =>
          g === skip ||
          !selected[g].size ||
          [...selected[g]].some(
            (i) => group.choices[i].matches?.(items[id]) ?? true,
          ),
      ),
    );
    for (const [g, group] of groups.entries()) {
      const sort = group.choices[[...selected[g]][0]]?.order;
      if (sort) matches.sort((a, b) => sort(items[a], items[b]));
    }
    return matches;
  }
  function bar(ids: number[]) {
    const triggers = groups
      .map(({ name, choices, multiple }, g) => {
        const picked = [...selected[g]].map((i) => choices[i].label);
        const text = picked.length
          ? picked[0] + (picked.length > 1 ? " +" + (picked.length - 1) : "")
          : name;
        const label = picked.length ? name + " · " + picked.join(", ") : name;
        const metadata = {
          name,
          options: choices.map((c) => c.label),
          selected: picked,
          multiple: !!multiple,
        };
        return `<button type="button" data-action="menu:${g}" data-voice-allow data-voice-filter="${escape(JSON.stringify(metadata))}" aria-label="${escape(label)}" aria-expanded="${open === g}" aria-controls="filter-options" class="${picked.length ? "chosen" : ""}">${escape(text)} ${icon("ChevronDown")}</button>`;
      })
      .join("");
    const any = selected.some((s) => s.size);
    const group = groups[open];
    let panel = "";
    if (group) {
      const possible = results(ids, open);
      const option = (i: number, text: string, count?: number) => {
        const picked = i === -1 ? !selected[open].size : selected[open].has(i);
        const value = i === -1 ? "Any" : text;
        return `<button type="button" data-voice-allow data-voice-choice="${escape(value)}" data-action="pick:${i}" aria-label="${escape(group.name + " · " + value)}" aria-pressed="${picked}">${picked ? icon("Check") : ""}${escape(text)}${count == null ? "" : `<small>${count}</small>`}</button>`;
      };
      panel = `<div class="row"><strong>${group.name}${group.multiple ? " <small>Choose one or more</small>" : ""}</strong>${button("menu:" + open, icon("X"), "Close filter")}</div>
      <div class="choices">${option(-1, group.name === "Sort" ? "Featured" : "Any")}${group.choices.map(({ label, matches }, i) => option(i, label, matches ? possible.filter((id) => matches(items[id])).length : undefined)).join("")}</div>`;
    }
    return `<div class="filters">
     <div class="chips">${triggers}${any ? button("reset", "Clear all", "Clear all filters", undefined, "clear") : ""}</div>
     <div id="filter-options" ${group ? "" : "hidden"}>${panel}</div></div>`;
  }
  function close() {
    if (open === -1) return;
    const g = open;
    open = -1;
    document.getElementById("filter-options")?.setAttribute("hidden", "");
    document
      .querySelector(`[data-action="menu:${g}"]`)
      ?.setAttribute("aria-expanded", "false");
  }
  document.addEventListener("click", (e) => {
    if (!(e.target as Element).closest(".filters")) close();
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && open !== -1) {
        e.stopImmediatePropagation();
        const g = open;
        close();
        document
          .querySelector<HTMLElement>(`[data-action="menu:${g}"]`)
          ?.focus({ preventScroll: true });
      }
    },
    true,
  );
  window.addEventListener("hashchange", close);
  function act(action: string, i: number) {
    if (!["menu", "pick", "reset"].includes(action)) return false;
    const g = action === "menu" ? i : open;
    if (action === "menu") open = open === i ? -1 : i;
    if (action === "reset") clear();
    if (action === "pick" && open !== -1) {
      const current = selected[open];
      if (i === -1 || !groups[open].multiple) current.clear();
      if (i !== -1) {
        if (current.has(i)) current.delete(i);
        else current.add(i);
      }
      open = -1;
    }
    render();
    const trigger = document.querySelector<HTMLElement>(
      `[data-action="menu:${Math.max(g, 0)}"]`,
    );
    trigger?.focus({ preventScroll: true });
    const bar = document.querySelector(".filters");
    const box = bar?.getBoundingClientRect();
    // Keep the open menu and the first row of matches on screen together.
    if (
      box &&
      (box.top < 0 ||
        box.top > innerHeight * 0.28 ||
        box.bottom > innerHeight - 100)
    )
      bar?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    return true;
  }
  return { results, bar, act, clear, close };
}
