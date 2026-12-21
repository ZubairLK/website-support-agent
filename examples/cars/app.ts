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
import { filters, thresholds, values } from "../filters";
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
  {
    name: "City Volt",
    body: "Hatchback",
    year: 2023,
    price: 13900,
    miles: 14300,
    seats: 5,
    isofix: 2,
    fuel: "Electric",
    gear: "Automatic",
    town: "Manchester",
    colour: "Ice blue",
    boot: 350,
  },
  {
    name: "Regent Lux",
    body: "Saloon",
    year: 2022,
    price: 21900,
    miles: 26200,
    seats: 5,
    isofix: 2,
    fuel: "Hybrid",
    gear: "Automatic",
    town: "Leeds",
    colour: "Black",
    boot: 480,
  },
  {
    name: "Shuttle LWB",
    body: "MPV",
    year: 2023,
    price: 23950,
    miles: 33700,
    seats: 8,
    isofix: 4,
    fuel: "Diesel",
    gear: "Manual",
    town: "Liverpool",
    colour: "White",
    boot: 665,
  },
  {
    name: "Coast Roadster",
    body: "Convertible",
    year: 2020,
    price: 12800,
    miles: 52600,
    seats: 2,
    isofix: 0,
    fuel: "Petrol",
    gear: "Manual",
    town: "Sheffield",
    colour: "Red",
    boot: 145,
  },
  {
    name: "Summit EV",
    body: "SUV",
    year: 2025,
    price: 29750,
    miles: 8400,
    seats: 5,
    isofix: 2,
    fuel: "Electric",
    gear: "Automatic",
    town: "York",
    colour: "Graphite grey",
    boot: 565,
  },
  {
    name: "Estate Touring",
    body: "Estate",
    year: 2024,
    price: 19300,
    miles: 22300,
    seats: 5,
    isofix: 3,
    fuel: "Hybrid",
    gear: "Automatic",
    town: "Liverpool",
    colour: "Cobalt blue",
    boot: 595,
  },
];
const key = "cars:shortlist";
let saved = read(key, cars.length);
const search = filters(
  cars,
  [
    thresholds(
      "Min price",
      [10000, 15000, 20000, 25000],
      (n) => "From " + price(n),
      (c, n) => c.price >= n,
    ),
    thresholds(
      "Max price",
      [10000, 12000, 15000, 18000, 20000, 22000, 25000, 30000],
      (n) => "Under " + price(n),
      (c, n) => c.price < n,
    ),
    values("Body type", cars, (c) => c.body),
    values("Fuel", cars, (c) => c.fuel),
    { ...values("Gearbox", cars, (c) => c.gear), multiple: false },
    thresholds(
      "Mileage",
      [10000, 15000, 20000, 25000, 30000, 40000, 50000, 60000],
      (n) => "Under " + n.toLocaleString("en-GB") + " miles",
      (c, n) => c.miles < n,
    ),
    thresholds(
      "Year",
      [2021, 2022, 2023, 2024, 2025],
      (n) => n + " or newer",
      (c, n) => c.year >= n,
    ),
    values("Location", cars, (c) => c.town),
    thresholds(
      "Seats",
      [2, 4, 5, 6, 7, 8],
      (n) => n + "+ seats",
      (c, n) => c.seats >= n,
    ),
    thresholds(
      "ISOFIX",
      [1, 2, 3, 4],
      (n) => n + "+ ISOFIX",
      (c, n) => c.isofix >= n,
    ),
    thresholds(
      "Boot space",
      [250, 300, 400, 500, 550, 600],
      (n) => n + "+ litres",
      (c, n) => c.boot >= n,
    ),
    values("Colour", cars, (c) =>
      c.colour
        .split(" ")
        .at(-1)!
        .replace(/^./, (a) => a.toUpperCase()),
    ),
    {
      name: "Sort",
      choices: [
        { label: "Lowest price", order: (a, b) => a.price - b.price },
        { label: "Highest price", order: (a, b) => b.price - a.price },
        { label: "Lowest mileage", order: (a, b) => a.miles - b.miles },
        { label: "Newest first", order: (a, b) => b.year - a.year },
        { label: "Largest boot", order: (a, b) => b.boot - a.boot },
      ],
    },
  ],
  render,
);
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
    car.colour,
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
  const all = cars.map((_, i) => i);
  const ids = search.results(all);
  return `<section class="headline"><div class="row wrap"><div><p>Used cars</p><h1>Find your next car.</h1></div>
    <span class="note">Sample listings · UK</span></div></section>
    <section class="wrap">
      ${search.bar(all)}
      <div class="row results"><h2 aria-live="polite">${ids.length} ${ids.length === 1 ? "car" : "cars"} found</h2></div>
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
  const i = Number(location.hash.match(/^#car-(\d+)$/)?.[1]);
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
  if (search.act(name, i)) return;
  render();
});
window.addEventListener("storage", (e) => {
  if (e.key === key) {
    saved = read(key, cars.length);
    render();
  }
});
