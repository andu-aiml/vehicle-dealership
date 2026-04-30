import React, { useState, useEffect } from 'react';
import { reportAPI } from '../services/api';

const ReportsPage: React.FC = () => {
    const [timeToSale, setTimeToSale] = useState<any[]>([]);
    const [damageCost, setDamageCost] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchReports = async () => {
            try {
                const [ttsRes, dcRes] = await Promise.all([
                    reportAPI.timeToSale().catch(() => ({ data: { report: [] } })),
                    reportAPI.damageCost().catch(() => ({ data: { report: [] } })),
                ]);
                setTimeToSale(ttsRes.data.report);
                setDamageCost(dcRes.data.report);
            } catch (err: any) {
                setError('Failed to load reports');
            } finally {
                setLoading(false);
            }
        };
        fetchReports();
    }, []);

    if (loading) return <div className="loading"><div className="spinner" /><span>Loading reports...</span></div>;

    return (
        <div>
            <h1 className="page-title" style={{ marginBottom: '24px' }}>Reports</h1>

            {error && <div className="error-alert">{error}</div>}

            <div style={{ display: 'grid', gap: '24px' }}>
                <div className="card">
                    <h3 className="card-title" style={{ marginBottom: '16px' }}>Average Time-to-Sale by Body Style</h3>
                    {timeToSale.length > 0 ? (
                        <div className="table-container">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Body Style</th>
                                        <th>Avg Days to Sale</th>
                                        <th>Total Sold</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {timeToSale.map((r, i) => (
                                        <tr key={i} style={{ cursor: 'default' }}>
                                            <td style={{ textTransform: 'capitalize' }}>{r.bodyStyle}</td>
                                            <td><strong>{r.averageDaysToSale}</strong> days</td>
                                            <td>{r.totalSold}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p style={{ color: 'var(--text-muted)' }}>No sales data available yet.</p>
                    )}
                </div>

                <div className="card">
                    <h3 className="card-title" style={{ marginBottom: '16px' }}>Damage Cost by Acquisition Source</h3>
                    {damageCost.length > 0 ? (
                        <div className="table-container">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Source</th>
                                        <th>Reports</th>
                                        <th>Est. Cost</th>
                                        <th>Actual Cost</th>
                                        <th>Chargebacks</th>
                                        <th>Avg Cost/Report</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {damageCost.map((r, i) => (
                                        <tr key={i} style={{ cursor: 'default' }}>
                                            <td style={{ textTransform: 'capitalize' }}>{r.source.replace('-', ' ')}</td>
                                            <td>{r.reportCount}</td>
                                            <td>${r.totalEstimatedCost.toLocaleString()}</td>
                                            <td>${r.totalActualCost.toLocaleString()}</td>
                                            <td>${r.totalChargebacks.toLocaleString()}</td>
                                            <td>${r.averageCostPerReport.toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p style={{ color: 'var(--text-muted)' }}>No damage cost data available yet.</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ReportsPage;
