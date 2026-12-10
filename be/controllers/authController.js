import jwt from 'jsonwebtoken';
import {
  comparePassword,
  createUser,
  findUserByEmail
} from '../models/User.js';

const createToken = (user) => jwt.sign(
  { userId: user._id.toString(), role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

const publicUser = (user) => ({
  id: user.id || user._id,
  name: user.name,
  email: user.email,
  role: user.role
});

export const register = async (req, res) => {
  const { name, email, password } = req.body;

  if (![name, email, password].every((value) => typeof value === 'string')) {
    return res.status(400).json({ message: 'Name, email and password must be strings' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters long' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await findUserByEmail(normalizedEmail);
  if (existingUser) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  const user = await createUser({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: 'student'
  });

  res.status(201).json({
    message: 'Registration successful',
    user: publicUser(user),
    token: createToken(user)
  });
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Email and password must be strings' });
  }

  const user = await findUserByEmail(email.trim().toLowerCase(), true);

  if (!user || !(await comparePassword(password, user.password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  res.json({
    message: 'Login successful',
    user: publicUser(user),
    token: createToken(user)
  });
};

export const getMe = async (req, res) => {
  res.json({ user: publicUser(req.user) });
};
