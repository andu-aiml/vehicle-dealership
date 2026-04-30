import { VehicleStatus } from '../models/Vehicle';
import { UserRole } from '../models/User';

// Valid state transitions
const VALID_TRANSITIONS: Record<VehicleStatus, VehicleStatus[]> = {
    'acquired': ['inspecting'],
    'inspecting': ['reconditioning', 'lot-ready'],
    'reconditioning': ['lot-ready'],
    'lot-ready': ['listed'],
    'listed': ['reserved'],
    'reserved': ['sold', 'listed'], // listed via auto-expire or manual cancel
    'sold': ['handed-over'],
    'handed-over': [],
};

// Roles allowed to perform transitions
const TRANSITION_ROLES: Record<string, UserRole[]> = {
    'acquired->inspecting': ['lot_helper', 'supervisor'],
    'inspecting->reconditioning': ['lot_helper', 'supervisor'],
    'inspecting->lot-ready': ['lot_helper', 'supervisor'],
    'reconditioning->lot-ready': ['lot_helper', 'supervisor'],
    'lot-ready->listed': ['sales_agent', 'supervisor'],
    'listed->reserved': ['sales_agent', 'supervisor'],
    'reserved->sold': ['sales_agent', 'supervisor'],
    'reserved->listed': ['sales_agent', 'supervisor'],
    'sold->handed-over': ['sales_agent', 'supervisor'],
};

const STATUS_ORDER: VehicleStatus[] = [
    'acquired', 'inspecting', 'reconditioning', 'lot-ready',
    'listed', 'reserved', 'sold', 'handed-over',
];

export const isValidTransition = (from: VehicleStatus, to: VehicleStatus): boolean => {
    return VALID_TRANSITIONS[from]?.includes(to) ?? false;
};

export const canPerformTransition = (
    from: VehicleStatus,
    to: VehicleStatus,
    role: UserRole
): boolean => {
    if (role === 'supervisor') return true;
    const key = `${from}->${to}`;
    const allowedRoles = TRANSITION_ROLES[key];
    return allowedRoles?.includes(role) ?? false;
};

export const isPostLotReady = (status: VehicleStatus): boolean => {
    const lotReadyIndex = STATUS_ORDER.indexOf('lot-ready');
    const currentIndex = STATUS_ORDER.indexOf(status);
    return currentIndex >= lotReadyIndex;
};

export const getValidTransitions = (currentStatus: VehicleStatus): VehicleStatus[] => {
    return VALID_TRANSITIONS[currentStatus] || [];
};

export { VALID_TRANSITIONS, STATUS_ORDER };
