// "Where to buy" integration point (affiliate links). Disabled until the owner
// signs up for affiliate programs. To enable, fill SHOP below, e.g.:
//
//   dmc:   (code) => `https://www.example-shop.com/search?q=DMC+${code}&tag=YOURTAG`,
//   drill: (code) => `https://www.example-shop.com/search?q=diamond+drills+DMC+${code}&tag=YOURTAG`,
//   paint: (paintId) => `https://www.example-shop.com/search?q=acrylic+${paintId}&tag=YOURTAG`,
//   kit:   (type) => `https://...`  // fabric/Aida, canvas, brushes, needles...
//
// Every function returns a URL or null. The UI shows "Buy" buttons only when
// a function exists, so nothing breaks while this is empty.
export const SHOP = {
  dmc: null,
  drill: null,
  paint: null,
  kit: null,
};

export function shopLink(kind, id) {
  const fn = SHOP[kind];
  return typeof fn === 'function' ? fn(id) : null;
}

export const shopEnabled = () => Object.values(SHOP).some((f) => typeof f === 'function');
