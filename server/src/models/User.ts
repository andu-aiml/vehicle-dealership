import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'lot_helper' | 'sales_agent' | 'supervisor';

export interface IUser extends Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    email: string;
    password: string;
    role: UserRole;
    createdAt: Date;
    updatedAt: Date;
}

const userSchema = new Schema<IUser>(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        password: { type: String, required: true, minlength: 6 },
        role: {
            type: String,
            enum: ['lot_helper', 'sales_agent', 'supervisor'],
            required: true,
            default: 'lot_helper',
        },
    },
    { timestamps: true }
);

userSchema.index({ email: 1 });
userSchema.index({ role: 1 });

export default mongoose.model<IUser>('User', userSchema);
