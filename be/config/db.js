import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

let sqliteDatabase;

export const isSQLite = () => process.env.DATABASE_TYPE === 'sqlite';

const getDatabasePath = () => path.resolve(process.env.SQLITE_DB_PATH || './data/foodiecious.db');

const initializeSQLite = () => {
  const databasePath = getDatabasePath();
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  sqliteDatabase = new Database(databasePath);
  sqliteDatabase.pragma('foreign_keys = ON');
  sqliteDatabase.pragma('journal_mode = WAL');
  sqliteDatabase.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK (length(trim(name)) >= 2),
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK (length(trim(name)) > 0),
      description TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL CHECK (price >= 0),
      category TEXT NOT NULL CHECK (length(trim(category)) > 0),
      image TEXT NOT NULL DEFAULT '',
      is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      total_amount REAL NOT NULL CHECK (total_amount >= 0),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled')),
      order_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      food_id INTEGER,
      name TEXT NOT NULL,
      price REAL NOT NULL CHECK (price >= 0),
      quantity INTEGER NOT NULL CHECK (quantity >= 1),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (food_id) REFERENCES foods(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_student_id ON orders(student_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
  `);
  console.log(`SQLite connected: ${databasePath}`);
};

const connectDB = async () => {
  if (isSQLite()) {
    if (!sqliteDatabase) initializeSQLite();
    return sqliteDatabase;
  }
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');
};

export const getDB = () => {
  if (!sqliteDatabase) throw new Error('SQLite database has not been initialized');
  return sqliteDatabase;
};

export const isValidId = (id) => isSQLite()
  ? /^[1-9]\d*$/.test(String(id))
  : mongoose.isValidObjectId(id);

export const closeDB = async () => {
  if (sqliteDatabase) {
    sqliteDatabase.close();
    sqliteDatabase = undefined;
  }
  if (mongoose.connection.readyState !== 0) await mongoose.connection.close();
};

export default connectDB;
