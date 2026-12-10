import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import { getAllUsers } from '../controllers/userController.js';

const router = Router();

router.get('/', protect, authorize('admin'), getAllUsers);

export default router;
