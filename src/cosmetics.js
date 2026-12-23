// Outfits. Pure data, shared by the game and the server, so both agree on what
// exists. Everything is bought with worm money; there is no real money in this game.
export const KINDS = ['fur', 'hat', 'face', 'hands'];
export const TABS = { weapons: 'WEAPONS', body: 'BODY', fur: 'FUR', hat: 'HATS', face: 'FACES', hands: 'HANDS' };
const list = (...rows) => rows.map(([id, name, price, colours]) => ({ id, name, price, ...colours }));
export const CATALOGUE = {
  fur: list(['natural', 'Natural', 0, { c: '#b8622e' }], ['amber', 'Sandy', 0, { c: '#d9a04d' }], ['river', 'Ash', 0, { c: '#8b8f96' }], ['foxglove', 'Dusk', 0, { c: '#7d4a58' }],
    ['moss', 'Moss', 60, { c: '#7fae4b' }], ['lagoon', 'Lagoon', 60, { c: '#4fb39a' }], ['ember', 'Ember', 80, { c: '#d0402f' }], ['lemon', 'Lemon', 80, { c: '#f0d33a' }],
    ['midnight', 'Midnight', 150, { c: '#2c3566' }], ['snow', 'Snow', 150, { c: '#eef3f5' }], ['neon', 'Neon', 220, { c: '#4dff5e' }], ['gold', 'Gold', 400, { c: '#ffb81f' }]),
  hat: list(['none', 'No hat', 0], ['acorncap', 'Acorn cap', 60], ['toadstool', 'Toadstool', 100], ['flowers', 'Flower crown', 120], ['antlers', 'Twig antlers', 160], ['explorer', 'Explorer', 180], ['wizard', 'Wizard', 260], ['crown', 'Gold crown', 500]),
  face: list(['none', 'Bare face', 0], ['moustache', 'Moustache', 50], ['specs', 'Round specs', 80], ['shades', 'Shades', 120], ['leafmask', 'Leaf mask', 140], ['warpaint', 'War paint', 90]),
  hands: list(['leather', 'Bare hands', 0, { skin: '#6a615a', pad: '#b99a86', tip: '#4b433e' }], ['berry', 'Berry paint', 80, { skin: '#5b4435', pad: '#d94f7d', tip: '#e2457c' }], ['frost', 'Frost', 120, { skin: '#5d8fb3', pad: '#d8f2ff', tip: '#f2fbff' }],
    ['stone', 'Stone fists', 160, { skin: '#83868a', pad: '#b9bcbd', tip: '#5e6266', studs: '#a7abad' }], ['magma', 'Magma', 240, { skin: '#33201f', pad: '#ff8a1c', tip: '#ff5a1c', studs: '#ffb52b' }], ['gold', 'Gold fists', 450, { skin: '#e8a41c', pad: '#ffe08a', tip: '#fff0b4', studs: '#fff0b4' }]),
};
export const STARTER = { fur: 'natural', hat: 'none', face: 'none', hands: 'leather' };
export const find = (kind, id) => CATALOGUE[kind]?.find((i) => i.id === id);
/** Unknown or missing pieces fall back to the starter look, whoever sent them. */
export const cleanLook = (look) => Object.fromEntries(KINDS.map((k) => [k, typeof look?.[k] === 'string' && find(k, look[k]) ? look[k] : STARTER[k]]));
export const DEFAULT_FURS = ['natural', 'amber', 'river', 'foxglove'];
