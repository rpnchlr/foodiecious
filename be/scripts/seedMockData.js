import dotenv from 'dotenv';
import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Food from '../models/Food.js';
import Order from '../models/Order.js';
import User from '../models/User.js';

dotenv.config();

const mockData = JSON.parse(
  await readFile(new URL('../mock-data.json', import.meta.url), 'utf8')
);

const passwordByEmail = new Map(
  Object.values(mockData.testCredentials).map((user) => [user.email, user.password])
);

try {
  await connectDB();

  for (const mockUser of mockData.users) {
    let user = await User.findById(mockUser._id).select('+password');

    if (!user) {
      user = new User({
        _id: mockUser._id,
        name: mockUser.name,
        email: mockUser.email,
        role: mockUser.role,
        password: passwordByEmail.get(mockUser.email) || 'password123'
      });
    } else {
      user.name = mockUser.name;
      user.email = mockUser.email;
      user.role = mockUser.role;

      if (passwordByEmail.has(mockUser.email)) {
        user.password = passwordByEmail.get(mockUser.email);
      }
    }

    await user.save();
  }

  for (const mockFood of mockData.foods) {
    await Food.findByIdAndUpdate(mockFood._id, mockFood, {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true
    });
  }

  for (const mockOrder of mockData.orders) {
    await Order.findByIdAndUpdate(mockOrder._id, mockOrder, {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true
    });
  }

  const [userCount, foodCount, orderCount] = await Promise.all([
    User.countDocuments(),
    Food.countDocuments(),
    Order.countDocuments()
  ]);

  console.log(`Mock data applied: ${userCount} users, ${foodCount} foods, ${orderCount} orders`);
} catch (error) {
  console.error(`Unable to apply mock data: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.connection.close();
}
