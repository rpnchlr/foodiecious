import { getUsers } from '../models/User.js';

export const getAllUsers = async (req, res) => {
  const users = await getUsers();
  res.json({ users });
};
