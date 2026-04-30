import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { vehicleAPI, damageAPI, aiAPI, authAPI } from '../services/api';
import { Vehicle, DamageReport, TimelineEvent, User } from '../types';
import { useAuth } from '../context/AuthContext';

const DAMAGE_LOCATIONS = [
    'front-bumper', 'rear-bumper', 'hood', 'trunk', 'roof',
    'front-left-door', 'front-right-door', 'rear-left-door', 'rear-right-door',
    'front-left-fender', 'front-right-fender', 'rear-left-quarter', 'rear-right-quarter',
    'windshield', 'rear-window', 'left-mirror', 'right-mirror',
    'front-left-wheel', 'front-right-wheel', 'rear-left-wheel', 'rear-right-wheel',
    'interior-dashboard', 'interior-seats', 'interior-console',
    'undercarriage', 'engine-bay', 'other',
];

const VALID_TRANSITIONS: Record<string, string[]> = {
    'acquired': ['inspecting'],
    'inspecting': ['reconditioning', 'lot-ready'],
    'reconditioning': ['lot-ready'],
    'lot-ready': ['listed'],
    'listed': ['reserved'],
    'reserved': ['sold', 'listed'],
    'sold': ['handed-over'],
    'handed-over': [],
};

const VehicleDetailPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [vehicle, setVehicle] = useState<Vehicle | null>(null);
    const [damageReports, setDamageReports] = useState<DamageReport[]>([]);
    const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('info');
    const [users, setUsers] = useState<User[]>([]);

    // Modals
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [showDamageModal, setShowDamageModal] = useState(false);
    const [showHandoffModal, setShowHandoffModal] = useState(false);
    const [showReserveModal, setShowReserveModal] = useState(false);
    const [showSellModal, setShowSellModal] = useState(false);
    const [showInvestigation, setShowInvestigation] = useState<string | null>(null);
    const [investigationData, setInvestigationData] = useState<any>(null);

    // Forms
    const [statusForm, setStatusForm] = useState({ status: '', note: '' });
    const [damageForm, setDamageForm] = useState({ location: '', severity: 'minor', description: '', photos: null as FileList | null });
    const [handoffForm, setHandoffForm] = useState({ toUserId: '', reason: '', isTestDrive: false });
    const [reserveForm, setReserveForm] = useState({ customerName: '', customerPhone: '', customerEmail: '', notes: '' });
    const [sellForm, setSellForm] = useState({ finalPrice: '', customerName: '', customerPhone: '', customerEmail: '', tradeInVehicle: '', tradeInValue: '' });
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState('');
    const [aiDescription, setAiDescription] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [photoFiles, setPhotoFiles] = useState<FileList | null>(null);
    const [uploadingPhotos, setUploadingPhotos] = useState(false);

    const fetchVehicle = async () => {
        try {
            const [detailRes, historyRes] = await Promise.all([
                vehicleAPI.get(id!),
                vehicleAPI.getHistory(id!),
            ]);
            setVehicle(detailRes.data.vehicle);
            setDamageReports(detailRes.data.damageReports);
            setTimeline(historyRes.data.timeline);
        } catch {
            navigate('/');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchVehicle();
        authAPI.getUsers().then(res => setUsers(res.data.users)).catch(() => { });
    }, [id]);

    const handleStatusChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setActionLoading(true);
        setError('');
        try {
            await vehicleAPI.updateStatus(id!, statusForm);
            setShowStatusModal(false);
            setStatusForm({ status: '', note: '' });
            await fetchVehicle();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to update status');
        } finally {
            setActionLoading(false);
        }
    };

    const handleDamageReport = async (e: React.FormEvent) => {
        e.preventDefault();
        setActionLoading(true);
        setError('');
        try {
            const formData = new FormData();
            formData.append('location', damageForm.location);
            formData.append('severity', damageForm.severity);
            formData.append('description', damageForm.description);
            if (damageForm.photos) {
                Array.from(damageForm.photos).forEach(f => formData.append('photos', f));
            }
            await damageAPI.create(id!, formData);
            setShowDamageModal(false);
            setDamageForm({ location: '', severity: 'minor', description: '', photos: null });
            await fetchVehicle();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to create damage report');
        } finally {
            setActionLoading(false);
        }
    };

    const handleHandoff = async (e: React.FormEvent) => {
        e.preventDefault();
        setActionLoading(true);
        setError('');
        try {
            await vehicleAPI.handoff(id!, handoffForm);
            setShowHandoffModal(false);
            setHandoffForm({ toUserId: '', reason: '', isTestDrive: false });
            await fetchVehicle();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to transfer custody');
        } finally {
            setActionLoading(false);
        }
    };

    const handleReserve = async (e: React.FormEvent) => {
        e.preventDefault();
        setActionLoading(true);
        setError('');
        try {
            await vehicleAPI.reserve(id!, reserveForm);
            setShowReserveModal(false);
            await fetchVehicle();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to reserve vehicle');
        } finally {
            setActionLoading(false);
        }
    };

    const handleSell = async (e: React.FormEvent) => {
        e.preventDefault();
        setActionLoading(true);
        setError('');
        try {
            await vehicleAPI.sell(id!, { ...sellForm, finalPrice: parseFloat(sellForm.finalPrice), tradeInValue: sellForm.tradeInValue ? parseFloat(sellForm.tradeInValue) : undefined });
            setShowSellModal(false);
            await fetchVehicle();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to process sale');
        } finally {
            setActionLoading(false);
        }
    };

    const handleHandover = async () => {
        setActionLoading(true);
        try {
            await vehicleAPI.handover(id!);
            await fetchVehicle();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to hand over');
        } finally {
            setActionLoading(false);
        }
    };

    const handleInvestigation = async (damageId: string) => {
        try {
            const res = await damageAPI.investigate(id!, damageId);
            setInvestigationData(res.data);
            setShowInvestigation(damageId);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to investigate');
        }
    };

    const handleGenerateAI = async () => {
        setAiLoading(true);
        try {
            const res = await aiAPI.describeListing({ vehicleId: id });
            setAiDescription(res.data.suggestion?.description);
        } catch (err: any) {
            setAiDescription('AI service unavailable. Please write the description manually.');
        } finally {
            setAiLoading(false);
        }
    };

    const handleAIDamageTriage = async () => {
        if (!damageForm.photos || damageForm.photos.length === 0) {
            setError('Please select a photo first to analyze');
            return;
        }

        setAiLoading(true);
        try {
            const formData = new FormData();
            formData.append('photo', damageForm.photos[0]);

            const res = await aiAPI.damageFromPhoto(formData);

            setDamageForm(prev => ({
                ...prev,
                location: res.data.suggestion?.location || prev.location,
                severity: res.data.suggestion?.severity || prev.severity,
                description: res.data.suggestion?.description || prev.description
            }));
        } catch (err: any) {
            setDamageForm(prev => ({
                ...prev,
                description: prev.description ? prev.description + '\n(AI service unavailable. Please fill manually.)' : '(AI service unavailable. Please enter details manually.)'
            }));
        } finally {
            setAiLoading(false);
        }
    };

    const handlePhotoUpload = async () => {
        if (!photoFiles || photoFiles.length === 0) return;
        setUploadingPhotos(true);
        try {
            const formData = new FormData();
            Array.from(photoFiles).forEach(f => formData.append('photos', f));
            await vehicleAPI.uploadPhotos(id!, formData);
            setPhotoFiles(null);
            await fetchVehicle();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to upload photos');
        } finally {
            setUploadingPhotos(false);
        }
    };

    const handleUpdateDamageStatus = async (damageId: string, newStatus: string) => {
        try {
            await damageAPI.update(damageId, { status: newStatus });
            await fetchVehicle();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to update damage');
        }
    };

    const formatDate = (d: string) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const formatPrice = (p?: number) => p ? `$${p.toLocaleString()}` : '—';

    if (loading) return <div className="loading"><div className="spinner" /><span>Loading vehicle...</span></div>;
    if (!vehicle) return <div className="empty-state"><p>Vehicle not found</p></div>;

    const validTransitions = VALID_TRANSITIONS[vehicle.status] || [];

    return (
        <div>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/')} style={{ marginBottom: '20px' }}>
                ← Back to Inventory
            </button>

            {error && <div className="error-alert">{error} <button onClick={() => setError('')} style={{ float: 'right', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>✕</button></div>}

            <div className="detail-header">
                <div>
                    <h1 className="detail-title">{vehicle.year} {vehicle.make} {vehicle.model}</h1>
                    <div className="detail-vin">VIN: {vehicle.vin}</div>
                    <div style={{ marginTop: '8px' }}>
                        <span className={`badge badge-${vehicle.status}`} style={{ fontSize: '13px', padding: '6px 14px' }}>{vehicle.status.replace('-', ' ')}</span>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {validTransitions.length > 0 && (
                        <button className="btn btn-primary btn-sm" onClick={() => setShowStatusModal(true)}>Change Status</button>
                    )}
                    {(user?.role === 'lot_helper' || user?.role === 'manager') && (
                        <button className="btn btn-warning btn-sm" onClick={() => setShowDamageModal(true)}>Report Damage</button>
                    )}
                    <button className="btn btn-secondary btn-sm" onClick={() => setShowHandoffModal(true)}>Transfer Custody</button>
                    {vehicle.status === 'listed' && (user?.role === 'sales_agent' || user?.role === 'manager') && (
                        <button className="btn btn-success btn-sm" onClick={() => setShowReserveModal(true)}>Reserve</button>
                    )}
                    {(vehicle.status === 'reserved' || vehicle.status === 'listed') && (user?.role === 'sales_agent' || user?.role === 'manager') && (
                        <button className="btn btn-success btn-sm" onClick={() => setShowSellModal(true)}>Mark Sold</button>
                    )}
                    {vehicle.status === 'sold' && (user?.role === 'sales_agent' || user?.role === 'manager') && (
                        <button className="btn btn-primary btn-sm" onClick={handleHandover} disabled={actionLoading}>Hand Over</button>
                    )}
                </div>
            </div>

            <div className="tabs">
                {['info', 'photos', 'history', 'damage', 'ai'].map(tab => (
                    <button key={tab} className={`tab ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}>
                        {tab === 'info' ? 'Details' : tab === 'ai' ? 'AI Tools' : tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                ))}
            </div>

            {activeTab === 'info' && (
                <div className="card">
                    <div className="detail-grid">
                        <div className="detail-field"><label>Make</label><div className="value">{vehicle.make}</div></div>
                        <div className="detail-field"><label>Model</label><div className="value">{vehicle.model}</div></div>
                        <div className="detail-field"><label>Year</label><div className="value">{vehicle.year}</div></div>
                        <div className="detail-field"><label>Body Style</label><div className="value">{vehicle.bodyStyle}</div></div>
                        <div className="detail-field"><label>Engine Type</label><div className="value">{vehicle.engineType}</div></div>
                        <div className="detail-field"><label>Transmission</label><div className="value">{vehicle.transmission}</div></div>
                        <div className="detail-field"><label>Color</label><div className="value">{vehicle.color}</div></div>
                        <div className="detail-field"><label>Mileage</label><div className="value">{vehicle.mileage.toLocaleString()} mi</div></div>
                        {vehicle.batteryCapacity && <div className="detail-field"><label>Battery Capacity</label><div className="value">{vehicle.batteryCapacity} kWh</div></div>}
                        <div className="detail-field"><label>Source</label><div className="value">{vehicle.source}</div></div>
                        <div className="detail-field"><label>Acquisition Price</label><div className="value">{formatPrice(vehicle.acquisitionPrice)}</div></div>
                        <div className="detail-field"><label>List Price</label><div className="value">{formatPrice(vehicle.listPrice)}</div></div>
                        <div className="detail-field"><label>Acquisition Date</label><div className="value">{formatDate(vehicle.acquisitionDate)}</div></div>
                        <div className="detail-field"><label>Current Holder</label><div className="value">{vehicle.currentHolderId && typeof vehicle.currentHolderId === 'object' ? (vehicle.currentHolderId as any).name : 'None'}</div></div>
                    </div>
                </div>
            )}

            {activeTab === 'photos' && (
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">Photos ({vehicle.photos.length})</h3>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <input type="file" multiple accept="image/*" onChange={(e) => setPhotoFiles(e.target.files)} style={{ fontSize: '13px' }} />
                            <button className="btn btn-primary btn-sm" onClick={handlePhotoUpload} disabled={!photoFiles || uploadingPhotos}>
                                {uploadingPhotos ? 'Uploading...' : 'Upload'}
                            </button>
                        </div>
                    </div>
                    {vehicle.photos.length > 0 ? (
                        <div className="photos-grid">
                            {vehicle.photos.map((url, i) => (
                                <div key={i} className="photo-item">
                                    <img src={url} alt={`Vehicle photo ${i + 1}`} />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="empty-state"><p>No photos uploaded yet</p></div>
                    )}
                </div>
            )}

            {activeTab === 'history' && (
                <div className="card">
                    <h3 className="card-title" style={{ marginBottom: '20px' }}>Vehicle Timeline</h3>
                    {timeline.length > 0 ? (
                        <div className="timeline">
                            {timeline.map((event, i) => (
                                <div key={i} className={`timeline-item ${event.type}`}>
                                    <div className="timeline-date">{formatDate(event.date)}</div>
                                    <div className="timeline-type" style={{ color: event.type === 'status_change' ? 'var(--info)' : event.type === 'damage_report' ? 'var(--danger)' : event.type === 'custody_transfer' ? 'var(--warning)' : event.type === 'sale' ? 'var(--success)' : '#a855f7' }}>
                                        {event.type.replace('_', ' ')}
                                    </div>
                                    <div className="timeline-content">
                                        {event.type === 'status_change' && (
                                            <>{event.data.fromStatus && <span className={`badge badge-${event.data.fromStatus}`} style={{ marginRight: '4px' }}>{event.data.fromStatus}</span>} → <span className={`badge badge-${event.data.toStatus}`}>{event.data.toStatus}</span> {event.data.note && <div style={{ marginTop: '4px', color: 'var(--text-muted)', fontSize: '13px' }}>{event.data.note}</div>}</>
                                        )}
                                        {event.type === 'custody_transfer' && (
                                            <>{event.data.fromUserId?.name || 'System'} → <strong>{event.data.toUserId?.name}</strong> <span style={{ color: 'var(--text-muted)' }}>({event.data.reason})</span></>
                                        )}
                                        {event.type === 'damage_report' && (
                                            <><span className={`badge badge-${event.data.severity}`}>{event.data.severity}</span> at {event.data.location} — {event.data.description.substring(0, 80)}</>
                                        )}
                                        {event.type === 'reservation' && <span>Reserved by {event.data.customerId?.name || 'Customer'}</span>}
                                        {event.type === 'sale' && <span>Sold for {formatPrice(event.data.finalPrice)}</span>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="empty-state"><p>No history events yet</p></div>
                    )}
                </div>
            )}

            {activeTab === 'damage' && (
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">Damage Reports ({damageReports.length})</h3>
                        {(user?.role === 'lot_helper' || user?.role === 'manager') && (
                            <button className="btn btn-warning btn-sm" onClick={() => setShowDamageModal(true)}>+ Report Damage</button>
                        )}
                    </div>
                    {damageReports.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {damageReports.map((d) => (
                                <div key={d._id} className="investigation-card">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                                        <div>
                                            <span className={`badge badge-${d.severity}`} style={{ marginRight: '8px' }}>{d.severity}</span>
                                            <span className={`badge badge-${d.status}`}>{d.status.replace('-', ' ')}</span>
                                            <div style={{ marginTop: '8px', fontWeight: 600 }}>{d.location.replace(/-/g, ' ')}</div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                            <button className="btn btn-secondary btn-sm" onClick={() => handleInvestigation(d._id)}>
                                                Investigate
                                            </button>
                                            {d.status === 'open' && (
                                                <button className="btn btn-primary btn-sm" onClick={() => handleUpdateDamageStatus(d._id, 'assessed')}>Assess</button>
                                            )}
                                            {d.status === 'assessed' && (
                                                <button className="btn btn-primary btn-sm" onClick={() => handleUpdateDamageStatus(d._id, 'in-repair')}>Start Repair</button>
                                            )}
                                            {d.status === 'in-repair' && (
                                                <button className="btn btn-success btn-sm" onClick={() => handleUpdateDamageStatus(d._id, 'repaired')}>Mark Repaired</button>
                                            )}
                                            {user?.role === 'manager' && d.status !== 'written-off' && d.status !== 'repaired' && (
                                                <button className="btn btn-danger btn-sm" onClick={() => handleUpdateDamageStatus(d._id, 'written-off')}>Write Off</button>
                                            )}
                                        </div>
                                    </div>
                                    <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>{d.description}</p>
                                    <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                                        Discovered: {formatDate(d.discoveredAt)} • Attribution: <span style={{ color: d.attribution === 'dealership-cost' ? 'var(--danger)' : 'var(--warning)' }}>{d.attribution.replace('-', ' ')}</span>
                                        {d.estimatedCost && <> • Est. Cost: {formatPrice(d.estimatedCost)}</>}
                                        {d.actualCost && <> • Actual: {formatPrice(d.actualCost)}</>}
                                        • Reporter: {typeof d.reporterId === 'object' ? (d.reporterId as any).name : 'Unknown'}
                                    </div>
                                    {d.photos.length > 0 && (
                                        <div className="photos-grid" style={{ marginTop: '12px' }}>
                                            {d.photos.map((url, i) => (
                                                <div key={i} className="photo-item" style={{ maxHeight: '150px' }}>
                                                    <img src={url} alt={`Damage photo ${i + 1}`} />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="empty-state"><p>No damage reports</p></div>
                    )}

                    {showInvestigation && investigationData && (
                        <div className="modal-overlay" onClick={() => setShowInvestigation(null)}>
                            <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '700px' }}>
                                <h2 className="modal-title">Damage Investigation</h2>
                                <div className="investigation-card">
                                    <h4>Investigation Window</h4>
                                    <p>From: {formatDate(investigationData.investigation.windowStart)}</p>
                                    <p>To: {formatDate(investigationData.investigation.windowEnd)}</p>
                                    {investigationData.investigation.lastCleanInspection && (
                                        <p>Last Clean Inspection: {formatDate(investigationData.investigation.lastCleanInspection.changedAt)}</p>
                                    )}
                                </div>
                                <div className="investigation-card">
                                    <h4>Staff With Access ({investigationData.investigation.staffWithAccess.length})</h4>
                                    {investigationData.investigation.staffWithAccess.map((staff: any, i: number) => (
                                        <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                                            <strong>{staff.user?.name || 'Unknown'}</strong> ({staff.user?.role || 'Unknown'})
                                            {staff.periods.map((p: any, j: number) => (
                                                <div key={j} style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                                                    {formatDate(p.from)} - {p.to === 'still holding' ? 'Still Holding' : formatDate(p.to)} • {p.reason}
                                                </div>
                                            ))}
                                        </div>
                                    ))}
                                </div>
                                <div className="investigation-card">
                                    <h4>Custody Log ({investigationData.investigation.totalHandoffs} handoffs)</h4>
                                    {investigationData.investigation.custodyLogs.map((log: any, i: number) => (
                                        <div key={i} style={{ fontSize: '13px', padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                                            {log.fromUserId?.name || 'System'} → <strong>{log.toUserId?.name}</strong> — {log.reason}
                                            <span style={{ color: 'var(--text-muted)', marginLeft: '8px' }}>{formatDate(log.startedAt)}</span>
                                        </div>
                                    ))}
                                </div>
                                <div className="modal-actions">
                                    <button className="btn btn-secondary" onClick={() => setShowInvestigation(null)}>Close</button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'ai' && (
                <div className="card">
                    <h3 className="card-title" style={{ marginBottom: '20px' }}>AI Tools</h3>
                    <div className="investigation-card">
                        <h4>Generate Listing Description</h4>
                        <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                            Use AI to create a polished marketing description for this vehicle.
                        </p>
                        <button className="btn btn-primary btn-sm" onClick={handleGenerateAI} disabled={aiLoading}>
                            {aiLoading ? 'Generating...' : '✨ Generate Description'}
                        </button>
                        {aiDescription && (
                            <div style={{ marginTop: '16px', padding: '16px', background: 'var(--bg-primary)', borderRadius: '8px', whiteSpace: 'pre-wrap', fontSize: '14px', lineHeight: '1.7' }}>
                                {aiDescription}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Status Change Modal */}
            {showStatusModal && (
                <div className="modal-overlay" onClick={() => setShowStatusModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h2 className="modal-title">Change Vehicle Status</h2>
                        <p style={{ marginBottom: '16px', color: 'var(--text-muted)' }}>
                            Current: <span className={`badge badge-${vehicle.status}`}>{vehicle.status}</span>
                        </p>
                        <form onSubmit={handleStatusChange}>
                            <div className="form-group">
                                <label className="form-label">New Status</label>
                                <select className="form-select" value={statusForm.status} onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })} required>
                                    <option value="">Select status</option>
                                    {validTransitions.map(s => <option key={s} value={s}>{s.replace('-', ' ')}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Note (optional)</label>
                                <textarea className="form-textarea" value={statusForm.note} onChange={(e) => setStatusForm({ ...statusForm, note: e.target.value })} placeholder="Add a note..." />
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowStatusModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={actionLoading}>{actionLoading ? 'Updating...' : 'Update Status'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Damage Report Modal */}
            {showDamageModal && (
                <div className="modal-overlay" onClick={() => setShowDamageModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '700px' }}>
                        <h2 className="modal-title">Report Damage</h2>
                        <form onSubmit={handleDamageReport}>
                            <div className="form-group">
                                <label className="form-label">Location on Vehicle</label>
                                <div className="body-location-grid">
                                    {DAMAGE_LOCATIONS.map(loc => (
                                        <button
                                            key={loc}
                                            type="button"
                                            className={`body-location-btn ${damageForm.location === loc ? 'selected' : ''}`}
                                            onClick={() => setDamageForm({ ...damageForm, location: loc })}
                                        >
                                            {loc.replace(/-/g, ' ')}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Severity</label>
                                <select className="form-select" value={damageForm.severity} onChange={(e) => setDamageForm({ ...damageForm, severity: e.target.value })} required>
                                    <option value="minor">Minor</option>
                                    <option value="moderate">Moderate</option>
                                    <option value="major">Major</option>
                                    <option value="severe">Severe</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Description</label>
                                <textarea className="form-textarea" value={damageForm.description} onChange={(e) => setDamageForm({ ...damageForm, description: e.target.value })} placeholder="Describe the damage..." required />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Photos (Select a photo to use AI triage)</label>
                                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                    <input type="file" multiple accept="image/*" onChange={(e) => setDamageForm({ ...damageForm, photos: e.target.files })} />
                                    <button
                                        type="button"
                                        className="btn"
                                        style={{ background: 'var(--accent-color)', color: 'white', padding: '6px 12px', borderRadius: '4px', border: 'none', cursor: 'pointer' }}
                                        onClick={handleAIDamageTriage}
                                        disabled={aiLoading || !damageForm.photos || damageForm.photos.length === 0}
                                    >
                                        {aiLoading ? 'Analyzing...' : '✨ AI Auto-Fill from Photo'}
                                    </button>
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowDamageModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-warning" disabled={actionLoading || !damageForm.location}>{actionLoading ? 'Submitting...' : 'Submit Report'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Handoff Modal */}
            {showHandoffModal && (
                <div className="modal-overlay" onClick={() => setShowHandoffModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h2 className="modal-title">Transfer Custody</h2>
                        <form onSubmit={handleHandoff}>
                            <div className="form-group">
                                <label className="form-label">Transfer To</label>
                                <select className="form-select" value={handoffForm.toUserId} onChange={(e) => setHandoffForm({ ...handoffForm, toUserId: e.target.value })} required>
                                    <option value="">Select staff member</option>
                                    {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role.replace('_', ' ')})</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Reason</label>
                                <input className="form-input" value={handoffForm.reason} onChange={(e) => setHandoffForm({ ...handoffForm, reason: e.target.value })} placeholder="e.g., Test drive, inspection" required />
                            </div>
                            <div className="form-group">
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                    <input type="checkbox" checked={handoffForm.isTestDrive} onChange={(e) => setHandoffForm({ ...handoffForm, isTestDrive: e.target.checked })} />
                                    <span className="form-label" style={{ margin: 0 }}>Test Drive (4-hour grace period)</span>
                                </label>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowHandoffModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={actionLoading}>{actionLoading ? 'Transferring...' : 'Transfer'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Reserve Modal */}
            {showReserveModal && (
                <div className="modal-overlay" onClick={() => setShowReserveModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h2 className="modal-title">Reserve Vehicle</h2>
                        <form onSubmit={handleReserve}>
                            <div className="form-group">
                                <label className="form-label">Customer Name</label>
                                <input className="form-input" value={reserveForm.customerName} onChange={(e) => setReserveForm({ ...reserveForm, customerName: e.target.value })} required />
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Phone</label>
                                    <input className="form-input" value={reserveForm.customerPhone} onChange={(e) => setReserveForm({ ...reserveForm, customerPhone: e.target.value })} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Email</label>
                                    <input className="form-input" type="email" value={reserveForm.customerEmail} onChange={(e) => setReserveForm({ ...reserveForm, customerEmail: e.target.value })} required />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Notes</label>
                                <textarea className="form-textarea" value={reserveForm.notes} onChange={(e) => setReserveForm({ ...reserveForm, notes: e.target.value })} />
                            </div>
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                                ⏰ Reservation will auto-expire after 7 days without payment.
                            </p>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowReserveModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-success" disabled={actionLoading}>{actionLoading ? 'Reserving...' : 'Reserve'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Sell Modal */}
            {showSellModal && (
                <div className="modal-overlay" onClick={() => setShowSellModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h2 className="modal-title">Sell Vehicle</h2>
                        <form onSubmit={handleSell}>
                            <div className="form-group">
                                <label className="form-label">Final Price ($)</label>
                                <input className="form-input" type="number" value={sellForm.finalPrice} onChange={(e) => setSellForm({ ...sellForm, finalPrice: e.target.value })} required min="0" step="0.01" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Customer Name</label>
                                <input className="form-input" value={sellForm.customerName} onChange={(e) => setSellForm({ ...sellForm, customerName: e.target.value })} required />
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Phone</label>
                                    <input className="form-input" value={sellForm.customerPhone} onChange={(e) => setSellForm({ ...sellForm, customerPhone: e.target.value })} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Email</label>
                                    <input className="form-input" type="email" value={sellForm.customerEmail} onChange={(e) => setSellForm({ ...sellForm, customerEmail: e.target.value })} required />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Trade-in Vehicle</label>
                                    <input className="form-input" value={sellForm.tradeInVehicle} onChange={(e) => setSellForm({ ...sellForm, tradeInVehicle: e.target.value })} placeholder="Optional" />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Trade-in Value ($)</label>
                                    <input className="form-input" type="number" value={sellForm.tradeInValue} onChange={(e) => setSellForm({ ...sellForm, tradeInValue: e.target.value })} placeholder="Optional" />
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowSellModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-success" disabled={actionLoading}>{actionLoading ? 'Processing...' : 'Complete Sale'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VehicleDetailPage;
