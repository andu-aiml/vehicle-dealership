export interface User {
    id: string;
    name: string;
    email: string;
    role: 'lot_helper' | 'sales_agent' | 'supervisor';
}

export interface Vehicle {
    _id: string;
    vin: string;
    make: string;
    model: string;
    year: number;
    bodyStyle: string;
    engineType: string;
    mileage: number;
    color: string;
    transmission: string;
    batteryCapacity?: number;
    source: string;
    acquisitionPrice: number;
    acquisitionDate: string;
    listPrice?: number;
    status: string;
    currentHolderId?: User | string | null;
    photos: string[];
    createdAt: string;
    updatedAt: string;
}

export interface DamageReport {
    _id: string;
    vehicleId: string;
    location: string;
    severity: string;
    description: string;
    photos: string[];
    status: string;
    discoveredAt: string;
    occurredAt?: string;
    reporterId: User | string;
    attribution: string;
    estimatedCost?: number;
    actualCost?: number;
    sourceChargebackAmount?: number;
    createdAt: string;
    updatedAt: string;
}

export interface StatusHistory {
    _id: string;
    vehicleId: string;
    fromStatus: string | null;
    toStatus: string;
    changedBy: User | string;
    note?: string;
    changedAt: string;
}

export interface CustodyLog {
    _id: string;
    vehicleId: string;
    fromUserId: User | string | null;
    toUserId: User | string;
    reason: string;
    startedAt: string;
    endedAt?: string;
    gracePeriodMinutes?: number;
}

export interface Customer {
    _id: string;
    name: string;
    phone: string;
    email: string;
}

export interface Reservation {
    _id: string;
    vehicleId: string;
    customerId: Customer | string;
    salesAgentId: User | string;
    status: string;
    reservedAt: string;
    expiresAt: string;
    notes?: string;
}

export interface Sale {
    _id: string;
    vehicleId: string;
    customerId: Customer | string;
    salesAgentId: User | string;
    finalPrice: number;
    tradeInVehicle?: string;
    tradeInValue?: number;
    soldAt: string;
    handedOverAt?: string;
}

export interface TimelineEvent {
    type: 'status_change' | 'custody_transfer' | 'damage_report' | 'reservation' | 'sale';
    date: string;
    data: any;
}

export interface PaginationInfo {
    page: number;
    limit: number;
    total: number;
    pages: number;
}
