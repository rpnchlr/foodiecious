import { Router } from 'express';
import { getMe, login, register } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validateBody, validateEmail } from '../middleware/validate.js';

const router = Router();

router.post('/register', validateBody(['name', 'email', 'password']), validateEmail, register);
router.post('/login', validateBody(['email', 'password']), validateEmail, login);
router.get('/me', protect, getMe);

export default router;
