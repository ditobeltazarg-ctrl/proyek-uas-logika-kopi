// ===== OOP: Inheritance + Polymorphism =====
class Coffee {
  constructor(b) { Object.assign(this, { name: b.name, type: b.type, cost: b.cost, price: b.price, aroma: b.aroma, body: b.body }); }
  get margin() { return this.price - this.cost; }
  quality() { return (this.aroma + this.body) * 5; }            // skor 0-100
  defectRate() { return (100 - this.quality()) / 100 * 0.35; }   // rata-rata cacat per kg
}
class Arabica extends Coffee { quality() { return Math.min(100, super.quality() + this.aroma * 1.5); } }  // bonus aroma
class Robusta extends Coffee {
  quality() { return Math.min(100, super.quality() + this.body * 1.5); }   // bonus body
  defectRate() { return super.defectRate() * 1.25; }                        // Robusta lebih rawan cacat
}
const make = (b) => (b.type === 'Robusta' ? new Robusta(b) : new Arabica(b));

// ===== QC otomatis: cacat ditentukan sistem, bukan pemain =====
// Jumlah cacat ~ Poisson(lambda), lambda = defectRate biji x berat batch.
// Biji berkualitas tinggi punya lambda kecil, jadi lebih jarang cacat. Semua pemain diperlakukan sama.
class Inspector {
  static poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
  static inspect(bean, kg) { return Inspector.poisson(make(bean).defectRate() * kg); }
}

// ===== Algoritma matematis (CPMK-1) =====
class Planner {
  // Greedy fractional knapsack: urutkan biji berdasar skor = margin x kualitas / modal,
  // lalu isi kapasitas (kg) & anggaran (Rp) mulai dari skor tertinggi. Skor dinormalisasi min-max.
  // Tiap biji dibatasi maxShare x kapasitas supaya muatan campuran (tidak bergantung pada satu pemasok).
  static optimize(beans, budget, capacity, maxShare = 1) {
    const rows = beans.map(b => { const o = make(b); return { o, score: (o.margin * o.quality() / 100) / o.cost }; })
      .sort((a, z) => z.score - a.score);
    const max = Math.max(...rows.map(r => r.score)), min = Math.min(...rows.map(r => r.score));
    let money = budget, room = capacity;
    const plan = rows.map(r => {
      const kg = Math.floor(Math.max(0, Math.min(room, money / r.o.cost, capacity * maxShare)) * 10) / 10;   // maxShare = batas porsi per biji (diversifikasi)
      room -= kg; money -= kg * r.o.cost;
      return { name: r.o.name, type: r.o.type, quality: Math.round(r.o.quality()), norm: max === min ? 1 : (r.score - min) / (max - min),
        kg, cost: kg * r.o.cost, profit: kg * r.o.margin };
    });
    return { plan, cost: plan.reduce((s, p) => s + p.cost, 0), profit: plan.reduce((s, p) => s + p.profit, 0), kg: capacity - room };
  }
  static movingAverage(a, w = 3) { return a.map((_, i) => i < w - 1 ? null : a.slice(i - w + 1, i + 1).reduce((s, x) => s + x, 0) / w); }
  static forecast(a, w = 3) { const s = a.slice(-w); return s.reduce((x, y) => x + y, 0) / s.length; }
  // Regresi linear (kuadrat terkecil) y = a + b*x, x = indeks hari. Dipakai sebagai model prediksi kedua.
  static regression(a) {
    const n = a.length; if (n < 2) return { slope: 0, intercept: a[0] || 0, r2: 0 };
    const mx = (n - 1) / 2, my = a.reduce((s, y) => s + y, 0) / n;
    let sxy = 0, sxx = 0, sst = 0;
    a.forEach((y, x) => { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; sst += (y - my) ** 2; });
    const slope = sxy / sxx, intercept = my - slope * mx;
    const sse = a.reduce((s, y, x) => s + (y - (intercept + slope * x)) ** 2, 0);
    return { slope, intercept, r2: sst === 0 ? 1 : 1 - sse / sst };
  }
  static forecastLR(a) { const m = Planner.regression(a); return Math.max(0, m.intercept + m.slope * a.length); }
  static growth(a) { const n = a.length; return n < 2 || !a[n - 2] ? 0 : (a[n - 1] - a[n - 2]) / a[n - 2] * 100; }
}

// ===== AI sederhana: rekomendasi biji (content-based filtering / k-NN) =====
// Tiap biji = vektor fitur [aroma, body, rasio margin] yang dinormalisasi min-max (0-1) pada koleksi.
// Selera pengguna (slider 0-10) diubah ke vektor yang sama. Kemiripan = 1 - jarak Euclidean ternormalisasi.
class Recommender {
  static recommend(beans, p) {
    if (!beans.length) return [];
    const mm = a => { const lo = Math.min(...a), hi = Math.max(...a); return a.map(v => (hi === lo ? 0.5 : (v - lo) / (hi - lo))); };
    const A = mm(beans.map(b => b.aroma)), B = mm(beans.map(b => b.body)), M = mm(beans.map(b => (b.price - b.cost) / b.price));
    const want = [p.aroma / 10, p.body / 10, p.margin / 10];
    const rows = beans.map((b, i) => {
      const f = [A[i], B[i], M[i]], d = Math.sqrt(f.reduce((s, x, k) => s + (x - want[k]) ** 2, 0)) / Math.sqrt(3);
      return { id: b.id, name: b.name, type: b.type, sim: 1 - d, over: b.cost > p.maxCost };
    }).sort((x, y) => (x.over - y.over) || (y.sim - x.sim));
    return rows.map((r, i) => ({ ...r, rank: i + 1 }));
  }
}

// ===== Gamifikasi: XP, level, koin, streak, quest, rival =====
const day = d => d.toISOString().slice(0, 10);
class Game {
  static RANKS = [['🌱', 'Magang Roaster'], ['☕', 'Barista Muda'], ['🔥', 'Roaster Handal'], ['🎩', 'Master Blender'], ['👑', 'Legenda Kopi']];
  constructor(batches, beans) { this.batches = batches; this.beans = beans; }
  static xpOf(b) { return Math.max(5, Math.round(b.kg * 5 + make(b.Bean).quality() * 0.5 - b.defects * 2)); }
  static levelOf(xp) { return Math.floor(Math.sqrt(xp / 50)) + 1; }
  static rarity(q) { return q >= 90 ? ['Legendary', 'leg'] : q >= 75 ? ['Epic', 'epic'] : q >= 60 ? ['Rare', 'rare'] : ['Common', 'common']; }
  get xp() { return this.batches.reduce((s, b) => s + Game.xpOf(b), 0); }
  get level() { return Game.levelOf(this.xp); }
  get coins() { return Math.floor(this.xp / 5); }
  get floorXp() { return 50 * (this.level - 1) ** 2; }
  get nextXp() { return 50 * this.level ** 2; }
  get pct() { return Math.round((this.xp - this.floorXp) / (this.nextXp - this.floorXp) * 100); }
  get rank() { return Math.min(4, (this.level - 1) >> 1); }
  get title() { return Game.RANKS[this.rank][1]; }
  get streak() {  // hari berturut-turut yang punya batch, dihitung mundur dari batch terakhir
    const d = [...new Set(this.batches.map(b => day(b.createdAt)))].sort().reverse();
    let s = d.length ? 1 : 0;
    for (let i = 1; i < d.length; i++) { if ((new Date(d[i - 1]) - new Date(d[i])) / 864e5 === 1) s++; else break; }
    return s;
  }
  get tip() {
    if (!this.batches.length) return 'Halo! Catat batch pertamamu yuk!';
    if (this.pct >= 80) return `Dikit lagi! ${this.nextXp - this.xp} XP ke level ${this.level + 1}!`;
    if (this.streak >= 5) return `Streak ${this.streak} hari! Jangan putus ya 🔥`;
    return 'Ayo seduh batch baru!';
  }
  get daily() {
    const T = this.batches.filter(b => day(b.createdAt) === day(new Date()));
    const pool = [['Catat 1 batch hari ini', T.length > 0], ['Produksi kopi Robusta hari ini', T.some(b => b.Bean.type === 'Robusta')], ['Buat batch tanpa cacat hari ini', T.some(b => !b.defects)]];
    const [text, done] = pool[Math.floor(Date.now() / 864e5) % 3];
    return { text, done };
  }
  get board() {  // papan peringkat melawan rival NPC
    const npc = [['🐿️', 'Tupai Barista', 350], ['🐱', 'Kak Latte', 900], ['🦉', 'Owl Espresso', 1700], ['🐲', 'Naga Robusta', 3000]].map(([icon, name, xp]) => ({ icon, name, xp }));
    return [{ icon: '🌰', name: 'Kamu', xp: this.xp, me: true }, ...npc].sort((a, b) => b.xp - a.xp);
  }
  get quests() {
    const B = this.batches, kg = B.reduce((s, b) => s + b.kg, 0), types = new Set(B.map(b => b.Bean.type));
    const zero = B.filter(b => !b.defects).length;
    return [
      ['☕', 'First Brew', 'Catat batch pertama', B.length, 1],
      ['💪', 'Rajin Banget', 'Catat 10 batch', B.length, 10],
      ['🌰', 'Bean Collector', 'Koleksi 5 jenis biji', this.beans.length, 5],
      ['⚖️', 'Bulk Roaster', 'Produksi 200 kg', Math.round(kg), 200],
      ['🏭', 'Pabrik Mini', 'Produksi 500 kg', Math.round(kg), 500],
      ['💎', 'Perfectionist', 'Batch 80+ tanpa cacat', B.filter(b => !b.defects && make(b.Bean).quality() >= 80).length, 1],
      ['✨', 'Hat-trick', '3 batch tanpa cacat', zero, 3],
      ['🔀', 'Master Blender', 'Arabica dan Robusta', types.size, 2],
      ['📅', 'Seminggu Nonstop', 'Streak 7 hari', this.streak, 7],
    ].map(([icon, name, desc, cur, goal]) => ({ icon, name, desc, cur: Math.min(cur, goal), goal, done: cur >= goal }));
  }
}
module.exports = { Coffee, Arabica, Robusta, make, Planner, Game, Inspector, Recommender };
