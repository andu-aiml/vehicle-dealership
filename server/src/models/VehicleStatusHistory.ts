import mongoose, { Schema, Document } from 'mongoose';
import { VehicleStatus } from './Vehicle';

export interface IVehicleStatusHistory extends Document {
    vehicleId: mongoose.Types.ObjectId;
    fromStatus: VehicleStatus | null;
    toStatus: VehicleStatus;
    changedBy: mongoose.Types.ObjectId;
    note?: string;
    changedAt: Date;
}

const vehicleStatusHistorySchema = new Schema<IVehicleStatusHistory>(
    {
        vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true },
        fromStatus: {
            type: String,
            enum: ['acquired', 'inspecting', 'reconditioning', 'lot-ready', 'listed', 'reserved', 'sold', 'handed-over', null],
            default: null,
        },
        toStatus: {
            type: String,
            enum: ['acquired', 'inspecting', 'reconditioning', 'lot-ready', 'listed', 'reserved', 'sold', 'handed-over'],
            required: true,
        },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        note: { type: String, trim: true },
        changedAt: { type: Date, default: Date.now, required: true },
    },
    { timestamps: false }
);

vehicleStatusHistorySchema.index({ vehicleId: 1, changedAt: -1 });

export default mongoose.model<IVehicleStatusHistory>(
    'VehicleStatusHistory',
    vehicleStatusHistorySchema
);
