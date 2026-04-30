import mongoose, { Schema, Document } from 'mongoose';

export interface ICustodyLog extends Document {
    _id: mongoose.Types.ObjectId;
    vehicleId: mongoose.Types.ObjectId;
    fromUserId: mongoose.Types.ObjectId | null;
    toUserId: mongoose.Types.ObjectId;
    reason: string;
    startedAt: Date;
    endedAt?: Date;
    gracePeriodMinutes?: number;
}

const custodyLogSchema = new Schema<ICustodyLog>(
    {
        vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true },
        fromUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        toUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        reason: { type: String, required: true, trim: true },
        startedAt: { type: Date, default: Date.now, required: true },
        endedAt: { type: Date },
        gracePeriodMinutes: { type: Number, min: 0 },
    },
    { timestamps: false }
);

custodyLogSchema.index({ vehicleId: 1, startedAt: -1 });
custodyLogSchema.index({ toUserId: 1 });

export default mongoose.model<ICustodyLog>('CustodyLog', custodyLogSchema);
