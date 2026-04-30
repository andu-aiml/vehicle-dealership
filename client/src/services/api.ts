import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
    baseURL: API_BASE,
    headers: { 'Content-Type': 'application/json' },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle auth errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

// Auth
export const authAPI = {
    register: (data: any) => api.post('/auth/register', data),
    login: (data: any) => api.post('/auth/login', data),
    me: () => api.get('/auth/me'),
    getUsers: () => api.get('/auth/users'),
};

// Vehicles
export const vehicleAPI = {
    list: (params?: any) => api.get('/vehicles', { params }),
    get: (id: string) => api.get(`/vehicles/${id}`),
    create: (data: any) => api.post('/vehicles', data),
    update: (id: string, data: any) => api.patch(`/vehicles/${id}`, data),
    updateStatus: (id: string, data: any) => api.patch(`/vehicles/${id}/status`, data),
    uploadPhotos: (id: string, formData: FormData) =>
        api.post(`/vehicles/${id}/photos`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }),
    getHistory: (id: string) => api.get(`/vehicles/${id}/history`),
    handoff: (id: string, data: any) => api.post(`/vehicles/${id}/handoff`, data),
    reserve: (id: string, data: any) => api.post(`/vehicles/${id}/reserve`, data),
    sell: (id: string, data: any) => api.post(`/vehicles/${id}/sell`, data),
    handover: (id: string, data?: any) => api.post(`/vehicles/${id}/handover`, data || {}),
};

// Damage
export const damageAPI = {
    create: (vehicleId: string, formData: FormData) =>
        api.post(`/vehicles/${vehicleId}/damage`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }),
    update: (id: string, data: any) => api.patch(`/damage/${id}`, data),
    investigate: (vehicleId: string, damageId: string) =>
        api.get(`/vehicles/${vehicleId}/damage-investigation/${damageId}`),
};

// AI
export const aiAPI = {
    describeListing: (data: any) => api.post('/ai/describe-listing', data),
    damageFromPhoto: (formData: FormData) =>
        api.post('/ai/damage-from-photo', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }),
};

// Reports
export const reportAPI = {
    timeToSale: () => api.get('/reports/time-to-sale'),
    damageCost: () => api.get('/reports/damage-cost'),
    inventorySummary: () => api.get('/reports/inventory-summary'),
};

export default api;
