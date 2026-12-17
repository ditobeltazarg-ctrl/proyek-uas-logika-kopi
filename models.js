const { Sequelize, DataTypes } = require('sequelize');
const sequelize = new Sequelize({ dialect: 'sqlite', storage: 'barista.sqlite', logging: false });
const Bean = sequelize.define('Bean', {
  name: { type: DataTypes.STRING, allowNull: false },
  type: { type: DataTypes.STRING, defaultValue: 'Arabica' },
  cost: { type: DataTypes.FLOAT, allowNull: false, validate: { min: 1 } },
  price: { type: DataTypes.FLOAT, allowNull: false, validate: { min: 1 } },
  aroma: { type: DataTypes.INTEGER, validate: { min: 1, max: 10 } },
  body: { type: DataTypes.INTEGER, validate: { min: 1, max: 10 } },
});
const Batch = sequelize.define('Batch', {
  kg: DataTypes.FLOAT, defects: { type: DataTypes.INTEGER, defaultValue: 0 }, note: DataTypes.STRING,
});
Bean.hasMany(Batch, { onDelete: 'CASCADE' });   // one-to-many
Batch.belongsTo(Bean);
module.exports = { sequelize, Bean, Batch };
