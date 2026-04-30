import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { vehicleAPI } from '../services/api';

const AddVehiclePage: React.FC = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [form, setForm] = useState({
        vin: '', make: '', model: '', year: new Date().getFullYear(),
        bodyStyle: 'sedan', engineType: 'gasoline', mileage: 0,
        color: '', transmission: 'automatic', batteryCapacity: '',
        source: 'auction', acquisitionPrice: 0, acquisitionDate: new Date().toISOString().split('T')[0],
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const data: any = { ...form, year: Number(form.year), mileage: Number(form.mileage), acquisitionPrice: Number(form.acquisitionPrice) };
            if (form.engineType === 'electric' && form.batteryCapacity) {
                data.batteryCapacity = Number(form.batteryCapacity);
            }
            const res = await vehicleAPI.create(data);
            navigate(`/vehicles/${res.data.vehicle._id}`);
        } catch (err: any) {
            setError(err.response?.data?.error || err.response?.data?.details?.[0]?.message || 'Failed to create vehicle');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/')} style={{ marginBottom: '20px' }}>
                ← Back to Inventory
            </button>

            <h1 className="page-title" style={{ marginBottom: '24px' }}>Add New Vehicle</h1>

            {error && <div className="error-alert">{error}</div>}

            <div className="card">
                <form onSubmit={handleSubmit}>
                    <h3 className="card-title" style={{ marginBottom: '20px' }}>Vehicle Identification</h3>
                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label">VIN *</label>
                            <input className="form-input" name="vin" value={form.vin} onChange={handleChange} required placeholder="e.g., 1HGCM82633A004352" maxLength={17} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Color *</label>
                            <input className="form-input" name="color" value={form.color} onChange={handleChange} required placeholder="e.g., Silver" />
                        </div>
                    </div>

                    <div className="form-row-3">
                        <div className="form-group">
                            <label className="form-label">Make *</label>
                            <input className="form-input" name="make" value={form.make} onChange={handleChange} required placeholder="e.g., Honda" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Model *</label>
                            <input className="form-input" name="model" value={form.model} onChange={handleChange} required placeholder="e.g., Accord" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Year *</label>
                            <input className="form-input" name="year" type="number" value={form.year} onChange={handleChange} required min={1900} max={2030} />
                        </div>
                    </div>

                    <h3 className="card-title" style={{ margin: '24px 0 20px' }}>Vehicle Specs</h3>
                    <div className="form-row-3">
                        <div className="form-group">
                            <label className="form-label">Body Style *</label>
                            <select className="form-select" name="bodyStyle" value={form.bodyStyle} onChange={handleChange}>
                                <option value="sedan">Sedan</option>
                                <option value="suv">SUV</option>
                                <option value="truck">Truck</option>
                                <option value="hatchback">Hatchback</option>
                                <option value="coupe">Coupe</option>
                                <option value="van">Van</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Engine Type *</label>
                            <select className="form-select" name="engineType" value={form.engineType} onChange={handleChange}>
                                <option value="gasoline">Gasoline</option>
                                <option value="diesel">Diesel</option>
                                <option value="electric">Electric</option>
                                <option value="hybrid">Hybrid</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Transmission *</label>
                            <select className="form-select" name="transmission" value={form.transmission} onChange={handleChange}>
                                <option value="automatic">Automatic</option>
                                <option value="manual">Manual</option>
                                <option value="cvt">CVT</option>
                            </select>
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label">Mileage *</label>
                            <input className="form-input" name="mileage" type="number" value={form.mileage} onChange={handleChange} required min={0} />
                        </div>
                        {form.engineType === 'electric' && (
                            <div className="form-group">
                                <label className="form-label">Battery Capacity (kWh) *</label>
                                <input className="form-input" name="batteryCapacity" type="number" value={form.batteryCapacity} onChange={handleChange} required min={0} placeholder="e.g., 75" />
                            </div>
                        )}
                    </div>

                    <h3 className="card-title" style={{ margin: '24px 0 20px' }}>Acquisition Info</h3>
                    <div className="form-row-3">
                        <div className="form-group">
                            <label className="form-label">Source *</label>
                            <select className="form-select" name="source" value={form.source} onChange={handleChange}>
                                <option value="auction">Auction</option>
                                <option value="trade-in">Trade-in</option>
                                <option value="private-seller">Private Seller</option>
                                <option value="wholesale">Wholesale</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Acquisition Price ($) *</label>
                            <input className="form-input" name="acquisitionPrice" type="number" value={form.acquisitionPrice} onChange={handleChange} required min={0} step="0.01" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Acquisition Date *</label>
                            <input className="form-input" name="acquisitionDate" type="date" value={form.acquisitionDate} onChange={handleChange} required />
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '12px', marginTop: '32px' }}>
                        <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
                            {loading ? 'Creating...' : '+ Add Vehicle'}
                        </button>
                        <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate('/')}>Cancel</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddVehiclePage;
