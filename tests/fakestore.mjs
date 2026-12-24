// A make-believe Meta Horizon Store, for the tests: the two things a browser gives to an app that came from it. It has
// to stand on its own, because it is also sent into a page. It remembers what was paid for in `memory`, as the real one does.
export function fakeStore({ win = globalThis, memory = {}, perItem = false, prices = {} } = {}) {
  const S = Object.assign(memory, { bought: memory.bought || [], used: memory.used || [], count: memory.count || 0, asked: 0 }), keep = () => S.keep?.(), later = (v) => new Promise((ok) => setTimeout(ok, S.slow || 0, v)), oops = (name) => Object.assign(new Error('The store says no'), { name });
  /** What happens at the next payment: 'pay', 'cancel', 'refuse', or 'die' (paid, but the game never hears of it). */
  S.next = 'pay'; S.pay = (id) => { const p = { itemId: id, purchaseToken: perItem ? 'token-' + id : `token-${++S.count}` }; if (S.bought.some((b) => b.itemId === id)) throw oops('InvalidStateError'); S.bought.push(p); keep(); return p.purchaseToken; };
  win.getDigitalGoodsService = async (where) => {
    if (where !== 'https://quest.meta.com/billing' || S.closed) throw oops('OperationError'); return {
      getDetails: async (ids) => { if (S.noDetails) throw oops('OperationError'); return later(ids.filter((id) => prices[id]).map((id) => ({ itemId: id, title: id, description: '', price: { currency: 'USD', value: String(prices[id]) } }))); },
      listPurchases: async () => { S.asked++; if (S.noList) throw oops('OperationError'); return later(S.bought.map((b) => ({ ...b }))); },
      consume: async (token) => { if (S.noConsume) throw oops('OperationError'); await later(); const i = S.bought.findIndex((b) => b.purchaseToken === token); if (i < 0) throw oops('OperationError'); S.used.push(S.bought.splice(i, 1)[0]); keep(); },
    };
  };
  win.PaymentRequest = class {
    constructor(methods, details) { if (!details.total) throw new TypeError('total is missing'); this.method = methods[0]; }
    async show() {
      S.shown = this.method.data.sku; if (S.press && !S.press()) throw oops('SecurityError'); if (S.hold) await S.hold; await later(); if (S.next === 'cancel') throw oops('AbortError'); if (S.next === 'refuse') return { details: { error: 'no' }, complete: async (r) => { S.completed = r; } };
      const token = S.pay(this.method.data.sku); if (S.next === 'die') throw oops('OperationError'); return { details: { purchaseToken: token }, complete: async (r) => { S.completed = r; } };
    }
  };
  return S;
}
