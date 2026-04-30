import { Router, Response } from 'express';
import { body } from 'express-validator';
import multer from 'multer';
import Vehicle from '../models/Vehicle';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { generateListingDescription, analyzeDamageFromPhoto } from '../services/aiService';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// POST /api/ai/describe-listing - Generate marketing copy
router.post(
    '/describe-listing',
    authenticate,
    validate([
        body('vehicleId').optional().isString(),
        body('make').optional().isString(),
        body('model').optional().isString(),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            let specs: any;

            if (req.body.vehicleId) {
                const vehicle = await Vehicle.findById(req.body.vehicleId);
                if (!vehicle) {
                    res.status(404).json({ error: 'Vehicle not found' });
                    return;
                }
                specs = {
                    make: vehicle.make,
                    model: vehicle.model,
                    year: vehicle.year,
                    bodyStyle: vehicle.bodyStyle,
                    engineType: vehicle.engineType,
                    mileage: vehicle.mileage,
                    color: vehicle.color,
                    transmission: vehicle.transmission,
                    listPrice: vehicle.listPrice,
                };
            } else {
                specs = req.body;
            }

            const description = await generateListingDescription(specs);
            res.json({ description });
        } catch (error: any) {
            if (error.message.includes('AI service unavailable')) {
                res.status(503).json({
                    error: 'AI service unavailable',
                    message: 'Please enter the description manually',
                });
            } else {
                res.status(500).json({ error: 'Failed to generate description', details: error.message });
            }
        }
    }
);

// POST /api/ai/damage-from-photo - Analyze damage from photo
router.post(
    '/damage-from-photo',
    authenticate,
    upload.single('photo'),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const file = req.file;
            if (!file) {
                res.status(400).json({ error: 'Photo is required' });
                return;
            }

            const base64 = file.buffer.toString('base64');
            const mimeType = file.mimetype;

            const analysis = await analyzeDamageFromPhoto(base64, mimeType);
            res.json({
                suggestion: analysis,
                message: 'AI suggestions generated. Please review and confirm.',
            });
        } catch (error: any) {
            if (error.message.includes('AI service unavailable')) {
                res.status(503).json({
                    error: 'AI service unavailable',
                    message: 'Please enter damage details manually',
                });
            } else {
                res.status(500).json({ error: 'Failed to analyze photo', details: error.message });
            }
        }
    }
);

export default router;
