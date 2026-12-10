import { Router } from 'express';
import {
  cancelOrder,
  createOrder,
  getAllOrders,
  getMyOrders,
  getOrder,
  updateOrderStatus
} from '../controllers/orderController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.post('/', authorize('student'), createOrder);
router.get('/my', authorize('student'), getMyOrders);
router.get('/', authorize('admin'), getAllOrders);
router.get('/:id', getOrder);
router.patch('/:id/status', authorize('admin'), updateOrderStatus);
router.patch('/:id/cancel', cancelOrder);

export default router;
