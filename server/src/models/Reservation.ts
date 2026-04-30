import mongoose, { Schema, Document } from 'mongoose';

export type ReservationStatus = 'active' | 'expired' | 'converted' | 'cancelled';

export interface IReservation extends Document {
    _id: mongoose.Types.ObjectId;
    vehicleId: mongoose.Types.ObjectId;
    customerId: mongoose.Types.ObjectId;
    salesAgentId: mongoose.Types.ObjectId;
    status: ReservationStatus;
    reservedAt: Date;
    expiresAt: Date;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

const reservationSchema = new Schema<IReservation>(
    {
        vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true },
        customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
        salesAgentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        status: {
            type: String,
            enum: ['active', 'expired', 'converted', 'cancelled'],
            default: 'active',
            required: true,
        },
        reservedAt: { type: Date, default: Date.now, required: true },
        expiresAt: {
            type: Date,
            required: true,
            default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
        notes: { type: String, trim: true },
    },
    { timestamps: true }
);

reservationSchema.index({ vehicleId: 1 });
reservationSchema.index({ status: 1 });
reservationSchema.index({ expiresAt: 1 });

export default mongoose.model<IReservation>('Reservation', reservationSchema);
