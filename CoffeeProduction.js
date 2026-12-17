// Parent Class
class CoffeeEntity {
  constructor(batches) {
    this.batches = batches;
  }

  // Method dasar untuk di-override (Polymorphism)
  analyze() {
    throw new Error("Method analyze() harus diimplementasikan pada subclass.");
  }
}

// Child Class (Inheritance menggunakan 'extends')
class RoasteryOptimizer extends CoffeeEntity {
  constructor(batches) {
    super(batches);
  }

  // Override method analyze() dengan algoritma optimasi produksi & profit
  analyze() {
    return this.batches.map(batch => {
      const variant = batch.CoffeeVariant;
      const shrinkage = variant ? variant.shrinkageRate : 0.18;
      const beanCostPerKg = variant ? variant.greenBeanCost : 50000;
      const pricePerKg = variant ? variant.sellingPrice : 150000;

      // 1. Hitung kebutuhan Green Bean mentah akibat penyusutan saat roasting
      const requiredGreenBeanKg = batch.targetSalesKg / (1 - shrinkage);

      // 2. Hitung Total Biaya Produksi (Bahan Baku + Operasional Roasting/Cafe)
      const totalMaterialCost = requiredGreenBeanKg * beanCostPerKg;
      const totalProductionCost = totalMaterialCost + batch.roastingCost;

      // 3. Hitung Pendapatan & Margin Keuntungan Bersih
      const totalRevenue = batch.targetSalesKg * pricePerKg;
      const netProfit = totalRevenue - totalProductionCost;
      const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

      return {
        batchCode: batch.batchCode,
        variantName: variant ? variant.name : '-',
        targetSalesKg: batch.targetSalesKg,
        requiredGreenBeanKg: Number(requiredGreenBeanKg.toFixed(2)),
        totalProductionCost: Math.round(totalProductionCost),
        totalRevenue: Math.round(totalRevenue),
        netProfit: Math.round(netProfit),
        profitMargin: Number(profitMargin.toFixed(1))
      };
    });
  }

  // Method tambahan: Simple Moving Average untuk meramal kebutuhan produksi periode berikutnya
  forecastNextDemand(period = 3) {
    if (!this.batches || this.batches.length === 0) return 0;
    const recentBatches = this.batches.slice(-period);
    const sumDemand = recentBatches.reduce((acc, b) => acc + b.targetSalesKg, 0);
    return Number((sumDemand / recentBatches.length).toFixed(2));
  }
}

module.exports = { CoffeeEntity, RoasteryOptimizer };