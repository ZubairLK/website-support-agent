import { app, icon, price, button, link, site, escape } from "../common";
import rooms from "./catalog.json";

const cities = ["All cities", ...new Set(rooms.map((room) => room.city))];
const levels = ["", "Gentle", "Easy", "Moderate", "Challenging", "Fiendish"];
const today = new Date();
const dates = Array.from(
  { length: 21 },
  (_, n) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + n, 12),
);
const dateName = (n: number) =>
  dates[n].toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
const image = (i: number) =>
  rooms[i].image + "?auto=format&fit=crop&w=850&q=82";
const summary = (i: number) => {
  const r = rooms[i];
  return [
    r.name,
    r.city,
    r.min + "–" + r.max + " players",
    price(r.price / 100) + " per player",
    levels[r.difficulty],
    r.minutes + " minutes",
  ].join(" · ");
};
let city = 0,
  day = 0,
  players = 4,
  slot = "",
  step = "choose",
  current = -1;
function card(i: number) {
  const room = rooms[i];
  return `<a href="#${room.slug}" data-voice-allow data-voice-match="${escape(room.name)}" data-voice="${escape(summary(i))}" class="card">
    <div class="cover"><img src="${image(i)}" alt=""><span>${room.city}</span></div>
    <div class="copy"><h3>${room.name}</h3><p>${room.tagline}</p>
      <div class="row meta"><b>${levels[room.difficulty]}</b><span>${icon("UsersRound")} ${room.min}–${room.max}</span><span>${icon("Clock3")} ${room.minutes} min</span></div>
      <div class="row bottom"><span>From <b>${price(room.price / 100)}</b> per player</span>${icon("ArrowRight")}</div>
    </div></a>`;
}
function catalogue() {
  const ids = [1, 2, 13, 10, 12, 5, 8, 0, 4, 6, 7, 9, 11, 3].filter(
    (i) => rooms[i] && (!city || rooms[i].city === cities[city]),
  );
  return `<section class="banner"><div class="wrap">
    <div><h1>Sixty minutes to<br>find the way out</h1>
    <p data-voice="14 escape rooms in Leeds, Manchester, Sheffield and York. Private games for 2 to 8 players.">14 escape rooms across four cities. Private games for 2 to 8 players.</p>
    ${button("find", "Find a room " + icon("ArrowRight"), undefined, undefined, "primary")}</div>
    <div class="doors">${[1, 2, 13, 7].map((i) => `<div><img alt="" src="${image(i)}"><b>${rooms[i].name}</b></div>`).join("")}</div>
  </div></section>
  <section id="rooms" class="wrap"><h2>Choose your room</h2>
    <div class="chips">${cities.map((c, i) => button("city:" + i, c, "Filter rooms · " + c, city === i)).join("")}</div>
    <div class="grid">${ids.map(card).join("")}</div>
  </section>`;
}
function booking(i: number) {
  const r = rooms[i];
  const times = r.byDay[dates[day].getDay()];
  const free = (time: string) =>
    day > 0 || time > new Date().toTimeString().slice(0, 5);
  const amount = Number(times.find((t) => t[0] === slot)?.[1] ?? r.price);
  const total = price((players * amount) / 100);
  const details = `${dateName(day)}, ${slot} · ${players} players · ${total}`;
  const facts = [
    ["Team size", r.min + "–" + r.max + " players"],
    ["Game time", r.minutes + " minutes"],
    ["Difficulty", levels[r.difficulty]],
    ["Price", "From " + price(r.price / 100)],
  ];
  const slotOptions = times
    .map(([t, pp], n) => {
      const time = String(t),
        tag = time + " · " + price(Number(pp) / 100) + " per player";
      return free(time)
        ? button("time:" + n, time, tag, slot === time)
        : `<button disabled data-voice-ignore>${time}</button>`;
    })
    .join("");
  const form = `<h2>Book your game</h2>
    <div class="dates" aria-label="Dates">${dates
      .map((_, n) =>
        button(
          "day:" + n,
          dateName(n)
            .split(" ")
            .map((word) => "<span>" + word + "</span>")
            .join(""),
          "Choose " + dateName(n),
          n === day,
        ),
      )
      .join("")}</div>
    <h3 data-voice="Available times on ${dateName(day)} only">Times for ${dateName(day)}</h3>
    <div class="times">${slotOptions}</div>
    ${times.some((t) => free(String(t[0]))) ? "" : '<p data-voice="No times left on the selected day">No times left. Choose another day.</p>'}
    <h3 data-voice="Group size now ${players}">Players</h3>
    <div class="players">${Array.from({ length: r.max - r.min + 1 }, (_, n) => button("people:" + (r.min + n), String(r.min + n), "Set " + (r.min + n) + " players", players === r.min + n)).join("")}</div>
    <div class="row due"><div data-voice="${slot ? details : players + " players, select a time"}"><span>${players} × ${price(amount / 100)}</span><b>${slot ? total : "From " + total}</b></div>
      ${slot ? button("review", "Continue with " + slot, undefined, undefined, "primary") : "<button disabled>Pick a time</button>"}</div>`;
  const review = `<h2>Review your game</h2><p>${r.name} · ${r.city}</p><p data-voice="${details}">${details}</p>
    ${button("edit", "Change time or players")} ${button("confirm", "Confirm booking", undefined, undefined, "primary")}`;
  const done = `<h2>Demo booking confirmed</h2><p data-voice="${escape(r.name + " · " + details)}">${r.name}<br>${details}</p>${link("", "Choose another room", "Choose another room", "primary")}`;
  return `<div class="room-head" style="background-image:linear-gradient(90deg,#091d22f2,#0d24268c),url('${image(i)}')">
    <div class="wrap">${link("", icon("ChevronLeft") + " All rooms", "Back to all rooms", "back")}
    <p>${icon("MapPin")} ${r.city}</p><h1>${r.name}</h1><p>${r.tagline}</p></div></div>
    <div class="wrap room-body"><section>
      <dl>${facts.map(([name, val]) => `<div data-voice="${name} · ${val}"><dt>${name}</dt><dd>${val}</dd></div>`).join("")}</dl>
      <h2>Good to know</h2>
      <p data-voice="Private room for your group. Arrive 15 minutes before the game.">The room is yours alone. Arrive 15 minutes early for the briefing.</p>
    </section><aside>${step === "choose" ? form : step === "review" ? review : done}
      <small>Demo only. No real reservation or payment.</small></aside></div>`;
}
function render() {
  const i = rooms.findIndex((r) => r.slug === location.hash.slice(1));
  const strip = app.querySelector(".dates")?.scrollLeft || 0;
  if (i !== current) {
    current = i;
    step = "choose";
    slot = "";
    day = 0;
    if (i >= 0) players = Math.min(rooms[i].max, Math.max(rooms[i].min, 4));
  }
  const title = i < 0 ? "Escape Room Bookings" : summary(i);
  document.title = title;
  app.innerHTML = `<header><div class="wrap row">${link("", icon("KeyRound") + "Escape Room Bookings", "Escape Room Bookings home", "logo")}
  ${i < 0 ? button("find", "Rooms") : link("", "All rooms", "View all rooms")}</div></header>
  <main data-voice-summary="${escape(title)}">${i < 0 ? catalogue() : booking(i)}</main>`;
  const datesEl = app.querySelector(".dates");
  if (datesEl) datesEl.scrollLeft = strip;
}
site("rooms", render, (action, arg) => {
  if (action === "city") city = arg;
  if (action === "day") {
    day = arg;
    slot = "";
  }
  if (action === "time" && current >= 0)
    slot = String(rooms[current].byDay[dates[day].getDay()][arg][0]);
  if (action === "people") players = arg;
  if (action === "review" && slot) step = "review";
  if (action === "edit") step = "choose";
  if (action === "confirm" && step === "review" && slot) step = "done";
  render();
  if (["city", "find"].includes(action))
    document.querySelector("#rooms")?.scrollIntoView({ behavior: "smooth" });
  if (["review", "confirm", "edit"].includes(action))
    document.querySelector("aside")?.scrollIntoView({ block: "nearest" });
});
