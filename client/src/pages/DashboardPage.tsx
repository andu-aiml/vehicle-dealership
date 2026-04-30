import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { vehicleAPI, reportAPI } from '../services/api';
import { Vehicle, PaginationInfo } from '../types';
import { useAuth } from '../context/AuthContext';

const statusOptions = ['', 'acquired', 'inspecting', 'reconditioning', 'lot-ready', 'listed', 'reserved', 'sold', 'handed-over'];
const bodyStyleOptions = ['', 'sedan', 'suv', 'truck', 'hatchback', 'coupe', 'van'];
const engineTypeOptions = ['', 'gasoline', 'diesel', 'electric', 'hybrid'];
const sortOptions = [
    { value: 'createdAt', label: 'Newest Acquired' },
    { value: 'listPrice', label: 'List Price' },
    { value: 'mileage', label: 'Mileage' },
    { value: 'year', label: 'Year' },
];

const DashboardPage: React.FC = () => {
    const [vehicles, setVehicles] = useState<Vehicle[]>([]);
    const [pagination, setPagination] = useState<PaginationInfo>({ page: 1, limit: 20, total: 0, pages: 0 });
    const [loading, setLoading] = useState(true);
    const [summary, setSummary] = useState<any>(null);
    const [filters, setFilters] = useState({
        search: '', status: '', bodyStyle: '', engineType: '',
        yearMin: '', yearMax: '', priceMin: '', priceMax: '',
        sort: 'createdAt', order: 'desc', page: '1',
    });
    const navigate = useNavigate();
    const { user } = useAuth();

    const fetchVehicles = useCallback(async () => {
        setLoading(true);
        try {
            const params: any = {};
            Object.entries(filters).forEach(([key, val]) => { if (val) params[key] = val; });
            const res = await vehicleAPI.list(params);
            setVehicles(res.data.vehicles);
            setPagination(res.data.pagination);
        } catch (error) {
            console.error('Failed to fetch vehicles:', error);
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => { fetchVehicles(); }, [fetchVehicles]);

    useEffect(() => {
        reportAPI.inventorySummary().then(res => setSummary(res.data)).catch(() => { });
    }, []);

    const updateFilter = (key: string, value: string) => {
        setFilters(prev => ({ ...prev, [key]: value, page: '1' }));
    };

    const goToPage = (page: number) => {
        setFilters(prev => ({ ...prev, page: String(page) }));
    };

    const getStatusBadge = (status: string) => (
        <span className={`badge badge-${status}`}>{status.replace('-', ' ')}</span>
    );

    const formatPrice = (price?: number) =>
        price ? `$${price.toLocaleString()}` : '—';

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const daysOnLot = (date: string) => {
        const days = Math.floor((Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24));
        return `${days}d`;
    };

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Inventory</h1>
                    <p className="page-subtitle">Manage your vehicle inventory</p>
                </div>
                {(user?.role === 'lot_helper' || user?.role === 'supervisor') && (
                    <button className="btn btn-primary" onClick={() => navigate('/vehicles/add')}>
                        + Add Vehicle
                    </button>
                )}
            </div>

            {summary && (
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-label">Total Vehicles</div>
                        <div className="stat-value stat-accent">{summary.totalVehicles}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-label">Listed</div>
                        <div className="stat-value stat-success">{summary.byStatus?.listed || 0}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-label">Reserved</div>
                        <div className="stat-value stat-warning">{summary.byStatus?.reserved || 0}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-label">Open Damage</div>
                        <div className="stat-value stat-danger">{summary.openDamageReports}</div>
                    </div>
                </div>
            )}

            <div className="filters-bar">
                <input
                    className="search-input"
                    placeholder="Search VIN, make, model..."
                    value={filters.search}
                    onChange={(e) => updateFilter('search', e.target.value)}
                />
                <div className="filter-group">
                    <span className="filter-label">Status</span>
                    <select className="filter-input" value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
                        {statusOptions.map(s => <option key={s} value={s}>{s || 'All'}</option>)}
                    </select>
                </div>
                <div className="filter-group">
                    <span className="filter-label">Body Style</span>
                    <select className="filter-input" value={filters.bodyStyle} onChange={(e) => updateFilter('bodyStyle', e.target.value)}>
                        {bodyStyleOptions.map(s => <option key={s} value={s}>{s || 'All'}</option>)}
                    </select>
                </div>
                <div className="filter-group">
                    <span className="filter-label">Engine</span>
                    <select className="filter-input" value={filters.engineType} onChange={(e) => updateFilter('engineType', e.target.value)}>
                        {engineTypeOptions.map(s => <option key={s} value={s}>{s || 'All'}</option>)}
                    </select>
                </div>
                <div className="filter-group">
                    <span className="filter-label">Sort By</span>
                    <select className="filter-input" value={filters.sort} onChange={(e) => updateFilter('sort', e.target.value)}>
                        {sortOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                </div>
                <div className="filter-group">
                    <span className="filter-label">Order</span>
                    <select className="filter-input" value={filters.order} onChange={(e) => updateFilter('order', e.target.value)}>
                        <option value="desc">Desc</option>
                        <option value="asc">Asc</option>
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="loading"><div className="spinner" /><span>Loading vehicles...</span></div>
            ) : vehicles.length === 0 ? (
                <div className="empty-state"><p>No vehicles found matching your criteria.</p></div>
            ) : (
                <>
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Vehicle</th>
                                    <th>VIN</th>
                                    <th>Year</th>
                                    <th>Type</th>
                                    <th>Mileage</th>
                                    <th>Status</th>
                                    <th>List Price</th>
                                    <th>Days on Lot</th>
                                    <th>Holder</th>
                                </tr>
                            </thead>
                            <tbody>
                                {vehicles.map((v) => (
                                    <tr key={v._id} onClick={() => navigate(`/vehicles/${v._id}`)}>
                                        <td>
                                            <strong>{v.make} {v.model}</strong>
                                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{v.color} • {v.bodyStyle}</div>
                                        </td>
                                        <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>{v.vin}</td>
                                        <td>{v.year}</td>
                                        <td>{v.engineType}</td>
                                        <td>{v.mileage.toLocaleString()}</td>
                                        <td>{getStatusBadge(v.status)}</td>
                                        <td>{formatPrice(v.listPrice)}</td>
                                        <td>{daysOnLot(v.acquisitionDate)}</td>
                                        <td style={{ fontSize: '13px' }}>
                                            {v.currentHolderId && typeof v.currentHolderId === 'object'
                                                ? (v.currentHolderId as any).name
                                                : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="pagination">
                        <button className="pagination-btn" disabled={pagination.page <= 1} onClick={() => goToPage(pagination.page - 1)}>
                            ← Prev
                        </button>
                        <span className="pagination-info">
                            Page {pagination.page} of {pagination.pages} ({pagination.total} vehicles)
                        </span>
                        <button className="pagination-btn" disabled={pagination.page >= pagination.pages} onClick={() => goToPage(pagination.page + 1)}>
                            Next →
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

export default DashboardPage;
