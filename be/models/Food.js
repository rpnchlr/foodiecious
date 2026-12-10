import mongoose from 'mongoose';
import { getDB, isSQLite } from '../config/db.js';

const foodSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  price: { type: Number, required: true, min: 0 },
  category: { type: String, required: true, trim: true, maxlength: 50 },
  image: { type: String, trim: true, default: '' },
  isAvailable: { type: Boolean, default: true }
}, { timestamps: true });

const Food = mongoose.models.Food || mongoose.model('Food', foodSchema);
const mapFood = (row) => row && ({
  _id: String(row.id || row._id), id: String(row.id || row._id), name: row.name, description: row.description,
  price: row.price, category: row.category, image: row.image || '',
  isAvailable: row.is_available === undefined ? row.isAvailable : Boolean(row.is_available),
  createdAt: row.created_at || row.createdAt, updatedAt: row.updated_at || row.updatedAt
});
const mapMongoFood = (food) => food && mapFood({ ...food.toObject(), id: food._id });

export const findFoods = async () => {
  if (isSQLite()) return getDB().prepare('SELECT * FROM foods ORDER BY created_at DESC, id DESC').all().map(mapFood);
  return (await Food.find().sort({ createdAt: -1 })).map(mapMongoFood);
};

export const findFoodById = async (id) => {
  if (isSQLite()) return mapFood(getDB().prepare('SELECT * FROM foods WHERE id = ?').get(Number(id)));
  return mapMongoFood(await Food.findById(id));
};

export const createFood = async ({ name, description = '', price, category, image = '', isAvailable = true }) => {
  if (isSQLite()) {
    const result = getDB().prepare('INSERT INTO foods (name, description, price, category, image, is_available) VALUES (?, ?, ?, ?, ?, ?)')
      .run(name.trim(), description.trim(), price, category.trim(), image.trim(), isAvailable ? 1 : 0);
    return findFoodById(result.lastInsertRowid);
  }
  return mapMongoFood(await Food.create({ name, description, price, category, image, isAvailable }));
};

export const updateFood = async (id, updates) => {
  if (!isSQLite()) return mapMongoFood(await Food.findByIdAndUpdate(id, updates, { new: true, runValidators: true }));
  const allowedFields = { name: 'name', description: 'description', price: 'price', category: 'category', image: 'image', isAvailable: 'is_available' };
  const entries = Object.entries(updates).filter(([field, value]) => allowedFields[field] && value !== undefined)
    .map(([field, value]) => [allowedFields[field], field === 'isAvailable' ? (value ? 1 : 0) : value]);
  if (!entries.length) return findFoodById(id);
  const assignments = entries.map(([field]) => `${field} = ?`).join(', ');
  const values = entries.map(([, value]) => value);
  values.push(Number(id));
  const result = getDB().prepare(`UPDATE foods SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...values);
  return result.changes > 0 ? findFoodById(id) : null;
};

export const deleteFood = async (id) => {
  if (!isSQLite()) return Boolean(await Food.findByIdAndDelete(id));
  return getDB().prepare('DELETE FROM foods WHERE id = ?').run(Number(id)).changes > 0;
};

export const upsertFood = async (food) => {
  if (!isSQLite()) {
    let record = await Food.findById(food._id);
    if (!record) record = new Food({ _id: food._id });
    Object.assign(record, food);
    await record.save();
    return mapMongoFood(record);
  }
  getDB().prepare(`INSERT INTO foods (id, name, description, price, category, image, is_available)
    VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name,
    description = excluded.description, price = excluded.price, category = excluded.category,
    image = excluded.image, is_available = excluded.is_available, updated_at = CURRENT_TIMESTAMP`)
    .run(Number(food._id), food.name, food.description || '', food.price, food.category, food.image || '', food.isAvailable ? 1 : 0);
  return findFoodById(food._id);
};

export default Food;
