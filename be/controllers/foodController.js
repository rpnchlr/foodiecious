import {
  createFood as insertFood,
  deleteFood as removeFood,
  findFoodById,
  findFoods,
  updateFood as editFood
} from '../models/Food.js';
import { isValidId } from '../config/db.js';

const validateFood = (body, isUpdate = false) => {
  const requiredFields = ['name', 'price', 'category'];
  if (!isUpdate && requiredFields.some((field) => body[field] === undefined || body[field] === null || body[field] === '')) {
    return 'Name, price and category are required';
  }

  if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim())) return 'Name must be a non-empty string';
  if (body.description !== undefined && typeof body.description !== 'string') return 'Description must be a string';
  if (body.category !== undefined && (typeof body.category !== 'string' || !body.category.trim())) return 'Category must be a non-empty string';
  if (body.image !== undefined && typeof body.image !== 'string') return 'Image must be a string';
  if (body.price !== undefined && (typeof body.price !== 'number' || body.price < 0)) return 'Price must be a non-negative number';
  if (body.isAvailable !== undefined && typeof body.isAvailable !== 'boolean') return 'isAvailable must be a boolean';
  return null;
};

export const getFoods = async (req, res) => {
  const foods = await findFoods();
  res.json({ foods });
};

export const getFood = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'The provided ID is invalid' });
  }

  const food = await findFoodById(req.params.id);

  if (!food) {
    return res.status(404).json({ message: 'Food item not found' });
  }

  res.json({ food });
};

export const createFood = async (req, res) => {
  const validationError = validateFood(req.body);
  if (validationError) return res.status(400).json({ message: validationError });

  const food = await insertFood(req.body);
  res.status(201).json({ message: 'Food item created', food });
};

export const updateFood = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'The provided ID is invalid' });
  }

  const validationError = validateFood(req.body, true);
  if (validationError) return res.status(400).json({ message: validationError });

  const food = await editFood(req.params.id, req.body);

  if (!food) {
    return res.status(404).json({ message: 'Food item not found' });
  }

  res.json({ message: 'Food item updated', food });
};

export const deleteFood = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'The provided ID is invalid' });
  }

  const deleted = await removeFood(req.params.id);

  if (!deleted) {
    return res.status(404).json({ message: 'Food item not found' });
  }

  res.json({ message: 'Food item deleted' });
};
