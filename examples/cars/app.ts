import {
  app,
  icon,
  link,
  button,
  photo,
  site,
  price,
  read,
  save,
  escape,
} from "../common";
const cars = [
  {
    name: "Tourer XL",
    body: "MPV",
    year: 2022,
    price: 18400,
    miles: 28450,
    seats: 7,
    isofix: 3,
    fuel: "Diesel",
    gear: "Automatic",
    town: "Leeds",
    colour: "Midnight blue",
    boot: 320,
  },
  {
    name: "Summit Sport",
    body: "SUV",
    year: 2023,
    price: 19750,
    miles: 18200,
    seats: 5,
    isofix: 2,
    fuel: "Hybrid",
    gear: "Automatic",
    town: "York",
    colour: "Pearl white",
    boot: 515,
  },
  {
    name: "City Sprint",
    body: "Hatchback",
    year: 2021,
    price: 9950,
    miles: 35400,
    seats: 5,
    isofix: 2,
    fuel: "Petrol",
    gear: "Manual",
    town: "Manchester",
    colour: "Burnt orange",
    boot: 288,
  },
  {
    name: "Highland AWD",
    body: "SUV",
    year: 2024,
    price: 27800,
    miles: 11500,
    seats: 7,
    isofix: 3,
    fuel: "Hybrid",
    gear: "Automatic",
    town: "Sheffield",
    colour: "Forest green",
    boot: 275,
  },
  {
    name: "Estate SE",
    body: "Estate",
    year: 2022,
    price: 15200,
    miles: 41000,
    seats: 5,
    isofix: 2,
    fuel: "Petrol",
    gear: "Manual",
    town: "Manchester",
    colour: "Silver",
    boot: 610,
  },
  {
    name: "Voyager Plus",
    body: "MPV",
    year: 2021,
    price: 16450,
    miles: 46200,
    seats: 7,
    isofix: 3,
    fuel: "Diesel",
    gear: "Automatic",
    town: "York",
    colour: "Burgundy",
    boot: 410,
  },
];
const key = "cars:shortlist";
let saved = read(key);
const filters = [
  {
    name: "Under £20,000",
    accept: (car: (typeof cars)[number]) => car.price < 20000,
  },
  { name: "7 seats", accept: (car: (typeof cars)[number]) => car.seats >= 7 },
  {
    name: "3 ISOFIX positions",
    accept: (car: (typeof cars)[number]) => car.isofix >= 3,
  },
  {
    name: "Under 30,000 miles",
    accept: (car: (typeof cars)[number]) => car.miles < 30000,
  },
  {
    name: "Automatic",
    accept: (car: (typeof cars)[number]) => car.gear === "Automatic",
  },
  {
    name: "Hybrid",
    accept: (car: (typeof cars)[number]) => car.fuel === "Hybrid",
  },
];
const selected = new Set<number>();
let cheapest = false;
const mileage = (i: number) => cars[i].miles.toLocaleString("en-GB") + " miles";
function summary(i: number) {
  const car = cars[i];
  return [
    car.name,
    price(car.price),
    car.year,
    mileage(i),
    car.body,
    car.fuel,
    car.gear,
    car.seats + " seats",
    car.isofix + " ISOFIX",
    car.boot + " L boot",
    car.town,
  ].join(" · ");
}
function favourite(i: number) {
  const text = saved.includes(i) ? "Remove from shortlist" : "Shortlist";
  return button(
    "save:" + i,
    icon("Heart"),
    text + " " + cars[i].name,
    saved.includes(i),
    "heart",
  );
}
function card(i: number) {
  const c = cars[i];
  return `<article>
    <a href="#car-${i}" data-voice-allow data-voice="${summary(i)}" data-voice-match="${c.name}" class="listing">
      ${photo(i, c.colour + " " + c.body)}
      <div class="body">
        <div class="row"><h2>${c.name}</h2><b>${price(c.price)}</b></div>
        <p>${c.year} &nbsp;·&nbsp; ${c.body} &nbsp;·&nbsp; ${c.colour}</p>
        <div class="stats"><span>${icon("Gauge")}${mileage(i)}</span><span>${icon("Fuel")}${c.fuel}</span><span>${icon("UsersRound")}${c.seats} seats</span></div>
        <div class="row place"><span>${icon("MapPin")}${c.town}</span><strong>View details ${icon("ArrowRight")}</strong></div>
      </div>
    </a>${favourite(i)}
  </article>`;
}
function results() {
  const ids = cars
    .map((_, i) => i)
    .filter((i) => [...selected].every((f) => filters[f].accept(cars[i])));
  if (cheapest) ids.sort((a, b) => cars[a].price - cars[b].price);
  return `<section class="headline"><div class="row wrap"><div><p>Used cars</p><h1>Find your next car.</h1></div>
    <span class="note">Sample listings · UK</span></div></section>
    <section class="wrap">
      <div class="chips">${filters.map((f, i) => button("filter:" + i, (selected.has(i) ? icon("Check") : "") + f.name, f.name, selected.has(i))).join("")}
      ${button("clear", "Clear filters", undefined, undefined, "clear")}</div>
      <div class="row results"><h2>${ids.length} ${ids.length === 1 ? "car" : "cars"} found</h2>
      ${button("sort", icon("SlidersHorizontal") + (cheapest ? "Lowest price first" : "Sort by price"), undefined, cheapest)}</div>
      <div class="grid">${ids.map(card).join("")}</div>
      ${ids.length ? "" : '<div class="empty">Try removing a filter to see more cars.</div>'}
    </section>`;
}
function details(i: number) {
  const car = cars[i];
  return `<div class="wrap">${link("", icon("ChevronLeft") + " All cars", "Back to all cars", "back")}
    <div class="split"><article>${photo(i, car.name)}${favourite(i)}</article>
    <div><p>${car.year} / ${car.colour} / ${car.town}</p><h1>${car.name}</h1><h2>${price(car.price)}</h2>
    <dl>${[
      ["Mileage", mileage(i)],
      ["Transmission", car.gear],
      ["Fuel", car.fuel],
      ["Seats", car.seats],
      ["ISOFIX positions", car.isofix],
      ["Boot capacity", car.boot + " litres"],
    ]
      .map(
        ([a, b]) =>
          `<div data-voice="${a} · ${b}"><dt>${a}</dt><dd>${b}</dd></div>`,
      )
      .join("")}</dl>
    ${button("save:" + i, icon("Heart") + (saved.includes(i) ? "Remove from shortlist" : "Add to shortlist"), undefined, undefined, "cta")}
    <p class="note">Sample vehicle. Check the exact seat layout and child seat fit with the seller.</p></div></div></div>`;
}
function shortlist() {
  return `<section class="wrap">${link("", icon("ChevronLeft") + " All cars", "Back to all cars", "back")}<h1>Your shortlist</h1>
    ${
      saved.length
        ? `<div class="compare">${saved
            .map(
              (i) => `<div>
       ${card(i)}
       <dl>${[
         ["Seats", cars[i].seats],
         ["ISOFIX positions", cars[i].isofix],
         ["Boot", cars[i].boot + " L"],
         ["Gearbox", cars[i].gear],
       ]
         .map(
           ([name, value]) =>
             `<div data-voice="${cars[i].name} ${name} · ${value}"><dt>${name}</dt><dd>${value}</dd></div>`,
         )
         .join("")}</dl>
    </div>`,
            )
            .join("")}</div>`
        : '<div class="empty">Save cars with the heart to compare them here.</div>'
    }</section>`;
}
function render() {
  const i = Number(location.hash.match(/^#car-(\d)$/)?.[1]);
  const title = cars[i]
    ? summary(i)
    : location.hash === "#shortlist"
      ? "Your shortlisted cars"
      : "Used cars";
  document.title = title + " · Car finder";
  app.innerHTML = `<header><div class="row wrap">
    ${link("", icon("CarFront") + "Car finder", "Car finder home", "logo")}
    ${link("shortlist", icon("Heart") + " Shortlist (" + saved.length + ")", "Compare shortlist, " + saved.length + " saved", "saved")}
  </div></header>
  <main data-voice-summary="${escape(title)}">${cars[i] ? details(i) : location.hash === "#shortlist" ? shortlist() : results()}</main>`;
}
site("cars", render, (name, i) => {
  if (name === "save") {
    saved = saved.includes(i) ? saved.filter((n) => n !== i) : [...saved, i];
    save(key, saved);
  }
  if (name === "filter") {
    if (selected.has(i)) selected.delete(i);
    else selected.add(i);
  }
  if (name === "clear") selected.clear();
  if (name === "sort") cheapest = !cheapest;
  render();
});
window.addEventListener("storage", (e) => {
  if (e.key === key) {
    saved = read(key);
    render();
  }
});
