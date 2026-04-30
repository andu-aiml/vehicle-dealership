import { Router, Response } from 'express';
import { body, param, query } from 'express-validator';
import multer from 'multer';
import Vehicle from '../models/Vehicle';
import VehicleStatusHistory from '../models/VehicleStatusHistory';
import CustodyLog from '../models/CustodyLog';
import DamageReport from '../models/DamageReport';
import Customer from '../models/Customer';
import Reservation from '../models/Reservation';
import Sale from '../models/Sale';
import User from '../models/User';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { isValidTransition, canPerformTransition, isPostLotReady } from '../services/stateMachine';
import { sendLotReadyNotification, sendReservationReadyNotification } from '../services/emailService';
import cloudinary from '../config/cloudinary';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// POST /api/vehicles - Create a new vehicle
router.post(
    '/',
    authenticate,
    authorize('lot_helper', 'supervisor'),
    validate([
        body('vin').trim().notEmpty().withMessage('VIN is required'),
        body('make').trim().notEmpty().withMessage('Make is required'),
        body('model').trim().notEmpty().withMessage('Model is required'),
        body('year').isInt({ min: 1900, max: 2030 }).withMessage('Valid year is required'),
        body('bodyStyle').isIn(['sedan', 'suv', 'truck', 'hatchback', 'coupe', 'van']).withMessage('Valid body style required'),
        body('engineType').isIn(['gasoline', 'diesel', 'electric', 'hybrid']).withMessage('Valid engine type required'),
        body('mileage').isInt({ min: 0 }).withMessage('Mileage must be non-negative'),
        body('color').trim().notEmpty().withMessage('Color is required'),
        body('transmission').isIn(['automatic', 'manual', 'cvt']).withMessage('Valid transmission required'),
        body('source').isIn(['auction', 'trade-in', 'private-seller', 'wholesale']).withMessage('Valid source required'),
        body('acquisitionPrice').isFloat({ min: 0 }).withMessage('Acquisition price must be non-negative'),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicleData = req.body;

            // EV validation
            if (vehicleData.engineType === 'electric' && !vehicleData.batteryCapacity) {
                res.status(400).json({ error: 'Battery capacity is required for electric vehicles' });
                return;
            }

            const existing = await Vehicle.findOne({ vin: vehicleData.vin.toUpperCase() });
            if (existing) {
                res.status(409).json({ error: 'Vehicle with this VIN already exists' });
                return;
            }

            const vehicle = await Vehicle.create({
                ...vehicleData,
                status: 'acquired',
                currentHolderId: req.user!._id,
            });

            // Log initial status
            await VehicleStatusHistory.create({
                vehicleId: vehicle._id,
                fromStatus: null,
                toStatus: 'acquired',
                changedBy: req.user!._id,
                note: 'Vehicle acquired and added to inventory',
                changedAt: new Date(),
            });

            // Log initial custody
            await CustodyLog.create({
                vehicleId: vehicle._id,
                fromUserId: null,
                toUserId: req.user!._id,
                reason: 'Vehicle acquisition - initial custody',
                startedAt: new Date(),
            });

            res.status(201).json({ message: 'Vehicle created successfully', vehicle });
        } catch (error: any) {
            if (error.code === 11000) {
                res.status(409).json({ error: 'Vehicle with this VIN already exists' });
                return;
            }
            res.status(500).json({ error: 'Failed to create vehicle', details: error.message });
        }
    }
);

// GET /api/vehicles - List vehicles with filtering, search, sort, pagination
router.get(
    '/',
    authenticate,
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const {
                make, model, yearMin, yearMax, priceMin, priceMax,
                bodyStyle, engineType, status, mileageMin, mileageMax,
                search, sort, order, page = '1', limit = '20',
            } = req.query;

            const filter: any = {};

            if (make) filter.make = new RegExp(make as string, 'i');
            if (model) filter.model = new RegExp(model as string, 'i');
            if (yearMin || yearMax) {
                filter.year = {};
                if (yearMin) filter.year.$gte = parseInt(yearMin as string);
                if (yearMax) filter.year.$lte = parseInt(yearMax as string);
            }
            if (priceMin || priceMax) {
                filter.listPrice = {};
                if (priceMin) filter.listPrice.$gte = parseFloat(priceMin as string);
                if (priceMax) filter.listPrice.$lte = parseFloat(priceMax as string);
            }
            if (bodyStyle) filter.bodyStyle = bodyStyle;
            if (engineType) filter.engineType = engineType;
            if (status) filter.status = status;
            if (mileageMin || mileageMax) {
                filter.mileage = {};
                if (mileageMin) filter.mileage.$gte = parseInt(mileageMin as string);
                if (mileageMax) filter.mileage.$lte = parseInt(mileageMax as string);
            }

            // Free-text search across VIN, make/model, customer name
            if (search) {
                const searchRegex = new RegExp(search as string, 'i');
                filter.$or = [
                    { vin: searchRegex },
                    { make: searchRegex },
                    { model: searchRegex },
                ];
            }

            // Sorting
            let sortObj: any = { createdAt: -1 };
            if (sort) {
                const sortField = sort === 'daysOnLot' ? 'createdAt' : (sort as string);
                sortObj = { [sortField]: order === 'asc' ? 1 : -1 };
            }

            const pageNum = Math.max(1, parseInt(page as string));
            const limitNum = Math.min(100, Math.max(1, parseInt(limit as string)));
            const skip = (pageNum - 1) * limitNum;

            const [vehicles, total] = await Promise.all([
                Vehicle.find(filter)
                    .populate('currentHolderId', 'name email role')
                    .sort(sortObj)
                    .skip(skip)
                    .limit(limitNum)
                    .lean(),
                Vehicle.countDocuments(filter),
            ]);

            res.json({
                vehicles,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    pages: Math.ceil(total / limitNum),
                },
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to fetch vehicles', details: error.message });
        }
    }
);

// GET /api/vehicles/:id - Get vehicle detail
router.get(
    '/:id',
    authenticate,
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.id)
                .populate('currentHolderId', 'name email role');

            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            // Get related data
            const [damageReports, statusHistory, custodyLogs, reservations, sales] = await Promise.all([
                DamageReport.find({ vehicleId: vehicle._id })
                    .populate('reporterId', 'name email')
                    .sort({ discoveredAt: -1 }),
                VehicleStatusHistory.find({ vehicleId: vehicle._id })
                    .populate('changedBy', 'name email')
                    .sort({ changedAt: -1 }),
                CustodyLog.find({ vehicleId: vehicle._id })
                    .populate('fromUserId', 'name email')
                    .populate('toUserId', 'name email')
                    .sort({ startedAt: -1 }),
                Reservation.find({ vehicleId: vehicle._id })
                    .populate('customerId')
                    .populate('salesAgentId', 'name email')
                    .sort({ reservedAt: -1 }),
                Sale.find({ vehicleId: vehicle._id })
                    .populate('customerId')
                    .populate('salesAgentId', 'name email')
                    .sort({ soldAt: -1 }),
            ]);

            res.json({
                vehicle,
                damageReports,
                statusHistory,
                custodyLogs,
                reservations,
                sales,
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to fetch vehicle', details: error.message });
        }
    }
);

// PATCH /api/vehicles/:id - Update vehicle fields (supervisor for pricing)
router.patch(
    '/:id',
    authenticate,
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.id);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            const { listPrice, ...otherFields } = req.body;

            // Only supervisors can set pricing
            if (listPrice !== undefined && req.user!.role !== 'supervisor') {
                res.status(403).json({ error: 'Only supervisors can set pricing' });
                return;
            }

            const updateData: any = { ...otherFields };
            if (listPrice !== undefined) updateData.listPrice = listPrice;

            // Don't allow status changes through this endpoint
            delete updateData.status;
            delete updateData.vin;

            const updated = await Vehicle.findByIdAndUpdate(
                req.params.id,
                { $set: updateData },
                { new: true, runValidators: true }
            ).populate('currentHolderId', 'name email role');

            res.json({ message: 'Vehicle updated successfully', vehicle: updated });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to update vehicle', details: error.message });
        }
    }
);

// PATCH /api/vehicles/:id/status - Transition lifecycle state
router.patch(
    '/:id/status',
    authenticate,
    validate([
        body('status').notEmpty().withMessage('Target status is required'),
        body('note').optional().isString(),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.id);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            const { status: targetStatus, note } = req.body;

            if (!isValidTransition(vehicle.status, targetStatus)) {
                res.status(400).json({
                    error: `Invalid transition from '${vehicle.status}' to '${targetStatus}'`,
                    currentStatus: vehicle.status,
                    validTransitions: ['acquired', 'inspecting', 'reconditioning', 'lot-ready', 'listed', 'reserved', 'sold', 'handed-over']
                        .filter(s => isValidTransition(vehicle.status, s as any)),
                });
                return;
            }

            if (!canPerformTransition(vehicle.status, targetStatus, req.user!.role)) {
                res.status(403).json({
                    error: `Your role (${req.user!.role}) cannot perform this transition`,
                });
                return;
            }

            const fromStatus = vehicle.status;
            vehicle.status = targetStatus;
            await vehicle.save();

            // Log the transition
            await VehicleStatusHistory.create({
                vehicleId: vehicle._id,
                fromStatus,
                toStatus: targetStatus,
                changedBy: req.user!._id,
                note: note || `Status changed from ${fromStatus} to ${targetStatus}`,
                changedAt: new Date(),
            });

            // Email: notify sales agents when vehicle becomes lot-ready
            if (targetStatus === 'lot-ready') {
                const agents = await User.find({ role: 'sales_agent' });
                const vehicleInfo = `${vehicle.year} ${vehicle.make} ${vehicle.model} (${vehicle.vin})`;
                for (const agent of agents) {
                    sendLotReadyNotification(agent.email, agent.name, vehicleInfo);
                }
            }

            res.json({
                message: `Vehicle status updated to '${targetStatus}'`,
                vehicle,
                transition: { from: fromStatus, to: targetStatus },
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to update vehicle status', details: error.message });
        }
    }
);

// POST /api/vehicles/:id/photos - Upload photos
router.post(
    '/:id/photos',
    authenticate,
    upload.array('photos', 10),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.id);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            const files = req.files as Express.Multer.File[];
            if (!files || files.length === 0) {
                res.status(400).json({ error: 'No photos provided' });
                return;
            }

            const uploadPromises = files.map(
                (file) =>
                    new Promise<string>((resolve, reject) => {
                        const uploadStream = cloudinary.uploader.upload_stream(
                            {
                                folder: `vehicle-dealership/${vehicle.vin}`,
                                resource_type: 'image',
                            },
                            (error, result) => {
                                if (error) reject(error);
                                else resolve(result!.secure_url);
                            }
                        );
                        uploadStream.end(file.buffer);
                    })
            );

            try {
                const photoUrls = await Promise.all(uploadPromises);
                vehicle.photos.push(...photoUrls);
                await vehicle.save();

                res.json({ message: 'Photos uploaded successfully', photos: photoUrls, vehicle });
            } catch (uploadError: any) {
                // Cloudinary might not be configured — store as data URI fallback
                console.error('[Cloudinary] Upload failed, using fallback:', uploadError.message);
                const fallbackUrls = files.map(
                    (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`
                );
                vehicle.photos.push(...fallbackUrls);
                await vehicle.save();

                res.json({
                    message: 'Photos saved (cloud upload unavailable, stored inline)',
                    photos: fallbackUrls,
                    vehicle,
                });
            }
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to upload photos', details: error.message });
        }
    }
);

// GET /api/vehicles/:id/history - Full timeline
router.get(
    '/:id/history',
    authenticate,
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicleId = req.params.id;

            const vehicle = await Vehicle.findById(vehicleId);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            const [statusHistory, custodyLogs, damageReports, reservations, sales] = await Promise.all([
                VehicleStatusHistory.find({ vehicleId })
                    .populate('changedBy', 'name email')
                    .sort({ changedAt: 1 })
                    .lean(),
                CustodyLog.find({ vehicleId })
                    .populate('fromUserId', 'name email')
                    .populate('toUserId', 'name email')
                    .sort({ startedAt: 1 })
                    .lean(),
                DamageReport.find({ vehicleId })
                    .populate('reporterId', 'name email')
                    .sort({ discoveredAt: 1 })
                    .lean(),
                Reservation.find({ vehicleId })
                    .populate('customerId')
                    .populate('salesAgentId', 'name email')
                    .lean(),
                Sale.find({ vehicleId })
                    .populate('customerId')
                    .populate('salesAgentId', 'name email')
                    .lean(),
            ]);

            // Build unified timeline
            const timeline: any[] = [];

            statusHistory.forEach((h) => {
                timeline.push({
                    type: 'status_change',
                    date: h.changedAt,
                    data: h,
                });
            });

            custodyLogs.forEach((c) => {
                timeline.push({
                    type: 'custody_transfer',
                    date: c.startedAt,
                    data: c,
                });
            });

            damageReports.forEach((d) => {
                timeline.push({
                    type: 'damage_report',
                    date: d.discoveredAt,
                    data: d,
                });
            });

            reservations.forEach((r) => {
                timeline.push({
                    type: 'reservation',
                    date: r.reservedAt,
                    data: r,
                });
            });

            sales.forEach((s) => {
                timeline.push({
                    type: 'sale',
                    date: s.soldAt,
                    data: s,
                });
            });

            // Sort by date
            timeline.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

            res.json({ vehicle, timeline });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to fetch vehicle history', details: error.message });
        }
    }
);

// POST /api/vehicles/:id/handoff - Transfer custody
router.post(
    '/:id/handoff',
    authenticate,
    authorize('lot_helper', 'sales_agent', 'supervisor'),
    validate([
        body('toUserId').notEmpty().withMessage('Target user ID is required'),
        body('reason').trim().notEmpty().withMessage('Reason is required'),
        body('isTestDrive').optional().isBoolean(),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.id);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            const { toUserId, reason, isTestDrive } = req.body;

            const toUser = await User.findById(toUserId);
            if (!toUser) {
                res.status(404).json({ error: 'Target user not found' });
                return;
            }

            // Close previous custody log
            await CustodyLog.findOneAndUpdate(
                { vehicleId: vehicle._id, endedAt: null },
                { endedAt: new Date() }
            );

            // Create new custody log
            const custodyLog = await CustodyLog.create({
                vehicleId: vehicle._id,
                fromUserId: vehicle.currentHolderId || req.user!._id,
                toUserId,
                reason,
                startedAt: new Date(),
                gracePeriodMinutes: isTestDrive ? 240 : undefined, // 4-hour grace period for test drives
            });

            // Update vehicle's current holder
            vehicle.currentHolderId = toUser._id;
            await vehicle.save();

            res.json({
                message: 'Custody transferred successfully',
                custodyLog,
                vehicle,
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to transfer custody', details: error.message });
        }
    }
);

// POST /api/vehicles/:id/reserve - Reserve a vehicle
router.post(
    '/:id/reserve',
    authenticate,
    authorize('sales_agent', 'supervisor'),
    validate([
        body('customerName').trim().notEmpty().withMessage('Customer name is required'),
        body('customerPhone').trim().notEmpty().withMessage('Customer phone is required'),
        body('customerEmail').isEmail().withMessage('Valid customer email is required'),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.id);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            if (vehicle.status !== 'listed') {
                res.status(400).json({
                    error: `Cannot reserve. Vehicle status is '${vehicle.status}', must be 'listed'`,
                });
                return;
            }

            const { customerName, customerPhone, customerEmail, notes } = req.body;

            // Create or find customer
            let customer = await Customer.findOne({ email: customerEmail.toLowerCase() });
            if (!customer) {
                customer = await Customer.create({
                    name: customerName,
                    phone: customerPhone,
                    email: customerEmail.toLowerCase(),
                });
            }

            // Create reservation
            const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
            const reservation = await Reservation.create({
                vehicleId: vehicle._id,
                customerId: customer._id,
                salesAgentId: req.user!._id,
                status: 'active',
                reservedAt: new Date(),
                expiresAt,
                notes,
            });

            // Transition status
            const fromStatus = vehicle.status;
            vehicle.status = 'reserved';
            await vehicle.save();

            await VehicleStatusHistory.create({
                vehicleId: vehicle._id,
                fromStatus,
                toStatus: 'reserved',
                changedBy: req.user!._id,
                note: `Reserved by customer: ${customerName}`,
                changedAt: new Date(),
            });

            res.status(201).json({
                message: 'Vehicle reserved successfully',
                reservation,
                customer,
                vehicle,
                expiresAt,
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to reserve vehicle', details: error.message });
        }
    }
);

// POST /api/vehicles/:id/sell - Mark vehicle as sold
router.post(
    '/:id/sell',
    authenticate,
    authorize('sales_agent', 'supervisor'),
    validate([
        body('finalPrice').isFloat({ min: 0 }).withMessage('Final price is required'),
        body('customerName').trim().notEmpty().withMessage('Customer name is required'),
        body('customerPhone').trim().notEmpty().withMessage('Customer phone is required'),
        body('customerEmail').isEmail().withMessage('Valid customer email is required'),
    ]),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.id);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            if (vehicle.status !== 'reserved' && vehicle.status !== 'listed') {
                res.status(400).json({
                    error: `Cannot sell. Vehicle status is '${vehicle.status}', must be 'reserved' or 'listed'`,
                });
                return;
            }

            const { finalPrice, customerName, customerPhone, customerEmail, tradeInVehicle, tradeInValue, notes } = req.body;

            // Create or find customer
            let customer = await Customer.findOne({ email: customerEmail.toLowerCase() });
            if (!customer) {
                customer = await Customer.create({
                    name: customerName,
                    phone: customerPhone,
                    email: customerEmail.toLowerCase(),
                });
            }

            // Find active reservation if exists
            const reservation = await Reservation.findOne({
                vehicleId: vehicle._id,
                status: 'active',
            });

            if (reservation) {
                reservation.status = 'converted';
                await reservation.save();
            }

            // Create sale record
            const sale = await Sale.create({
                vehicleId: vehicle._id,
                customerId: customer._id,
                salesAgentId: req.user!._id,
                reservationId: reservation?._id,
                finalPrice,
                tradeInVehicle,
                tradeInValue,
                soldAt: new Date(),
                notes,
            });

            // Update vehicle status
            const fromStatus = vehicle.status;
            vehicle.status = 'sold';
            await vehicle.save();

            await VehicleStatusHistory.create({
                vehicleId: vehicle._id,
                fromStatus,
                toStatus: 'sold',
                changedBy: req.user!._id,
                note: `Sold to ${customerName} for $${finalPrice}`,
                changedAt: new Date(),
            });

            // Email notification to customer
            const vehicleInfo = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
            sendReservationReadyNotification(customer.email, customer.name, vehicleInfo);

            res.json({
                message: 'Vehicle marked as sold',
                sale,
                customer,
                vehicle,
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to process sale', details: error.message });
        }
    }
);

// POST /api/vehicles/:id/handover - Hand over vehicle to customer
router.post(
    '/:id/handover',
    authenticate,
    authorize('sales_agent', 'supervisor'),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const vehicle = await Vehicle.findById(req.params.id);
            if (!vehicle) {
                res.status(404).json({ error: 'Vehicle not found' });
                return;
            }

            if (vehicle.status !== 'sold') {
                res.status(400).json({
                    error: `Cannot hand over. Vehicle status is '${vehicle.status}', must be 'sold'`,
                });
                return;
            }

            const fromStatus = vehicle.status;
            vehicle.status = 'handed-over';
            vehicle.currentHolderId = undefined;
            await vehicle.save();

            // Update sale record
            await Sale.findOneAndUpdate(
                { vehicleId: vehicle._id },
                { handedOverAt: new Date() },
                { sort: { soldAt: -1 } }
            );

            await VehicleStatusHistory.create({
                vehicleId: vehicle._id,
                fromStatus,
                toStatus: 'handed-over',
                changedBy: req.user!._id,
                note: req.body.note || 'Vehicle handed over to customer',
                changedAt: new Date(),
            });

            // Close custody
            await CustodyLog.findOneAndUpdate(
                { vehicleId: vehicle._id, endedAt: null },
                { endedAt: new Date() }
            );

            res.json({
                message: 'Vehicle handed over successfully',
                vehicle,
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to hand over vehicle', details: error.message });
        }
    }
);

export default router;
