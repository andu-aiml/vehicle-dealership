import mongoose, { Schema, Document } from 'mongoose';

export interface ICustomer extends Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    phone: string;
    email: string;
    createdAt: Date;
    updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
    {
        name: { type: String, required: true, trim: true },
        phone: { type: String, required: true, trim: true },
        email: { type: String, required: true, lowercase: true, trim: true },
    },
    { timestamps: true }
);

customerSchema.index({ email: 1 });
customerSchema.index({ name: 'text', email: 'text' });

export default mongoose.model<ICustomer>('Customer', customerSchema);
