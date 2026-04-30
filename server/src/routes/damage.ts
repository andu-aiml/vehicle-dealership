import { Router, Response } from 'express';
import { body, param } from 'express-validator';
import multer from 'multer';
import DamageReport from '../models/DamageReport';
import Vehicle from '../models/Vehicle';
import CustodyLog from '../models/CustodyLog';
import VehicleStatusHistory from '../models/VehicleStatusHistory';
import User from '../models/User';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { isPostLotReady } from '../services/stateMachine';
import { sendMajorDamageNotification } from '../services/emailService';
import cloudinary from '../config/cloudinary';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// POST /api/vehicles/:vehicleId/damage - Create damage report
router.post(
    '/vehicles/:vehicleId/damage',
    authenticate,
    authorize('lot_helper', 'supervisor'),
    upload.array('photos', 5),
    validate([
        body('location').notEmpty().withMessage('Damage location is required'),
        body('severity').isIn(['minor', 'moderate', 'major', 'severe']).withMessage('Valid severity required'),
        body('description').trim().notEmpty().withMessage('Description is required'),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.vehicleId);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            const { location, severity, description, occurredAt } = req.body;

            // Determine cost attribution based on vehicle status
            const attribution = isPostLotReady(vehicle.status) ? 'dealership-cost' : 'source-chargeback';

            // Upload photos if provided
            let photoUrls: string[] = [];
            const files = req.files as Express.Multer.File[];
            if (files && files.length > 0) {
                try {
                    const uploadPromises = files.map(
                        (file) =>
                            new Promise<string>((resolve, reject) => {
                                const uploadStream = cloudinary.uploader.upload_stream(
                                    { folder: `vehicle-dealership/damage/${vehicle.vin}`, resource_type: 'image' },
                                    (error, result) => {
                                        if (error) reject(error);
                                        else resolve(result!.secure_url);
                                    }
                                );
                                uploadStream.end(file.buffer);
                            })
                    );
                    photoUrls = await Promise.all(uploadPromises);
                } catch {
                    // Fallback to base64 if cloudinary is not configured
                    photoUrls = files.map(
                        (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`
                    );
                }
            }

            const damageReport = await DamageReport.create({
                vehicleId: vehicle._id,
                location,
                severity,
                description,
                photos: photoUrls,
                status: 'open',
                discoveredAt: new Date(),
                occurredAt: occurredAt ? new Date(occurredAt) : undefined,
                reporterId: req.user!._id,
                attribution,
            });

            // Email: notify supervisor for major/severe damage
            if (severity === 'major' || severity === 'severe') {
                const supervisors = await User.find({ role: 'supervisor' });
                const vehicleInfo = `${vehicle.year} ${vehicle.make} ${vehicle.model} (${vehicle.vin})`;
                for (const supervisor of supervisors) {
                    sendMajorDamageNotification(
                        supervisor.email,
                        supervisor.name,
                        vehicleInfo,
                        description,
                        severity
                    );
                }
            }

            res.status(201).json({
                message: 'Damage report created',
                damageReport,
                attribution,
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to create damage report', details: error.message });
        }
    }
);

// PATCH /api/damage/:id - Update damage report
router.patch(
    '/damage/:id',
    authenticate,
    validate([
        body('status')
            .optional()
            .isIn(['open', 'assessed', 'in-repair', 'repaired', 'accepted-as-is', 'written-off'])
            .withMessage('Valid damage status required'),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const damageReport = await DamageReport.findById(req.params.id);
            if (!damageReport) {
                res.status(404).json({ error: 'Damage report not found' });
                return;
            }

            // Only supervisors can write-off damage
            if (req.body.status === 'written-off' && req.user!.role !== 'supervisor') {
                res.status(403).json({ error: 'Only supervisors can write off damage' });
                return;
            }

            const allowedUpdates = [
                'status', 'severity', 'description', 'estimatedCost',
                'actualCost', 'sourceChargebackAmount', 'occurredAt',
            ];
            const updateData: any = {};
            for (const key of allowedUpdates) {
                if (req.body[key] !== undefined) {
                    updateData[key] = req.body[key];
                }
            }

            const updated = await DamageReport.findByIdAndUpdate(
                req.params.id,
                { $set: updateData },
                { new: true, runValidators: true }
            ).populate('reporterId', 'name email');

            res.json({ message: 'Damage report updated', damageReport: updated });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to update damage report', details: error.message });
        }
    }
);

// GET /api/vehicles/:vehicleId/damage-investigation/:damageId
// Reconstructs who had access between last clean inspection and damage discovery
router.get(
    '/vehicles/:vehicleId/damage-investigation/:damageId',
    authenticate,
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const { vehicleId, damageId } = req.params;

            const vehicle = await Vehicle.findById(vehicleId);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            const damageReport = await DamageReport.findById(damageId).populate('reporterId', 'name email');
            if (!damageReport) {
                res.status(404).json({ error: 'Damage report not found' });
                return;
            }

            // Find the last clean inspection (status change to 'inspecting' or 'lot-ready' before damage)
            const lastInspection = await VehicleStatusHistory.findOne({
                vehicleId,
                toStatus: { $in: ['inspecting', 'lot-ready'] },
                changedAt: { $lt: damageReport.discoveredAt },
            })
                .sort({ changedAt: -1 })
                .populate('changedBy', 'name email');

            const windowStart = lastInspection ? lastInspection.changedAt : vehicle.createdAt;

            // Get all custody logs between window start and damage discovery
            const custodyLogs = await CustodyLog.find({
                vehicleId,
                startedAt: { $gte: windowStart, $lte: damageReport.discoveredAt },
            })
                .populate('fromUserId', 'name email role')
                .populate('toUserId', 'name email role')
                .sort({ startedAt: 1 });

            // Get unique staff members who had access
            const staffWithAccess = new Map<string, any>();
            for (const log of custodyLogs) {
                if (log.toUserId) {
                    const userId = (log.toUserId as any)._id.toString();
                    if (!staffWithAccess.has(userId)) {
                        staffWithAccess.set(userId, {
                            user: log.toUserId,
                            periods: [],
                        });
                    }
                    staffWithAccess.get(userId)!.periods.push({
                        from: log.startedAt,
                        to: log.endedAt || 'still holding',
                        reason: log.reason,
                    });
                }
            }

            res.json({
                damageReport,
                investigation: {
                    windowStart,
                    windowEnd: damageReport.discoveredAt,
                    lastCleanInspection: lastInspection || null,
                    custodyLogs,
                    staffWithAccess: Array.from(staffWithAccess.values()),
                    totalHandoffs: custodyLogs.length,
                },
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to perform damage investigation', details: error.message });
        }
    }
);

export default router;
