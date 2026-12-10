import dotenv from 'dotenv';
import { readFile } from 'node:fs/promises';
import connectDB, { closeDB, isSQLite } from '../config/db.js';
import { upsertFood } from '../models/Food.js';
import { findAllOrders, upsertOrder } from '../models/Order.js';
import { getUsers, upsertUser } from '../models/User.js';

dotenv.config();

const mockData = JSON.parse(await readFile(new URL('../mock-data.json', import.meta.url), 'utf8'));
const passwordByEmail = new Map(Object.values(mockData.testCredentials).map((user) => [user.email, user.password]));
const sqliteMode = isSQLite();
const idFor = (value, map) => (sqliteMode ? map.get(String(value)) : value);
const userIds = new Map(mockData.users.map((user, index) => [String(user._id), index + 1]));
const foodIds = new Map(mockData.foods.map((food, index) => [String(food._id), index + 1]));
const orderIds = new Map(mockData.orders.map((order, index) => [String(order._id), index + 1]));

try {
  await connectDB();

  for (const mockUser of mockData.users) {
    await upsertUser({
      id: idFor(mockUser._id, userIds),
      name: mockUser.name,
      email: mockUser.email,
      password: passwordByEmail.get(mockUser.email) || 'password123',
      role: mockUser.role
    });
  }

  for (const mockFood of mockData.foods) {
    await upsertFood({ ...mockFood, _id: idFor(mockFood._id, foodIds) });
  }

  for (const mockOrder of mockData.orders) {
    await upsertOrder({
      ...mockOrder,
      _id: idFor(mockOrder._id, orderIds),
      student: idFor(mockOrder.student, userIds),
      items: mockOrder.items.map((item) => ({ ...item, food: idFor(item.food, foodIds) }))
    });
  }

  const [users, orders] = await Promise.all([getUsers(), findAllOrders()]);
  const foodCount = mockData.foods.length;
  console.log(`Mock data applied using ${sqliteMode ? 'SQLite' : 'MongoDB'}: ${users.length} users, ${foodCount} foods, ${orders.length} orders`);
} catch (error) {
  console.error(`Unable to apply mock data: ${error.message}`);
  process.exitCode = 1;
} finally {
  await closeDB();
}
