import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { getDB, isSQLite } from '../config/db.js';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ['student', 'admin'], default: 'student' }
}, { timestamps: true });

userSchema.pre('save', async function savePassword() {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 10);
});

const User = mongoose.models.User || mongoose.model('User', userSchema);

const mapUser = (row, includePassword = false) => {
  if (!row) return null;
  const user = {
    _id: String(row.id || row._id), id: String(row.id || row._id), name: row.name,
    email: row.email, role: row.role, createdAt: row.created_at || row.createdAt, updatedAt: row.updated_at || row.updatedAt
  };
  if (includePassword) user.password = row.password;
  return user;
};

const mapMongoUser = (user, includePassword = false) => user && mapUser({ ...user.toObject(), id: user._id }, includePassword);

export const findUserByEmail = async (email, includePassword = false) => {
  if (isSQLite()) return mapUser(getDB().prepare('SELECT * FROM users WHERE email = ?').get(email), includePassword);
  const query = User.findOne({ email });
  if (includePassword) query.select('+password');
  return mapMongoUser(await query.exec(), includePassword);
};

export const findUserById = async (id, includePassword = false) => {
  if (isSQLite()) return mapUser(getDB().prepare('SELECT * FROM users WHERE id = ?').get(Number(id)), includePassword);
  const query = User.findById(id);
  if (includePassword) query.select('+password');
  return mapMongoUser(await query.exec(), includePassword);
};

export const getUsers = async () => {
  if (isSQLite()) return getDB().prepare('SELECT * FROM users ORDER BY created_at DESC, id DESC').all().map(mapUser);
  return (await User.find().sort({ createdAt: -1 })).map((user) => mapMongoUser(user));
};

export const createUser = async ({ id, name, email, password, role = 'student' }) => {
  if (isSQLite()) {
    const hash = await bcrypt.hash(password, 10);
    const result = id === undefined
      ? getDB().prepare('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)').run(name, email, hash, role)
      : getDB().prepare('INSERT INTO users (id, name, email, password, role) VALUES (?, ?, ?, ?, ?)').run(Number(id), name, email, hash, role);
    return findUserById(result.lastInsertRowid);
  }
  const user = await User.create({ ...(id === undefined ? {} : { _id: id }), name, email, password, role });
  return mapMongoUser(user);
};

export const upsertUser = async ({ id, name, email, password, role }) => {
  if (isSQLite()) {
    const hash = await bcrypt.hash(password, 10);
    getDB().prepare(`INSERT INTO users (id, name, email, password, role) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, email = excluded.email, password = excluded.password,
      role = excluded.role, updated_at = CURRENT_TIMESTAMP`).run(Number(id), name, email, hash, role);
    return findUserById(id);
  }
  let user = await User.findById(id).select('+password');
  if (!user) user = new User({ _id: id });
  Object.assign(user, { name, email, password, role });
  await user.save();
  return mapMongoUser(user);
};

export const updateUserRole = async (email, role) => {
  if (isSQLite()) {
    const result = getDB().prepare('UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE email = ?').run(role, email);
    return result.changes > 0 ? findUserByEmail(email) : null;
  }
  const user = await User.findOne({ email }).select('+password');
  if (!user) return null;
  user.role = role;
  await user.save();
  return mapMongoUser(user);
};

export const comparePassword = (password, hashedPassword) => bcrypt.compare(password, hashedPassword);
export default User;
