import mongoose, { Schema, Document } from 'mongoose';

export interface ISale extends Document {
    _id: mongoose.Types.ObjectId;
    vehicleId: mongoose.Types.ObjectId;
    customerId: mongoose.Types.ObjectId;
    salesAgentId: mongoose.Types.ObjectId;
    reservationId?: mongoose.Types.ObjectId;
    finalPrice: number;
    tradeInVehicle?: string;
    tradeInValue?: number;
    soldAt: Date;
    handedOverAt?: Date;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

const saleSchema = new Schema<ISale>(
    {
        vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true },
        customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
        salesAgentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        reservationId: { type: Schema.Types.ObjectId, ref: 'Reservation' },
        finalPrice: { type: Number, required: true, min: 0 },
        tradeInVehicle: { type: String, trim: true },
        tradeInValue: { type: Number, min: 0 },
        soldAt: { type: Date, default: Date.now, required: true },
        handedOverAt: { type: Date },
        notes: { type: String, trim: true },
    },
    { timestamps: true }
);

saleSchema.index({ vehicleId: 1 });
saleSchema.index({ salesAgentId: 1 });
saleSchema.index({ soldAt: -1 });

export default mongoose.model<ISale>('Sale', saleSchema);
