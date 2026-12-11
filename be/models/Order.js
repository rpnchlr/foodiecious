import mongoose from 'mongoose';
import { getDB, isSQLite } from '../config/db.js';

const terminalStatuses = ['completed', 'cancelled'];

const terminalStatusError = (status) => {
  const error = new Error(`A ${status} order has a final status and cannot be changed`);
  error.statusCode = 409;
  return error;
};

const orderItemSchema = new mongoose.Schema({
  food: { type: mongoose.Schema.Types.ObjectId, ref: 'Food', required: true },
  name: { type: String, required: true }, price: { type: Number, required: true, min: 0 }, quantity: { type: Number, required: true, min: 1 }
}, { _id: false });
const orderSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: { type: [orderItemSchema], required: true, validate: { validator: (items) => items.length > 0, message: 'An order must contain at least one food item' } },
  totalAmount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'], default: 'pending' },
  orderDate: { type: Date, default: Date.now }
}, { timestamps: true });
const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);

const mapMongoOrder = (order) => {
  if (!order) return null;
  const raw = order.toObject();
  const student = raw.student && typeof raw.student === 'object' ? raw.student : { _id: raw.student };
  return {
    _id: String(raw._id), id: String(raw._id),
    student: { _id: String(student._id), id: String(student._id), name: student.name, email: student.email, role: student.role },
    items: raw.items.map((item) => ({
      food: item.food && typeof item.food === 'object' ? { _id: String(item.food._id), id: String(item.food._id), name: item.food.name, category: item.food.category, image: item.food.image } : String(item.food),
      name: item.name, price: item.price, quantity: item.quantity
    })), totalAmount: raw.totalAmount, status: raw.status, orderDate: raw.orderDate
  };
};

const sqliteStudent = (row) => ({ _id: String(row.student_id), id: String(row.student_id), name: row.student_name, email: row.student_email, role: row.student_role });
const sqliteItems = (orderId) => getDB().prepare(`SELECT oi.food_id, oi.name, oi.price, oi.quantity, f.name AS food_name, f.category AS food_category, f.image AS food_image FROM order_items oi LEFT JOIN foods f ON f.id = oi.food_id WHERE oi.order_id = ? ORDER BY oi.id`).all(Number(orderId)).map((row) => ({
  food: row.food_id === null ? null : { _id: String(row.food_id), id: String(row.food_id), name: row.food_name, category: row.food_category, image: row.food_image }, name: row.name, price: row.price, quantity: row.quantity
}));
const sqliteOrder = (row) => row && ({ _id: String(row.id), id: String(row.id), student: sqliteStudent(row), items: sqliteItems(row.id), totalAmount: row.total_amount, status: row.status, orderDate: row.order_date });
const orderQuery = 'SELECT o.id, o.student_id, o.total_amount, o.status, o.order_date, u.name AS student_name, u.email AS student_email, u.role AS student_role FROM orders o JOIN users u ON u.id = o.student_id';
const populateMongoOrder = (query) => query.populate('student', 'name email role').populate('items.food', 'name category image');

export const findOrderById = async (id) => {
  if (isSQLite()) return sqliteOrder(getDB().prepare(`${orderQuery} WHERE o.id = ?`).get(Number(id)));
  return mapMongoOrder(await populateMongoOrder(Order.findById(id)).exec());
};
export const findOrdersByStudent = async (studentId) => {
  if (isSQLite()) return getDB().prepare(`${orderQuery} WHERE o.student_id = ? ORDER BY o.order_date DESC, o.id DESC`).all(Number(studentId)).map(sqliteOrder);
  return (await populateMongoOrder(Order.find({ student: studentId }).sort({ orderDate: -1 })).exec()).map(mapMongoOrder);
};
export const findAllOrders = async () => {
  if (isSQLite()) return getDB().prepare(`${orderQuery} ORDER BY o.order_date DESC, o.id DESC`).all().map(sqliteOrder);
  return (await populateMongoOrder(Order.find().sort({ orderDate: -1 })).exec()).map(mapMongoOrder);
};

export const createOrder = async ({ studentId, items, totalAmount }) => {
  if (!isSQLite()) {
    const order = await Order.create({ student: studentId, items, totalAmount });
    return findOrderById(order._id);
  }
  const database = getDB();
  const transaction = database.transaction(() => {
    const result = database.prepare(`INSERT INTO orders (student_id, total_amount, status) VALUES (?, ?, 'pending')`).run(Number(studentId), totalAmount);
    const itemStatement = database.prepare('INSERT INTO order_items (order_id, food_id, name, price, quantity) VALUES (?, ?, ?, ?, ?)');
    for (const item of items) itemStatement.run(Number(result.lastInsertRowid), Number(item.food), item.name, item.price, item.quantity);
    return Number(result.lastInsertRowid);
  });
  return findOrderById(transaction());
};

export const updateOrderStatus = async (id, status) => {
  if (!isSQLite()) {
    const order = await Order.findOneAndUpdate(
      { _id: id, status: { $nin: terminalStatuses } },
      { status },
      { new: true, runValidators: true }
    );
    if (!order) {
      const existingOrder = await Order.findById(id).select('status').lean();
      if (existingOrder && terminalStatuses.includes(existingOrder.status)) {
        throw terminalStatusError(existingOrder.status);
      }
    }
    return order ? findOrderById(order._id) : null;
  }
  const result = getDB().prepare("UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status NOT IN ('completed', 'cancelled')").run(status, Number(id));
  if (result.changes === 0) {
    const existingOrder = getDB().prepare('SELECT status FROM orders WHERE id = ?').get(Number(id));
    if (existingOrder && terminalStatuses.includes(existingOrder.status)) {
      throw terminalStatusError(existingOrder.status);
    }
  }
  return result.changes > 0 ? findOrderById(id) : null;
};
export const cancelOrder = (id) => updateOrderStatus(id, 'cancelled');

export const upsertOrder = async (order) => {
  if (!isSQLite()) {
    let record = await Order.findById(order._id);
    if (!record) record = new Order({ _id: order._id });
    record.student = order.student; record.items = order.items; record.totalAmount = order.totalAmount; record.status = order.status; record.orderDate = order.orderDate;
    await record.save();
    return findOrderById(record._id);
  }
  const database = getDB();
  const transaction = database.transaction(() => {
    database.prepare(`INSERT INTO orders (id, student_id, total_amount, status, order_date) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET student_id = excluded.student_id, total_amount = excluded.total_amount, status = excluded.status, order_date = excluded.order_date, updated_at = CURRENT_TIMESTAMP`).run(Number(order._id), Number(order.student), order.totalAmount, order.status, order.orderDate);
    database.prepare('DELETE FROM order_items WHERE order_id = ?').run(Number(order._id));
    const itemStatement = database.prepare('INSERT INTO order_items (order_id, food_id, name, price, quantity) VALUES (?, ?, ?, ?, ?)');
    for (const item of order.items) itemStatement.run(Number(order._id), Number(item.food), item.name, item.price, item.quantity);
  });
  transaction();
  return findOrderById(order._id);
};

export default Order;
