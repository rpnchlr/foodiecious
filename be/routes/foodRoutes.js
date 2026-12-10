import { Router } from 'express';
import {
  createFood,
  deleteFood,
  getFood,
  getFoods,
  updateFood
} from '../controllers/foodController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = Router();

router.get('/', getFoods);
router.get('/:id', getFood);
router.post('/', protect, authorize('admin'), createFood);
router.put('/:id', protect, authorize('admin'), updateFood);
router.delete('/:id', protect, authorize('admin'), deleteFood);

export default router;
