const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const fs = require('fs').promises;
const path = require('path');

// Sesuai dengan struktur folder kamu:
const { sequelize, CoffeeVariant, ProductionBatch } = require('./Matematis/database');
const { RoasteryOptimizer } = require('./CoffeeProduction');

const app = express();

// Middleware & Konfigurasi EJS (otomatis membaca folder ./views)
app.use(express.urlencoded({ extended: true }));
app.use(expressLayouts);
app.set('view engine', 'ejs');
app.set('layout', 'layout');

// ==========================================
// HALAMAN 1: HOME (READ - Menampilkan Data)
// ==========================================
app.get('/', async (req, res) => {
  try {
    const batches = await ProductionBatch.findAll({ include: CoffeeVariant });
    res.render('home', { title: 'Manajemen Produksi Kopi', batches });
  } catch (error) {
    res.status(500).send('Terjadi kesalahan saat memuat data: ' + error.message);
  }
});

// ==========================================
// HALAMAN 2: FORM TAMBAH (CREATE - Form)
// ==========================================
app.get('/form', async (req, res) => {
  try {
    const variants = await CoffeeVariant.findAll();
    res.render('form', { title: 'Tambah Rencana Produksi', batch: null, variants });
  } catch (error) {
    res.status(500).send('Terjadi kesalahan saat membuka form: ' + error.message);
  }
});

// PROSES SIMPAN DATA BARU (CREATE - Action)
app.post('/batches', async (req, res) => {
  try {
    await ProductionBatch.create({
      batchCode: req.body.batchCode,
      CoffeeVariantId: req.body.CoffeeVariantId,
      targetSalesKg: parseFloat(req.body.targetSalesKg),
      roastingCost: parseFloat(req.body.roastingCost)
    });
    res.redirect('/');
  } catch (error) {
    res.status(500).send('Gagal menyimpan data produksi: ' + error.message);
  }
});

// ==========================================
// HALAMAN 2: FORM EDIT (UPDATE - Form)
// ==========================================
app.get('/form/:id', async (req, res) => {
  try {
    const batch = await ProductionBatch.findByPk(req.params.id);
    const variants = await CoffeeVariant.findAll();
    res.render('form', { title: 'Edit Rencana Produksi', batch, variants });
  } catch (error) {
    res.status(500).send('Terjadi kesalahan saat memuat data edit: ' + error.message);
  }
});

// PROSES UPDATE DATA (UPDATE - Action)
app.post('/batches/:id', async (req, res) => {
  try {
    await ProductionBatch.update(
      {
        batchCode: req.body.batchCode,
        CoffeeVariantId: req.body.CoffeeVariantId,
        targetSalesKg: parseFloat(req.body.targetSalesKg),
        roastingCost: parseFloat(req.body.roastingCost)
      },
      { where: { id: req.params.id } }
    );
    res.redirect('/');
  } catch (error) {
    res.status(500).send('Gagal memperbarui data produksi: ' + error.message);
  }
});

// ==========================================
// PROSES HAPUS DATA (DELETE)
// ==========================================
app.post('/batches/:id/delete', async (req, res) => {
  try {
    await ProductionBatch.destroy({ where: { id: req.params.id } });
    res.redirect('/');
  } catch (error) {
    res.status(500).send('Gagal menghapus data: ' + error.message);
  }
});

// ==========================================
// HALAMAN 3: RESULTS (Optimasi & Forecasting)
// ==========================================
app.get('/results', async (req, res) => {
  try {
    // Proses Async 1: Query Database via Sequelize
    const batches = await ProductionBatch.findAll({ include: CoffeeVariant });

    // Eksekusi Class OOP & Algoritma Matematis
    const optimizer = new RoasteryOptimizer(batches);
    const analysisResults = optimizer.analyze();
    const nextDemandForecast = optimizer.forecastNextDemand(3);

    // Proses Async 2: Simpan laporan produksi ke file JSON (fs.promises)
    const reportPayload = {
      generatedAt: new Date().toISOString(),
      nextPeriodForecastKg: nextDemandForecast,
      batches: analysisResults
    };

    const exportDir = path.join(__dirname, 'exports');
    await fs.mkdir(exportDir, { recursive: true });
    await fs.writeFile(
      path.join(exportDir, 'laporan_produksi_kopi.json'),
      JSON.stringify(reportPayload, null, 2)
    );

    res.render('results', {
      title: 'Hasil Optimasi & Proyeksi Produksi',
      analysisResults,
      nextDemandForecast
    });
  } catch (error) {
    res.status(500).send('Terjadi kesalahan saat menghitung optimasi: ' + error.message);
  }
});

// ==========================================
// INISIALISASI DATABASE & JALANKAN SERVER
// ==========================================
async function startServer() {
  try {
    await sequelize.sync();
    const count = await CoffeeVariant.count();
    if (count === 0) {
      await CoffeeVariant.bulkCreate([
        {
          name: 'Arabika Gayo (Susut 18%)',
          shrinkageRate: 0.18,
          greenBeanCost: 65000,
          sellingPrice: 180000
        },
        {
          name: 'Robusta Lampung (Susut 15%)',
          shrinkageRate: 0.15,
          greenBeanCost: 45000,
          sellingPrice: 120000
        },
        {
          name: 'House Blend Espresso (Susut 20%)',
          shrinkageRate: 0.20,
          greenBeanCost: 55000,
          sellingPrice: 150000
        }
      ]);
    }

    app.listen(3000, () => {
      console.log('Server berjalan di http://localhost:3000');
    });
  } catch (error) {
    console.error('Gagal menjalankan server:', error);
  }
}

startServer();