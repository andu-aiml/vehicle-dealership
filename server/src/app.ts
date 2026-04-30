import express from 'express';
import path from 'path';
import cors from 'cors';
import dotenv from 'dotenv';
import cron from 'node-cron';
import connectDB from './config/db';
import authRoutes from './routes/auth';
import vehicleRoutes from './routes/vehicles';
import damageRoutes from './routes/damage';
import aiRoutes from './routes/ai';
import reportRoutes from './routes/reports';
import Reservation from './models/Reservation';
import Vehicle from './models/Vehicle';
import VehicleStatusHistory from './models/VehicleStatusHistory';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || '*',
    credentials: true,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api', damageRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/reports', reportRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve static frontend in production
if (process.env.NODE_ENV === 'production') {
    const clientDist = path.join(__dirname, '../../client/dist');
    app.use(express.static(clientDist));
    app.get('*', (req, res) => {
        if (!req.path.startsWith('/api')) {
            res.sendFile(path.join(clientDist, 'index.html'));
        }
    });
}

// Global error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled error:', err);
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
        error: err.message || 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
});

// Cron: Auto-expire reservations (runs every hour)
cron.schedule('0 * * * *', async () => {
    try {
        const now = new Date();
        const expiredReservations = await Reservation.find({
            status: 'active',
            expiresAt: { $lte: now },
        });

        for (const reservation of expiredReservations) {
            reservation.status = 'expired';
            await reservation.save();

            // Return vehicle to 'listed'
            const vehicle = await Vehicle.findById(reservation.vehicleId);
            if (vehicle && vehicle.status === 'reserved') {
                const fromStatus = vehicle.status;
                vehicle.status = 'listed';
                await vehicle.save();

                await VehicleStatusHistory.create({
                    vehicleId: vehicle._id,
                    fromStatus,
                    toStatus: 'listed',
                    changedBy: reservation.salesAgentId,
                    note: 'Reservation expired — auto-returned to listed',
                    changedAt: now,
                });
            }
        }

        if (expiredReservations.length > 0) {
            console.log(`[Cron] Expired ${expiredReservations.length} reservation(s)`);
        }
    } catch (error) {
        console.error('[Cron] Reservation expiry error:', error);
    }
});

// Start server
const startServer = async () => {
    await connectDB();
    app.listen(PORT, () => {
        console.log(`🚗 Vehicle Dealership API running on port ${PORT}`);
        console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
    });
};

startServer();

export default app;
