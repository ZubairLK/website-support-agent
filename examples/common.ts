import {
  createElement,
  ArrowUpRight,
  Gift,
  CarFront,
  KeyRound,
  ChevronLeft,
  ChevronDown,
  Check,
  Minus,
  Plus,
  Heart,
  ShoppingBag,
  Flower2,
  ArrowRight,
  Van,
  AudioLines,
  Clock3,
  UsersRound,
  MapPin,
  Gauge,
  CalendarDays,
  Fuel,
  Trash2,
  SlidersHorizontal,
  X,
  CheckCheck,
} from "lucide";

const icons = {
  ArrowUpRight,
  Gift,
  CarFront,
  KeyRound,
  ChevronLeft,
  ChevronDown,
  Check,
  Minus,
  Plus,
  Heart,
  ShoppingBag,
  Flower2,
  ArrowRight,
  Van,
  AudioLines,
  Clock3,
  UsersRound,
  MapPin,
  Gauge,
  CalendarDays,
  Fuel,
  Trash2,
  SlidersHorizontal,
  X,
  CheckCheck,
};
export const icon = (name: keyof typeof icons) =>
  createElement(icons[name], { "aria-hidden": "true" }).outerHTML;
export const app = document.getElementById("app")!;
export const price = (n: number) =>
  "£" + n.toLocaleString("en-GB", { maximumFractionDigits: 2 });
export const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export function photo(id: number, title: string) {
  return `<div class="photo${id >= 6 ? " extra" : ""}" role="img" aria-label="${escape(title)}"><div style="background-position:${(id % 3) * 50}% ${Math.floor((id % 6) / 3) * 100}%"></div></div>`;
}
export function button(
  action: string,
  text: string,
  label?: string,
  selected?: boolean,
  cls = "",
) {
  return `<button type="button" class="${cls}" data-action="${escape(action)}" data-voice-allow ${label ? `aria-label="${escape(label)}" data-voice="${escape(label)}"` : ""} ${selected === undefined ? "" : `aria-pressed="${selected}"`}>${text}</button>`;
}
export function link(to: string, text: string, label: string, cls = "") {
  return `<a href="#${to}" class="${cls}" data-voice-allow data-voice="${escape(label)}" aria-label="${escape(label)}">${text}</a>`;
}
export function read(key: string, size: number): number[] {
  try {
    const result = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(result))
      return result.filter((n) => Number.isInteger(n) && n >= 0 && n < size);
  } catch {}
  return [];
}
export function save(key: string, value: number[]) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
export function site(
  active: "gifts" | "cars" | "rooms",
  render: () => void,
  act: (name: string, arg: number) => void,
) {
  document.getElementById("demos")!.innerHTML =
    `<nav class="examples" aria-label="Voice demos">
      <span>${icon("AudioLines")} Voice demos</span>
      <div>${(
        [
          ["gifts", "/", "Gift shop", "Gift"],
          ["cars", "/cars/", "Cars", "CarFront"],
          ["rooms", "/rooms/", "Escape rooms", "KeyRound"],
        ] as const
      )
        .map(
          ([id, url, name, symbol]) =>
            `<a href="${url}" ${active === id ? 'aria-current="page"' : ""}>${icon(symbol)}${name}</a>`,
        )
        .join("")}</div>
      <a href="https://azkytech.com/" target="_blank" rel="noopener noreferrer">Built by AZKY ${icon("ArrowUpRight")}</a>
    </nav>`;
  app.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement)?.closest<HTMLElement>("[data-action]");
    if (!el) return;
    const [action, arg] = el.dataset.action!.split(":");
    act(action, Number(arg));
  });
  window.addEventListener("hashchange", () => {
    render();
    window.scrollTo(0, 0);
  });
  render();
}
