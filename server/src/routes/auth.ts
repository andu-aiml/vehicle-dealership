import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body } from 'express-validator';
import User from '../models/User';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// POST /api/auth/register
router.post(
    '/register',
    validate([
        body('name').trim().notEmpty().withMessage('Name is required'),
        body('email').isEmail().withMessage('Valid email is required'),
        body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
        body('role')
            .isIn(['lot_helper', 'sales_agent', 'supervisor'])
            .withMessage('Role must be lot_helper, sales_agent, or supervisor'),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const { name, email, password, role } = req.body;

            const existingUser = await User.findOne({ email: email.toLowerCase() });
            if (existingUser) {
                res.status(409).json({ error: 'Email already registered' });
                return;
            }

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);

            const user = await User.create({
                name,
                email: email.toLowerCase(),
                password: hashedPassword,
                role,
            });

            const token = jwt.sign(
                { userId: user._id, role: user.role },
                process.env.JWT_SECRET || 'fallback_secret',
                { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any }
            );

            res.status(201).json({
                message: 'User registered successfully',
                token,
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                },
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Registration failed', details: error.message });
        }
    }
);

// POST /api/auth/login
router.post(
    '/login',
    validate([
        body('email').isEmail().withMessage('Valid email is required'),
        body('password').notEmpty().withMessage('Password is required'),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const { email, password } = req.body;

            const user = await User.findOne({ email: email.toLowerCase() });
            if (!user) {
                res.status(401).json({ error: 'Invalid email or password' });
                return;
            }

            const isMatch = await bcrypt.compare(password, user.password);
            if (!isMatch) {
                res.status(401).json({ error: 'Invalid email or password' });
                return;
            }

            const token = jwt.sign(
                { userId: user._id, role: user.role },
                process.env.JWT_SECRET || 'fallback_secret',
                { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any }
            );

            res.json({
                message: 'Login successful',
                token,
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                },
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Login failed', details: error.message });
        }
    }
);

// GET /api/auth/me
router.get('/me', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        res.json({
            user: {
                id: req.user!._id,
                name: req.user!.name,
                email: req.user!.email,
                role: req.user!.role,
            },
        });
    } catch (error: any) {
        res.status(500).json({ error: 'Failed to get user data', details: error.message });
    }
});

// GET /api/auth/users - Supervisor only, for user management
router.get(
    '/users',
    authenticate,
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const users = await User.find().select('-password').sort({ createdAt: -1 });
            res.json({ users });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to fetch users', details: error.message });
        }
    }
);

export default router;
