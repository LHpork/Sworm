// The till: everything that has to do with real money. It works in the app that came from the Meta Horizon Store and
// nowhere else; on the website there is nothing to pay with, and the shop says so. The store asks for the money, in a
// window of its own. This file never sees a card, a name or an address: only what was bought, and a receipt number.
//
// The rule is that nothing paid for is ever lost, and nothing is ever handed over twice. Whatever happens in between (the
// headset is switched off, the game is closed, the network goes, a parent says yes an hour later), the next time the
// game asks the store what was paid for, and hands over what is missing.
import { PACKS, pack, lasts } from './packs.js';
import { deliver, holds, keepReceipts, forget, hasPack, writeSave } from './shop.js';

export const BILLING = 'https://quest.meta.com/billing';
const soon = (promise, ms) => { let clock; return Promise.race([promise, new Promise((_, no) => { clock = setTimeout(() => no(new Error('No answer')), ms); })]).finally(() => clearTimeout(clock)); };
const amount = ({ currency, value }) => { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(+value); } catch { return `${value} ${currency}`; } };

export class Till {
  /** app: is this the store's app? told(id, late): something was handed over, late if it had been paid for earlier. changed(): there is something new to show. */
  constructor({ win = globalThis, app = true, wait = 10000, told = () => {}, changed = () => {} } = {}) {
    Object.assign(this, { win, app, wait, told, changed }); this.state = 'getDigitalGoodsService' in win ? 'asking' : 'away';      // away: no till here. asking, ready, failed: how it went with the store
    this.service = null; this.prices = {}; this.known = false; this.paying = null; this.turn = 0;
  }
  /** The price as the store wants it shown, or '' if it has not said. */
  price(id) { return this.prices[id] || ''; }
  /** Is it on sale? If the store has not answered, we find out when buying. */
  sells(id) { return !this.known || Object.hasOwn(this.prices, id); }
  /** Is there a PACKS page? On the website always: it says where they are sold. In the app only once the store has named a price for at least one: packs that nobody can buy stay out of sight. */
  get stocked() { return !this.app || this.known; }
  /** Asks the store for its prices, and for anything that was paid for and never arrived. */
  open() {
    if (this.state === 'away') return Promise.resolve(); if (this.opening) return this.opening; const say = (s) => { this.state = s; this.changed(); };
    return this.opening = (async () => {
      if (this.state === 'failed') say('asking');
      try { this.service ??= await soon(this.win.getDigitalGoodsService(BILLING), this.wait); } catch { return say(this.app ? 'failed' : 'away'); }      // some browsers know how to talk to stores in general, but not to this one
      try { const list = await soon(this.service.getDetails(Object.keys(PACKS)), this.wait); for (const d of list) if (pack(d.itemId)) { this.prices[d.itemId] = amount(d.price); this.known = true; } } catch { /* the store's own window shows the price as well */ }
      say('ready'); await this.collect(); this.changed();
    })().finally(() => { this.opening = null; });
  }
  /** Has to be called straight from a press, or the browser refuses. Answers with 'bought', 'cancelled', 'failed' or 'busy'. */
  async buy(id) {
    if (this.state !== 'ready' || !pack(id) || this.paying) return this.paying ? 'busy' : 'failed'; this.paying = id; this.turn++; this.changed();
    try {
      const answer = await new this.win.PaymentRequest([{ supportedMethods: BILLING, data: { sku: id } }], { total: { label: 'Total', amount: { currency: 'USD', value: '0' } } }).show();   // the store puts in the real price itself
      const receipt = answer.details?.purchaseToken || answer.details?.token; if (typeof receipt !== 'string' || !receipt) { await answer.complete('fail').catch(() => {}); return 'failed'; }
      const kept = deliver(id, receipt); this.told(id, false); await answer.complete('success').catch(() => {}); if (kept) await this.#used(id, receipt); return 'bought';
    } catch (e) { return e?.name === 'AbortError' ? 'cancelled' : 'failed'; } finally { this.paying = null; this.changed(); this.collect(); }
  }
  /** Coins and hearts are reported as used, so that they can be bought again. If that does not work it is done next time: the receipt stays with us until then. */
  async #used(id, receipt) { if (lasts(id)) return; try { await soon(this.service.consume(receipt), this.wait); forget(receipt); } catch { /* next time */ } }
  async collect() {
    if (!this.service || this.paying || this.collecting) return; this.collecting = true;
    try {
      let list, turn; do { turn = this.turn; list = await soon(this.service.listPurchases(), this.wait); if (this.paying) return; } while (turn !== this.turn);     // a list from before the last payment is out of date
      keepReceipts(list.map((p) => p.purchaseToken));
      for (const { itemId: id, purchaseToken: receipt } of list) {
        if (this.paying) return; if (!pack(id)) continue;
        if (lasts(id) ? !hasPack(id) : !holds(receipt)) { deliver(id, receipt); this.told(id, true); }
        if (writeSave()) await this.#used(id, receipt);        // never reported as used before it is written down
      }
    } catch { /* no network: next time */ } finally { this.collecting = false; }
  }
}
