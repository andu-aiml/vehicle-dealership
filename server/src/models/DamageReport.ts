import mongoose, { Schema, Document } from 'mongoose';

export type DamageSeverity = 'minor' | 'moderate' | 'major' | 'severe';
export type DamageStatus = 'open' | 'assessed' | 'in-repair' | 'repaired' | 'accepted-as-is' | 'written-off';
export type DamageLocation =
    | 'front-bumper' | 'rear-bumper' | 'hood' | 'trunk'
    | 'roof' | 'front-left-door' | 'front-right-door'
    | 'rear-left-door' | 'rear-right-door'
    | 'front-left-fender' | 'front-right-fender'
    | 'rear-left-quarter' | 'rear-right-quarter'
    | 'windshield' | 'rear-window'
    | 'left-mirror' | 'right-mirror'
    | 'front-left-wheel' | 'front-right-wheel'
    | 'rear-left-wheel' | 'rear-right-wheel'
    | 'interior-dashboard' | 'interior-seats' | 'interior-console'
    | 'undercarriage' | 'engine-bay' | 'other';

export type CostAttribution = 'source-chargeback' | 'dealership-cost';

export interface IDamageReport extends Document {
    _id: mongoose.Types.ObjectId;
    vehicleId: mongoose.Types.ObjectId;
    location: DamageLocation;
    severity: DamageSeverity;
    description: string;
    photos: string[];
    status: DamageStatus;
    discoveredAt: Date;
    occurredAt?: Date;
    reporterId: mongoose.Types.ObjectId;
    attribution: CostAttribution;
    estimatedCost?: number;
    actualCost?: number;
    sourceChargebackAmount?: number;
    createdAt: Date;
    updatedAt: Date;
}

const damageReportSchema = new Schema<IDamageReport>(
    {
        vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true },
        location: {
            type: String,
            enum: [
                'front-bumper', 'rear-bumper', 'hood', 'trunk',
                'roof', 'front-left-door', 'front-right-door',
                'rear-left-door', 'rear-right-door',
                'front-left-fender', 'front-right-fender',
                'rear-left-quarter', 'rear-right-quarter',
                'windshield', 'rear-window',
                'left-mirror', 'right-mirror',
                'front-left-wheel', 'front-right-wheel',
                'rear-left-wheel', 'rear-right-wheel',
                'interior-dashboard', 'interior-seats', 'interior-console',
                'undercarriage', 'engine-bay', 'other',
            ],
            required: true,
        },
        severity: {
            type: String,
            enum: ['minor', 'moderate', 'major', 'severe'],
            required: true,
        },
        description: { type: String, required: true, trim: true },
        photos: [{ type: String }],
        status: {
            type: String,
            enum: ['open', 'assessed', 'in-repair', 'repaired', 'accepted-as-is', 'written-off'],
            default: 'open',
            required: true,
        },
        discoveredAt: { type: Date, required: true, default: Date.now },
        occurredAt: { type: Date },
        reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        attribution: {
            type: String,
            enum: ['source-chargeback', 'dealership-cost'],
            required: true,
        },
        estimatedCost: { type: Number, min: 0 },
        actualCost: { type: Number, min: 0 },
        sourceChargebackAmount: { type: Number, min: 0 },
    },
    { timestamps: true }
);

damageReportSchema.index({ vehicleId: 1 });
damageReportSchema.index({ status: 1 });
damageReportSchema.index({ severity: 1 });
damageReportSchema.index({ discoveredAt: -1 });

export default mongoose.model<IDamageReport>('DamageReport', damageReportSchema);
