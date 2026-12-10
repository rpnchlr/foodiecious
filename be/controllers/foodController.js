import Food from '../models/Food.js';

export const getFoods = async (req, res) => {
  const foods = await Food.find().sort({ createdAt: -1 });
  res.json({ foods });
};

export const getFood = async (req, res) => {
  const food = await Food.findById(req.params.id);

  if (!food) {
    return res.status(404).json({ message: 'Food item not found' });
  }

  res.json({ food });
};

export const createFood = async (req, res) => {
  const food = await Food.create(req.body);
  res.status(201).json({ message: 'Food item created', food });
};

export const updateFood = async (req, res) => {
  const food = await Food.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });

  if (!food) {
    return res.status(404).json({ message: 'Food item not found' });
  }

  res.json({ message: 'Food item updated', food });
};

export const deleteFood = async (req, res) => {
  const food = await Food.findByIdAndDelete(req.params.id);

  if (!food) {
    return res.status(404).json({ message: 'Food item not found' });
  }

  res.json({ message: 'Food item deleted' });
};
