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
const gifts = [
  {
    name: "Sage watering can",
    category: "Garden",
    amount: 38,
    fast: true,
    description:
      "A one-litre enamel can with a long brass spout for windowsill pots and hard-to-reach leaves.",
  },
  {
    name: "Sunday stripe mug",
    category: "Kitchen",
    amount: 18,
    fast: true,
    description:
      "A chunky stoneware mug for slow mornings. Each cobalt stripe is painted by hand.",
  },
  {
    name: "Kitchen herb trio",
    category: "Garden",
    amount: 32,
    fast: false,
    description:
      "Basil, thyme and rosemary in three terracotta pots. A sunny windowsill is all they need.",
  },
  {
    name: "Gingham wool throw",
    category: "Home",
    amount: 68,
    fast: true,
    description:
      "A soft wool blanket in rust and cream with a fringed edge. Generously sized for the sofa.",
  },
  {
    name: "Slow coffee set",
    category: "Kitchen",
    amount: 46,
    fast: false,
    description:
      "A glass carafe with a ceramic pour-over cone. Makes two cups at a time.",
  },
  {
    name: "Gardener’s tool kit",
    category: "Garden",
    amount: 54,
    fast: true,
    description:
      "A hand fork and trowel with ash handles, plus a pair of hard-wearing gardening gloves.",
  },
];
const key = "gifts:basket";
let basket = read(key),
  category = "All gifts",
  fast = false,
  budget = false;
const categories = ["All gifts", "Garden", "Kitchen", "Home"];
const arrives = (id: number) =>
  gifts[id].fast ? "Arrives tomorrow" : "Arrives in 3–5 days";
const facts = (id: number) =>
  [
    gifts[id].name,
    price(gifts[id].amount),
    gifts[id].category,
    arrives(id),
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
  const items = gifts
    .map((_, id) => id)
    .filter(
      (id) =>
        (category === "All gifts" || gifts[id].category === category) &&
        (!fast || gifts[id].fast) &&
        (!budget || gifts[id].amount < 50),
    );
  return `<section class="hero">
    <div><p>${icon("Gift")} The gift edit</p>
    <h1>Gifts worth<br><em>giving.</em></h1>
    <span data-voice="Free UK delivery on orders over £60">Free UK delivery on orders over £60.</span></div>
  </section>
  <section id="collection"><div class="row section-title"><h2>${category} <small>${items.length}</small></h2>
    <div class="chips">${button("fast", icon("Van") + " Arrives tomorrow", undefined, fast)}
      ${button("budget", "Under £50", undefined, budget)}
    </div></div>
    ${items.length ? `<div class="grid">${items.map(product).join("")}</div>` : `<div class="empty"><h3>No gifts match both filters.</h3>${button("reset", "Clear all filters")}</div>`}
  </section>`;
}
function details(id: number) {
  const gift = gifts[id];
  return `${link("", icon("ChevronLeft") + " Back to gifts", "Back to gifts", "back")}
    <div class="details">${photo(id, gift.name)}
    <div><p class="tag">${gift.category}</p><h1>${gift.name}</h1><h2>${price(gift.amount)}</h2>
    <p data-voice="${escape(gift.description)}">${gift.description}</p>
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
  const id = Number(location.hash.match(/^#gift-(\d)$/)?.[1]);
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
  if (action === "category") {
    category = categories[id];
    if (!id) fast = budget = false;
    if (location.hash) location.hash = "";
  }
  if (action === "reset") {
    category = "All gifts";
    fast = budget = false;
  }
  if (action === "fast") fast = !fast;
  if (action === "budget") budget = !budget;
  if (action === "add") basket.push(id);
  if (action === "less" && basket.includes(id))
    basket.splice(basket.indexOf(id), 1);
  if (action === "remove") basket = basket.filter((n) => n !== id);
  save(key, basket);
  render();
  if (["category", "fast", "budget"].includes(action))
    document
      .querySelector("#collection")
      ?.scrollIntoView({ behavior: "smooth" });
});
window.addEventListener("storage", (event) => {
  if (event.key === key) {
    basket = read(key);
    render();
  }
});
