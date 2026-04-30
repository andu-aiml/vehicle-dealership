import mongoose, { Schema } from 'mongoose';

export type VehicleStatus =
    | 'acquired'
    | 'inspecting'
    | 'reconditioning'
    | 'lot-ready'
    | 'listed'
    | 'reserved'
    | 'sold'
    | 'handed-over';

export type BodyStyle = 'sedan' | 'suv' | 'truck' | 'hatchback' | 'coupe' | 'van';
export type EngineType = 'gasoline' | 'diesel' | 'electric' | 'hybrid';
export type TransmissionType = 'automatic' | 'manual' | 'cvt';
export type AcquisitionSource = 'auction' | 'trade-in' | 'private-seller' | 'wholesale';

export interface IVehicleFields {
    vin: string;
    make: string;
    model: string;
    year: number;
    bodyStyle: BodyStyle;
    engineType: EngineType;
    mileage: number;
    color: string;
    transmission: TransmissionType;
    batteryCapacity?: number;
    source: AcquisitionSource;
    acquisitionPrice: number;
    acquisitionDate: Date;
    listPrice?: number;
    status: VehicleStatus;
    currentHolderId?: mongoose.Types.ObjectId;
    photos: string[];
    createdAt: Date;
    updatedAt: Date;
}

export type IVehicle = IVehicleFields & mongoose.Document;

const vehicleSchema = new Schema(
    {
        vin: { type: String, required: true, unique: true, uppercase: true, trim: true },
        make: { type: String, required: true, trim: true },
        model: { type: String, required: true, trim: true },
        year: { type: Number, required: true, min: 1900, max: 2030 },
        bodyStyle: {
            type: String,
            enum: ['sedan', 'suv', 'truck', 'hatchback', 'coupe', 'van'],
            required: true,
        },
        engineType: {
            type: String,
            enum: ['gasoline', 'diesel', 'electric', 'hybrid'],
            required: true,
        },
        mileage: { type: Number, required: true, min: 0 },
        color: { type: String, required: true, trim: true },
        transmission: {
            type: String,
            enum: ['automatic', 'manual', 'cvt'],
            required: true,
        },
        batteryCapacity: { type: Number, min: 0 },
        source: {
            type: String,
            enum: ['auction', 'trade-in', 'private-seller', 'wholesale'],
            required: true,
        },
        acquisitionPrice: { type: Number, required: true, min: 0 },
        acquisitionDate: { type: Date, required: true, default: Date.now },
        listPrice: { type: Number, min: 0 },
        status: {
            type: String,
            enum: ['acquired', 'inspecting', 'reconditioning', 'lot-ready', 'listed', 'reserved', 'sold', 'handed-over'],
            default: 'acquired',
            required: true,
        },
        currentHolderId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        photos: [{ type: String }],
    },
    { timestamps: true }
);

// Indexes for hot queries
vehicleSchema.index({ status: 1 });
vehicleSchema.index({ make: 1, model: 1 });
vehicleSchema.index({ year: 1 });
vehicleSchema.index({ listPrice: 1 });
vehicleSchema.index({ bodyStyle: 1 });
vehicleSchema.index({ engineType: 1 });
vehicleSchema.index({ vin: 1 });
vehicleSchema.index({ '$**': 'text' });

export default mongoose.model<IVehicle>('Vehicle', vehicleSchema);
