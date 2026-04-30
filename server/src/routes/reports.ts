import { Router, Response } from 'express';
import Vehicle from '../models/Vehicle';
import DamageReport from '../models/DamageReport';
import Sale from '../models/Sale';
import VehicleStatusHistory from '../models/VehicleStatusHistory';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = Router();

// GET /api/reports/time-to-sale - Average time-to-sale by body style
router.get(
    '/time-to-sale',
    authenticate,
    authorize('supervisor', 'sales_agent'),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const sales = await Sale.find().populate({
                path: 'vehicleId',
                select: 'bodyStyle createdAt',
            });

            const bodyStyleStats: Record<string, { totalDays: number; count: number }> = {};

            for (const sale of sales) {
                const vehicle = sale.vehicleId as any;
                if (!vehicle || !vehicle.bodyStyle) continue;

                const acquiredDate = new Date(vehicle.createdAt);
                const soldDate = new Date(sale.soldAt);
                const daysToSale = Math.round(
                    (soldDate.getTime() - acquiredDate.getTime()) / (1000 * 60 * 60 * 24)
                );

                if (!bodyStyleStats[vehicle.bodyStyle]) {
                    bodyStyleStats[vehicle.bodyStyle] = { totalDays: 0, count: 0 };
                }
                bodyStyleStats[vehicle.bodyStyle].totalDays += daysToSale;
                bodyStyleStats[vehicle.bodyStyle].count += 1;
            }

            const report = Object.entries(bodyStyleStats).map(([bodyStyle, stats]) => ({
                bodyStyle,
                averageDaysToSale: Math.round(stats.totalDays / stats.count),
                totalSold: stats.count,
            }));

            res.json({ report });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to generate report', details: error.message });
        }
    }
);

// GET /api/reports/damage-cost - Damage cost per acquisition source
router.get(
    '/damage-cost',
    authenticate,
    authorize('supervisor'),
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const damageReports = await DamageReport.find({
                $or: [
                    { estimatedCost: { $gt: 0 } },
                    { actualCost: { $gt: 0 } },
                ],
            }).populate({
                path: 'vehicleId',
                select: 'source make model vin',
            });

            const sourceStats: Record<string, {
                totalEstimatedCost: number;
                totalActualCost: number;
                totalChargebacks: number;
                count: number;
            }> = {};

            for (const report of damageReports) {
                const vehicle = report.vehicleId as any;
                if (!vehicle || !vehicle.source) continue;

                if (!sourceStats[vehicle.source]) {
                    sourceStats[vehicle.source] = {
                        totalEstimatedCost: 0,
                        totalActualCost: 0,
                        totalChargebacks: 0,
                        count: 0,
                    };
                }

                sourceStats[vehicle.source].totalEstimatedCost += report.estimatedCost || 0;
                sourceStats[vehicle.source].totalActualCost += report.actualCost || 0;
                sourceStats[vehicle.source].totalChargebacks += report.sourceChargebackAmount || 0;
                sourceStats[vehicle.source].count += 1;
            }

            const report = Object.entries(sourceStats).map(([source, stats]) => ({
                source,
                totalEstimatedCost: stats.totalEstimatedCost,
                totalActualCost: stats.totalActualCost,
                totalChargebacks: stats.totalChargebacks,
                reportCount: stats.count,
                averageCostPerReport: stats.count > 0
                    ? Math.round(stats.totalActualCost / stats.count)
                    : 0,
            }));

            res.json({ report });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to generate report', details: error.message });
        }
    }
);

// GET /api/reports/inventory-summary - Quick stats
router.get(
    '/inventory-summary',
    authenticate,
    async (req: AuthRequest, res: Response): Promise<void> => {
        try {
            const [statusCounts, totalVehicles, openDamage] = await Promise.all([
                Vehicle.aggregate([
                    { $group: { _id: '$status', count: { $sum: 1 } } },
                ]),
                Vehicle.countDocuments(),
                DamageReport.countDocuments({ status: 'open' }),
            ]);

            const statusMap: Record<string, number> = {};
            for (const s of statusCounts) {
                statusMap[s._id] = s.count;
            }

            res.json({
                totalVehicles,
                openDamageReports: openDamage,
                byStatus: statusMap,
            });
        } catch (error: any) {
            res.status(500).json({ error: 'Failed to generate summary', details: error.message });
        }
    }
);

export default router;
