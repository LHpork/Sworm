// What real money can buy, in the version of Sworm that comes from the Meta Horizon Store. Pure data.
//
// The word on the left of each line is the item's name (its "SKU") in Meta's dashboard: it has to be exactly the same
// there. The real price is set in the dashboard too; the price here is only the one to type in there first.
// To change what a pack gives, change it here. To sell something new, add a line here and an item there.
//
// Coins and hearts can be bought again and again. An outfit is bought once and looks different, nothing more.
export const PACKS = {
  coins_small: { name: 'Handful of coins', money: 2500, price: 0.99, blurb: 'Enough for your first new weapon.' },
  coins_medium: { name: 'Bag of coins', money: 15000, price: 4.99, blurb: 'A good evening’s hunting, in one bag.' },
  coins_large: { name: 'Bucket of coins', money: 35000, price: 9.99, blurb: 'It took three worms to carry it.' },
  coins_huge: { name: 'Chest of coins', money: 80000, price: 19.99, blurb: 'Somebody robbed the whole nest.' },
  hearts_small: { name: 'Worm hearts', hearts: 5, price: 1.99, blurb: 'Still beating. The best weapons cost a few of these.' },
  hearts_large: { name: 'Jar of hearts', hearts: 20, price: 5.99, blurb: 'Keep the lid on.' },
  outfit_wormking: { name: 'Worm King', price: 3.99, wear: { fur: 'royal', hat: 'wormcrown', hands: 'wormskin' }, blurb: 'They wear you as much as you wear them.' },
  outfit_nighthunter: { name: 'Night Hunter', price: 3.99, wear: { fur: 'shadow', face: 'goggles', hands: 'glow' }, blurb: 'You see them first.' },
  outfit_gravemonkey: { name: 'Grave Monkey', price: 4.99, wear: { fur: 'bone', hat: 'horns', face: 'skull', hands: 'bones' }, blurb: 'Dug up in the glade. Fits perfectly.' },
};
export const pack = (id) => Object.hasOwn(PACKS, id) ? PACKS[id] : null;
/** Coins and hearts are used up, so they can be bought again; outfits stay. */
export const lasts = (id) => !!pack(id)?.wear;
/** Set open to true, and link to its page, on the day Sworm is in the store. Until then the website says it is coming. */
export const STORE = { open: false, link: '' };
