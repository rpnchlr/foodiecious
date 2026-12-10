import jwt from 'jsonwebtoken';
import { findUserById } from '../models/User.js';

export const protect = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication token is required' });
  }

  const token = authorization.split(' ')[1];
  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Authentication token has expired' });
    }

    return res.status(401).json({ message: 'Authentication token is invalid' });
  }

  try {
    const user = await findUserById(decoded.userId);

    if (!user) {
      return res.status(401).json({ message: 'The user for this token no longer exists' });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(401).json({ message: 'Authentication token is invalid' });
    }

    next(error);
  }
};

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'You do not have permission to perform this action' });
  }

  next();
};
