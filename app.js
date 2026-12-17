const express = require('express'), layouts = require('express-ejs-layouts'), fs = require('fs/promises');
const { sequelize, Bean, Batch } = require('./models');
const { make, Planner, Game, Inspector, Recommender } = require('./classes');
const app = express(); app.locals.v = Date.now();
app.set('view engine', 'ejs'); app.use(layouts); app.set('layout', 'layout');
app.use(express.urlencoded({ extended: true })); app.use(express.static('public'));
const wrap = f => (q, s, n) => f(q, s, n).catch(n);

// Async #1: query database untuk setiap request
app.use(wrap(async (req, res, next) => {
  const batches = await Batch.findAll({ include: Bean, order: [['createdAt', 'DESC']] });
  const beans = await Bean.findAll({ order: [['id', 'ASC']] });
  Object.assign(res.locals, { batches, beans, game: new Game(batches, beans), make, Game, q: req.query, path: req.path,
    fmt: n => Math.round(n).toLocaleString('id-ID') });
  next();
}));

app.get('/', (q, s) => s.render('home'));

// ---- CRUD lengkap: Bean ----
app.get('/beans', (q, s) => s.render('beans'));
app.get('/beans/new', (q, s) => s.render('bean_form', { bean: null }));
app.post('/beans', wrap(async (q, s) => { await Bean.create(q.body); s.redirect('/beans'); }));
app.get('/beans/:id/edit', wrap(async (q, s) => s.render('bean_form', { bean: await Bean.findByPk(q.params.id) })));
app.post('/beans/:id', wrap(async (q, s) => { await Bean.update(q.body, { where: { id: q.params.id } }); s.redirect('/beans'); }));
app.post('/beans/:id/delete', wrap(async (q, s) => { await Bean.destroy({ where: { id: q.params.id } }); s.redirect('/beans'); }));

// ---- Batch + XP ----
app.get('/batches', (q, s) => s.render('batches'));
app.post('/batches', wrap(async (q, s) => {
  const bean = await Bean.findByPk(q.body.BeanId);
  const kg = +q.body.kg, defects = Inspector.inspect(bean, kg);   // cacat ditentukan sistem QC
  const xp = Game.xpOf({ kg, defects, Bean: bean });
  const before = s.locals.game.xp;
  await Batch.create({ BeanId: bean.id, kg, defects, note: q.body.note });
  const up = Game.levelOf(before + xp) > Game.levelOf(before) ? Game.levelOf(before + xp) : '';
  s.redirect(`/batches?gain=${xp}&lvl=${up}&def=${defects}`);
}));

// ---- Optimasi produksi ----
app.get('/optimizer', (q, s) => s.render('optimizer'));
// Pratinjau langsung untuk slider (memakai algoritma Planner yang sama, tanpa menyimpan laporan)
app.get('/optimizer/preview', (q, s) => {
  const budget = Math.max(0, +q.query.budget || 0), capacity = Math.max(1, +q.query.capacity || 1), share = Math.min(1, Math.max(0.1, (+q.query.share || 100) / 100));
  s.json(Planner.optimize(s.locals.beans, budget, capacity, share));
});
app.post('/optimizer', wrap(async (q, s) => {
  const r = Planner.optimize(s.locals.beans, +q.body.budget, +q.body.capacity, Math.min(1, Math.max(0.1, (+q.body.share || 100) / 100)));
  // Async #2: tulis laporan ke file
  await fs.mkdir('reports', { recursive: true });
  const file = `reports/plan-${Date.now()}.json`;
  await fs.writeFile(file, JSON.stringify({ input: q.body, ...r }, null, 2));
  s.render('results', { r, file, input: q.body });
}));

// ---- Asisten AI: rekomendasi biji sesuai selera ----
app.get('/recommend', (q, s) => s.render('recommend'));
app.get('/recommend/preview', (q, s) => {
  const n = k => Math.min(10, Math.max(0, +q.query[k] || 0));
  s.json(Recommender.recommend(s.locals.beans, { aroma: n('aroma'), body: n('body'), margin: n('margin'), maxCost: +q.query.maxCost || Infinity }));
});

// ---- Forecast: moving average + regresi linear ----
app.get('/forecast', (q, s) => {
  const days = {};
  [...s.locals.batches].reverse().forEach(b => { const d = b.createdAt.toISOString().slice(0, 10); days[d] = (days[d] || 0) + b.kg; });
  const labels = Object.keys(days), kgs = Object.values(days);
  s.render('forecast', { labels, kgs, ma: Planner.movingAverage(kgs, 3), next: Planner.forecast(kgs, 3), growth: Planner.growth(kgs), lr: Planner.regression(kgs), nextLR: Planner.forecastLR(kgs) });
});

app.use((e, q, s, n) => { console.error(e); s.status(500).send('Terjadi kesalahan: ' + e.message); });

(async () => {
  await sequelize.sync();
  if (!(await Bean.count())) {
    const beans = await Bean.bulkCreate([
      { name: 'Gayo Wine', type: 'Arabica', cost: 90000, price: 140000, aroma: 9, body: 7 },
      { name: 'Toraja Kalosi', type: 'Arabica', cost: 85000, price: 135000, aroma: 8, body: 8 },
      { name: 'Java Preanger', type: 'Arabica', cost: 70000, price: 105000, aroma: 7, body: 6 },
      { name: 'Lampung Robusta', type: 'Robusta', cost: 45000, price: 70000, aroma: 5, body: 8 },
      { name: 'Temanggung Robusta', type: 'Robusta', cost: 40000, price: 62000, aroma: 5, body: 7 }]);
    const kg = [12, 18, 15, 25, 22, 30, 28, 35];
    for (let i = 0; i < kg.length; i++)
      await Batch.create({ kg: kg[i], defects: i % 3, BeanId: beans[i % 5].id, note: 'Batch contoh', createdAt: new Date(Date.now() - (7 - i) * 864e5) });
  }
  app.listen(3000, () => console.log('Barista Quest jalan di http://localhost:3000'));
})();
