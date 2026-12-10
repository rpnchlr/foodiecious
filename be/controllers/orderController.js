import { findFoodById } from '../models/Food.js';
import {
  cancelOrder as cancelOrderRecord,
  createOrder as insertOrder,
  findAllOrders,
  findOrderById,
  findOrdersByStudent,
  updateOrderStatus as changeOrderStatus
} from '../models/Order.js';
import { isValidId } from '../config/db.js';

const allowedStatuses = ['pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'];

export const createOrder = async (req, res) => {
  const requestedItems = req.body.items;

  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return res.status(400).json({ message: 'At least one food item is required' });
  }

  const quantities = new Map();
  for (const item of requestedItems) {
    if (!item || typeof item !== 'object') {
      return res.status(400).json({ message: 'Each order item must be an object' });
    }

    const foodId = item.food || item.foodId;
    const quantity = Number(item.quantity);

    if (!foodId || !isValidId(foodId) || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        message: 'Each order item must include a valid food ID and a positive whole-number quantity'
      });
    }

    quantities.set(foodId.toString(), (quantities.get(foodId.toString()) || 0) + quantity);
  }

  const foodIds = [...quantities.keys()];
  const foods = await Promise.all(foodIds.map((foodId) => findFoodById(foodId)));
  const foodById = new Map(foods.filter(Boolean).map((food) => [food._id.toString(), food]));

  for (const foodId of foodIds) {
    const food = foodById.get(foodId);
    if (!food) {
      return res.status(404).json({ message: `Food item not found: ${foodId}` });
    }

    if (!food.isAvailable) {
      return res.status(400).json({ message: `${food.name} is currently unavailable` });
    }
  }

  const items = foodIds.map((foodId) => {
    const food = foodById.get(foodId);
    return {
      food: food._id,
      name: food.name,
      price: food.price,
      quantity: quantities.get(foodId)
    };
  });

  const totalAmount = Number(
    items.reduce((total, item) => total + item.price * item.quantity, 0).toFixed(2)
  );
  const order = await insertOrder({
    studentId: req.user._id,
    items,
    totalAmount
  });

  res.status(201).json({ message: 'Order placed successfully', order });
};

export const getMyOrders = async (req, res) => {
  const orders = await findOrdersByStudent(req.user._id);

  res.json({ orders });
};

export const getAllOrders = async (req, res) => {
  const orders = await findAllOrders();

  res.json({ orders });
};

export const getOrder = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'The provided ID is invalid' });
  }

  const order = await findOrderById(req.params.id);

  if (!order) {
    return res.status(404).json({ message: 'Order not found' });
  }

  const isOwner = order.student._id === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ message: 'You cannot access another student\'s order' });
  }

  res.json({ order });
};

export const updateOrderStatus = async (req, res) => {
  const { status } = req.body;

  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'The provided ID is invalid' });
  }

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      message: 'Invalid order status',
      allowedStatuses
    });
  }

  const order = await changeOrderStatus(req.params.id, status);

  if (!order) {
    return res.status(404).json({ message: 'Order not found' });
  }

  res.json({ message: 'Order status updated', order });
};

export const cancelOrder = async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'The provided ID is invalid' });
  }

  const order = await findOrderById(req.params.id);

  if (!order) {
    return res.status(404).json({ message: 'Order not found' });
  }

  const isOwner = order.student._id === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ message: 'You cannot cancel another student\'s order' });
  }

  if (['completed', 'cancelled'].includes(order.status)) {
    return res.status(400).json({ message: `A ${order.status} order cannot be cancelled` });
  }

  if (req.user.role !== 'admin' && !['pending', 'accepted'].includes(order.status)) {
    return res.status(400).json({ message: 'This order can no longer be cancelled by a student' });
  }

  const updatedOrder = await cancelOrderRecord(req.params.id);
  res.json({ message: 'Order cancelled', order: updatedOrder });
};
