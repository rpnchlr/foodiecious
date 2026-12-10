import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';

dotenv.config();

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error('Usage: npm run make-admin -- user@example.com');
  process.exit(1);
}

try {
  await connectDB();
  const user = await User.findOneAndUpdate(
    { email },
    { role: 'admin' },
    { new: true }
  );

  if (!user) {
    console.error('No user was found with that email');
    process.exitCode = 1;
  } else {
    console.log(`${user.email} is now an admin`);
  }
} catch (error) {
  console.error(`Unable to update user role: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.connection.close();
}
