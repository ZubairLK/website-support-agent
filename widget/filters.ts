// A site may publish its public menu choices on a visible, permitted button.
// Only actual, visible option buttons inside its controlled panel can be clicked.
export type Choice = { filter: string; value: string };
type Menu = {
  name: string;
  options: string[];
  selected: string[];
  multiple: boolean;
};
type Control = { element: HTMLElement; canClick: boolean; id: string };
const strings = (values: unknown): values is string[] =>
  Array.isArray(values) &&
  values.length <= 60 &&
  values.every((v) => typeof v === "string" && v.length > 0 && v.length <= 90);
export function menus(list: Control[]) {
  return list.flatMap(({ element, canClick, id }) => {
    const raw = element.dataset.voiceFilter;
    if (
      !raw ||
      raw.length > 6000 ||
      !canClick ||
      !(element instanceof HTMLButtonElement) ||
      !element.getAttribute("aria-controls")
    )
      return [];
    try {
      const { name, options, selected, multiple } = JSON.parse(raw);
      if (
        !strings([name]) ||
        !strings(options) ||
        !strings(selected) ||
        !selected.every((v) => options.includes(v))
      )
        return [];
      const menu: Menu = {
        name,
        options,
        selected,
        multiple: multiple === true,
      };
      return [{ menu, id, element }];
    } catch {
      return [];
    }
  });
}

export async function applyFilters(
  choices: Choice[],
  controls: () => Control[],
  click: (id: string) => Promise<object>,
) {
  const invalid = {
    error:
      "Use exact available filter names and values. Inspect the page again.",
  };
  const changed = {
    error: "The menu changed or is unavailable. Stop and inspect again.",
  };
  if (!Array.isArray(choices) || !choices.length || choices.length > 16)
    return invalid;
  const find = (name: string) =>
    menus(controls()).find((c) => c.menu.name === name);
  const requests = new Map<string, Set<string>>();
  for (const choice of choices) {
    const entry = find(choice?.filter);
    if (
      !entry ||
      !(choice.value === "Any" || entry.menu.options.includes(choice.value))
    )
      return invalid;
    const requested = requests.get(choice.filter) ?? new Set<string>();
    requested.add(choice.value);
    if (requested.size > 1 && (!entry.menu.multiple || requested.has("Any")))
      return invalid;
    requests.set(choice.filter, requested);
  }
  const path = location.href;
  for (const [name, requested] of requests) {
    const entry = find(name);
    if (!entry) return changed;
    const { selected, multiple } = entry.menu;
    // Multiple values are alternatives. Replace just this group and retain all other groups.
    const steps = requested.has("Any")
      ? selected.length
        ? ["Any"]
        : []
      : [
          ...(multiple ? selected.filter((v) => !requested.has(v)) : []),
          ...[...requested].filter((v) => !selected.includes(v)),
        ];
    for (const value of steps) {
      let opener = find(name);
      if (!opener || location.href !== path) return changed;
      if (opener.element.getAttribute("aria-expanded") !== "true") {
        const result = await click(opener.id);
        if (!("clicked" in result)) return result;
        opener = find(name);
      }
      if (
        !opener ||
        location.href !== path ||
        opener.element.getAttribute("aria-expanded") !== "true"
      )
        return changed;
      const panel = document.getElementById(
        opener.element.getAttribute("aria-controls")!,
      );
      const item = controls().find(
        (c) =>
          c.canClick &&
          c.element instanceof HTMLButtonElement &&
          panel?.contains(c.element) &&
          c.element.dataset.voiceChoice === value,
      );
      if (!item) return changed;
      const result = await click(item.id);
      if (!("clicked" in result)) return result;
    }
    const after = find(name)?.menu.selected;
    const wanted = [...requested].filter((v) => v !== "Any");
    if (
      !after ||
      after.length !== wanted.length ||
      !wanted.every((v) => after.includes(v))
    )
      return changed;
  }
  return { applied: choices };
}
