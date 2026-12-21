import {
  app,
  icon,
  button,
  link,
  site,
  price,
  photo,
  read,
  save,
  escape,
} from "../common";
import { filters, thresholds, values } from "../filters";
const gifts = [
  {
    name: "Sage watering can",
    category: "Garden",
    amount: 38,
    days: 1,
    interests: ["Gardening"],
    occasions: ["Birthday", "Housewarming", "Mother’s Day"],
    materials: ["Metal"],
    description:
      "A one-litre enamel can with a long brass spout for windowsill pots and hard-to-reach leaves.",
  },
  {
    name: "Sunday stripe mug",
    category: "Kitchen",
    amount: 18,
    days: 1,
    interests: ["Tea", "Coffee"],
    occasions: ["Thank you", "Birthday", "Christmas"],
    materials: ["Ceramic"],
    description:
      "A chunky stoneware mug for slow mornings. Each cobalt stripe is painted by hand.",
  },
  {
    name: "Kitchen herb trio",
    category: "Garden",
    amount: 32,
    days: 5,
    interests: ["Cooking", "Gardening"],
    occasions: ["Housewarming", "Thank you"],
    materials: ["Ceramic"],
    description:
      "Basil, thyme and rosemary in three terracotta pots. A sunny windowsill is all they need.",
  },
  {
    name: "Gingham wool throw",
    category: "Home",
    amount: 68,
    days: 1,
    interests: ["Interiors", "Reading"],
    occasions: ["Housewarming", "Anniversary", "Christmas"],
    materials: ["Wool"],
    description:
      "A soft wool blanket in rust and cream with a fringed edge. Generously sized for the sofa.",
  },
  {
    name: "Slow coffee set",
    category: "Kitchen",
    amount: 46,
    days: 2,
    interests: ["Coffee"],
    occasions: ["Birthday", "Wedding", "Christmas"],
    materials: ["Glass", "Ceramic"],
    description:
      "A glass carafe with a ceramic pour-over cone. Makes two cups at a time.",
  },
  {
    name: "Gardener’s tool kit",
    category: "Garden",
    amount: 54,
    days: 1,
    interests: ["Gardening", "Outdoors"],
    occasions: ["Birthday", "Retirement", "Father’s Day"],
    materials: ["Metal", "Wood"],
    description:
      "A hand fork and trowel with ash handles, plus a pair of hard-wearing gardening gloves.",
  },
  {
    name: "Cedar candle",
    category: "Home",
    amount: 24,
    days: 1,
    interests: ["Interiors", "Reading"],
    occasions: ["Thank you", "Housewarming", "Mother’s Day", "Christmas"],
    materials: ["Glass"],
    description:
      "Cedar and orange peel in amber glass. The cotton wick burns for about 40 hours.",
  },
  {
    name: "Linen notebook & pen",
    category: "Leisure",
    amount: 28,
    days: 1,
    interests: ["Writing", "Reading"],
    occasions: ["Graduation", "Thank you", "Birthday"],
    materials: ["Linen", "Metal"],
    description:
      "A clothbound A5 notebook with 160 lined pages, a ribbon bookmark and a brass pen.",
  },
  {
    name: "Walnut chess set",
    category: "Leisure",
    amount: 72,
    days: 2,
    interests: ["Board games"],
    occasions: ["Birthday", "Retirement", "Christmas", "Father’s Day"],
    materials: ["Wood"],
    description:
      "A 35 cm walnut and maple board with weighted wooden pieces and a cotton storage bag.",
  },
  {
    name: "Willow picnic hamper",
    category: "Leisure",
    amount: 89,
    days: 5,
    interests: ["Outdoors", "Cooking"],
    occasions: ["Anniversary", "Wedding", "Birthday"],
    materials: ["Wicker"],
    description:
      "A handwoven basket for two with plates, cutlery and a red gingham napkin.",
  },
  {
    name: "Blush tea set",
    category: "Kitchen",
    amount: 42,
    days: 1,
    interests: ["Tea", "Interiors"],
    occasions: ["Wedding", "Anniversary", "Birthday", "Mother’s Day"],
    materials: ["Ceramic"],
    description:
      "A speckled stoneware teapot and two matching cups. The pot holds 600 ml.",
  },
  {
    name: "Copper roof bird feeder",
    category: "Garden",
    amount: 35,
    days: 2,
    interests: ["Wildlife", "Outdoors", "Gardening"],
    occasions: ["Retirement", "Housewarming", "Father’s Day"],
    materials: ["Wood", "Metal"],
    description:
      "Hang this oak feeder from a branch and watch the garden birds from your window. The copper roof keeps seed dry.",
  },
];
const key = "gifts:basket";
let basket = read(key, gifts.length),
  category = "All gifts";
const categories = ["All gifts", "Garden", "Kitchen", "Home", "Leisure"];
const deliveryLabels: Record<number, string> = {
  1: "Arrives tomorrow",
  2: "Arrives in 2 days",
  5: "Arrives in 3–5 days",
};
const arrives = (id: number) => deliveryLabels[gifts[id].days];
const search = filters(
  gifts,
  [
    values("Interest", gifts, (g) => g.interests),
    values("Occasion", gifts, (g) => g.occasions),
    thresholds(
      "Budget",
      [20, 25, 30, 35, 40, 45, 50, 60, 75, 100],
      (n) => "Under " + price(n),
      (g, n) => g.amount < n,
    ),
    thresholds(
      "Delivery",
      [1, 2, 5],
      (n) => (n === 1 ? "Arrives tomorrow" : "Within " + n + " days"),
      (g, n) => g.days <= n,
    ),
    values("Material", gifts, (g) => g.materials),
    {
      name: "Sort",
      choices: [
        { label: "Lowest price", order: (a, b) => a.amount - b.amount },
        { label: "Highest price", order: (a, b) => b.amount - a.amount },
        { label: "Soonest delivery", order: (a, b) => a.days - b.days },
      ],
    },
  ],
  render,
);
const facts = (id: number) =>
  [
    gifts[id].name,
    price(gifts[id].amount),
    gifts[id].category,
    arrives(id),
    gifts[id].interests.join(", "),
    gifts[id].materials.join(", "),
  ].join(" · ");
const add = (id: number) =>
  button(
    "add:" + id,
    icon("Plus") + " Add",
    "Add " + gifts[id].name + " to basket",
    undefined,
    "add",
  );
function product(id: number) {
  const gift = gifts[id],
    count = basket.filter((n) => n === id).length;
  return `<article>
    ${link("gift-" + id, photo(id, gift.name), facts(id), "product-image").replace("data-voice-allow", `data-voice-allow data-voice-match="${gift.name}"`)}
    <div class="row info"><div><h3>${gift.name}</h3><p>${price(gift.amount)} <span>· ${arrives(id)}</span></p></div>${add(id)}</div>
    ${count ? `<small data-voice="${count} × ${gift.name} in basket">${icon("Check")} ${count} in basket</small>` : ""}
  </article>`;
}
function catalogue() {
  const ids = gifts
    .map((_, id) => id)
    .filter(
      (id) => category === "All gifts" || gifts[id].category === category,
    );
  const items = search.results(ids);
  return `<section class="hero">
    <div><p>${icon("Gift")} The gift edit</p>
    <h1>Gifts worth<br><em>giving.</em></h1>
    <span data-voice="Free UK delivery on orders over £60">Free UK delivery on orders over £60.</span></div>
  </section>
  <section id="collection"><div class="row section-title"><h2 aria-live="polite">${category} <small>${items.length}</small></h2>
    ${search.bar(ids)}</div>
    ${items.length ? `<div class="grid">${items.map(product).join("")}</div>` : `<div class="empty"><h3>No matching gifts in this collection</h3><p>Try changing a filter or browsing all gifts.</p></div>`}
  </section>`;
}
function details(id: number) {
  const gift = gifts[id];
  return `${link("", icon("ChevronLeft") + " Back to gifts", "Back to gifts", "back")}
    <div class="details">${photo(id, gift.name)}
    <div><p class="tag">${gift.category}</p><h1>${gift.name}</h1><h2>${price(gift.amount)}</h2>
    <p data-voice="${escape(gift.description)}">${gift.description}</p>
    <p>Materials · ${gift.materials.join(" & ")}</p>
    <p class="flex" data-voice="${arrives(id)}">${icon("Van")}${arrives(id)}</p>
    ${button("add:" + id, icon("ShoppingBag") + " Add to basket", "Add " + gift.name + " to basket", undefined, "primary")}
    ${basket.includes(id) ? link("basket", "In your basket · View basket", "View basket", "back") : ""}</div></div>`;
}
function cart() {
  if (!basket.length)
    return `<div class="empty"><h1>Your basket is empty</h1>${link("", "Explore the gifts", "Explore the gifts", "primary")}</div>`;
  const total = basket.reduce((sum, id) => sum + gifts[id].amount, 0);
  const shipping = total > 60 ? 0 : 4;
  return `<section class="basket">${link("", icon("ChevronLeft") + " Keep shopping", "Keep shopping", "back")}
    <h1>Your basket</h1>
    ${[...new Set(basket)]
      .map((id) => {
        const gift = gifts[id],
          qty = basket.filter((n) => n === id).length;
        return `<article class="item">
        ${photo(id, gift.name)}<div data-voice="${facts(id)}, quantity ${qty}"><h3>${gift.name}</h3><p>${arrives(id)}</p></div>
        <div class="flex count">${button("less:" + id, icon("Minus"), "Decrease " + gift.name)}${qty}${button("add:" + id, icon("Plus"), "Increase " + gift.name)}</div>
        <b>${price(qty * gift.amount)}</b>${button("remove:" + id, icon("Trash2"), "Remove " + gift.name)}
      </article>`;
      })
      .join("")}
    <div class="row" data-voice="Delivery ${price(shipping)}"><span>Delivery</span><span>${shipping ? price(shipping) : "Free"}</span></div>
    <div class="row" data-voice="Basket total including delivery ${price(total + shipping)}"><h2>Total</h2><h2>${price(total + shipping)}</h2></div>
    <p class="notice">This is a demo basket. No orders or payments are taken.</p></section>`;
}
function render() {
  const id = Number(location.hash.match(/^#gift-(\d+)$/)?.[1]);
  const title = gifts[id]
    ? facts(id)
    : location.hash === "#basket"
      ? "Gift basket"
      : category;
  document.title = title + " · Good Gifts";
  app.innerHTML = `<div class="wrap" data-voice-summary="${escape(title)}">
    <header class="row">
    ${link("", icon("Flower2") + "Good Gifts", "Good Gifts home", "brand")}
    <nav>${categories.map((c, i) => button("category:" + i, c, undefined, category === c)).join("")}</nav>
    ${link("basket", icon("ShoppingBag") + ` Basket <b>${basket.length}</b>`, "Open basket, " + basket.length + " items", "basket-link")}
    </header><main>${gifts[id] ? details(id) : location.hash === "#basket" ? cart() : catalogue()}</main></div>`;
}
site("gifts", render, (action, id) => {
  if (search.act(action, id)) return;
  if (action === "category") {
    category = categories[id];
    search.close();
    if (!id) search.clear();
    if (location.hash) location.hash = "";
  }
  if (action === "add") basket.push(id);
  if (action === "less" && basket.includes(id))
    basket.splice(basket.indexOf(id), 1);
  if (action === "remove") basket = basket.filter((n) => n !== id);
  save(key, basket);
  render();
  if (action === "category")
    document
      .querySelector("#collection")
      ?.scrollIntoView({ behavior: "smooth" });
});
window.addEventListener("storage", (event) => {
  if (event.key === key) {
    basket = read(key, gifts.length);
    render();
  }
});
