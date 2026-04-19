"use client";
import React, { useEffect, useState } from 'react';
import { fetchApi, endpoints, formatCurrency, formatMemberNumber } from '@/lib/api-client';

export default function Laporan() {
  const [type, setType] = useState("ringkasan");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(new Date().getFullYear());

  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await fetchApi(`${endpoints.laporan}?type=${type}&year=${year}`);
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [type, year]);

  return (
    <div className="animate-in">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '48px' }}>
        <div>
          <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Laporan Keuangan</h2>
          <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Rekapitulasi data keuangan FKPPA Cimahi.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <select 
            value={year} 
            onChange={e => setYear(parseInt(e.target.value))}
            style={{ padding: '10px 16px', borderRadius: '10px', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-1)' }}
          >
            {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button 
            onClick={loadReport}
            style={{ padding: '10px 16px', borderRadius: '10px', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-1)', cursor: 'pointer' }}
          >
            🔄 Refresh
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '32px' }}>
        {[
          { id: 'ringkasan', label: 'Ringkasan' },
          { id: 'rekap-iuran', label: 'Rekap Iuran' },
          { id: 'rekap-simpanan', label: 'Rekap Simpanan' },
          { id: 'rekap-pinjaman', label: 'Rekap Pinjaman' }
        ].map(tab => (
          <button 
            key={tab.id}
            onClick={() => setType(tab.id)}
            style={{ 
              padding: '10px 20px', 
              borderRadius: '100px', 
              border: 'none',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '14px',
              background: type === tab.id ? 'var(--accent-1)' : 'var(--bg-card)',
              color: type === tab.id ? '#000' : 'var(--text-2)'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-3)' }}>Memuat laporan...</div>
        ) : !data ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-3)' }}>Data tidak tersedia.</div>
        ) : (
          <div>
            {type === 'ringkasan' && (
              <div style={{ padding: '32px' }}>
                <h3 style={{ marginBottom: '24px' }}>Ringkasan Kas Tahunan ({data.year || year})</h3>

                {/* Total Saldo Keseluruhan */}
                <div style={{ padding: '24px', borderRadius: '16px', background: 'rgba(79, 172, 254, 0.05)', border: '1px solid rgba(79, 172, 254, 0.1)', marginBottom: '32px' }}>
                   <div style={{ fontSize: '13px', color: 'var(--accent-1)', marginBottom: '8px' }}>Total Saldo Kas Koperasi</div>
                   <div style={{ fontSize: '32px', fontWeight: '700' }}>{formatCurrency(data.totalSaldo)}</div>
                </div>

                {/* Dana Simpanan - Sumber Dana Pinjaman Anggota */}
                <div style={{ marginBottom: '32px' }}>
                   <h4 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: 'var(--success)' }}>Dana Simpanan (Sumber Pinjaman Anggota)</h4>
                   <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '16px' }}>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(52, 211, 153, 0.05)', border: '1px solid rgba(52, 211, 153, 0.1)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--text-3)', marginBottom: '4px' }}>Simpanan Wajib</div>
                         <div style={{ fontSize: '18px', fontWeight: '700' }}>{formatCurrency(data.danaSimpanan?.masuk?.simpananWajib)}</div>
                      </div>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(52, 211, 153, 0.05)', border: '1px solid rgba(52, 211, 153, 0.1)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--text-3)', marginBottom: '4px' }}>Simpanan Sukarela</div>
                         <div style={{ fontSize: '18px', fontWeight: '700' }}>{formatCurrency(data.danaSimpanan?.masuk?.simpananSukarela)}</div>
                      </div>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(52, 211, 153, 0.05)', border: '1px solid rgba(52, 211, 153, 0.1)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--text-3)', marginBottom: '4px' }}>Cicilan Pinjaman (Pokok + Jasa)</div>
                         <div style={{ fontSize: '18px', fontWeight: '700' }}>{formatCurrency(data.danaSimpanan?.masuk?.cicilanPinjaman)}</div>
                      </div>
                   </div>
                   <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '16px' }}>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(52, 211, 153, 0.08)', border: '1px solid rgba(52, 211, 153, 0.2)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--success)', marginBottom: '4px' }}>Total Dana Masuk</div>
                         <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--success)' }}>{formatCurrency(data.danaSimpanan?.masuk?.total)}</div>
                      </div>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(248, 113, 113, 0.08)', border: '1px solid rgba(248, 113, 113, 0.2)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--danger)', marginBottom: '4px' }}>Pinjaman Dicairkan</div>
                         <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--danger)' }}>{formatCurrency(data.danaSimpanan?.keluar?.pinjamanCair)}</div>
                      </div>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(248, 113, 113, 0.05)', border: '1px solid rgba(248, 113, 113, 0.15)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--danger)', marginBottom: '4px' }}>Pengeluaran Pinjaman</div>
                         <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--danger)' }}>{formatCurrency(data.danaSimpanan?.keluar?.pengeluaranPinjaman)}</div>
                      </div>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(79, 172, 254, 0.08)', border: '1px solid rgba(79, 172, 254, 0.2)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--accent-1)', marginBottom: '4px' }}>Saldo Dana Simpanan</div>
                         <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--accent-1)' }}>{formatCurrency(data.danaSimpanan?.saldo)}</div>
                      </div>
                   </div>
                </div>

                {/* Dana Operasional - Sumber Dana Pengeluaran */}
                <div>
                   <h4 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: 'var(--warning)' }}>Dana Operasional (Sumber Iuran Wajib)</h4>
                   <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(251, 191, 36, 0.08)', border: '1px solid rgba(251, 191, 36, 0.2)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--warning)', marginBottom: '4px' }}>Iuran Wajib Masuk</div>
                         <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--warning)' }}>{formatCurrency(data.danaOperasional?.masuk?.iuranWajib)}</div>
                      </div>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(248, 113, 113, 0.08)', border: '1px solid rgba(248, 113, 113, 0.2)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--danger)', marginBottom: '4px' }}>Pengeluaran Operasional</div>
                         <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--danger)' }}>{formatCurrency(data.danaOperasional?.keluar?.pengeluaranOpex)}</div>
                      </div>
                      <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(79, 172, 254, 0.08)', border: '1px solid rgba(79, 172, 254, 0.2)' }}>
                         <div style={{ fontSize: '12px', color: 'var(--accent-1)', marginBottom: '4px' }}>Saldo Dana Operasional</div>
                         <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--accent-1)' }}>{formatCurrency(data.danaOperasional?.saldo)}</div>
                      </div>
                   </div>
                </div>
              </div>
            )}

            {type === 'rekap-iuran' && (
               <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                        <th style={{ padding: '12px 24px', borderBottom: '1px solid var(--border)' }}>Anggota</th>
                        {Array.from({length:12}, (_, i) => (
                           <th key={i} style={{ padding: '12px 10px', borderBottom: '1px solid var(--border)', textAlign: 'center' }}>{i+1}</th>
                        ))}
                        <th style={{ padding: '12px 24px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                       {Array.isArray(data) ? data.map((row: any, i: number) => (
                          <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                             <td style={{ padding: '12px 24px' }}>
                                <div style={{ fontWeight: '600' }}>{row.name}</div>
                                <div style={{ color: 'var(--text-3)', fontSize: '10px' }}>{formatMemberNumber(row.memberNumber)}</div>
                             </td>
                             {row.bulan?.map((b: any, j: number) => (
                                <td key={j} style={{ padding: '12px 5px', textAlign: 'center', color: b.jumlah > 0 ? 'var(--success)' : 'var(--text-3)' }}>
                                   {b.jumlah > 0 ? "✓" : "-"}
                                </td>
                             ))}
                             <td style={{ padding: '12px 24px', textAlign: 'right', fontWeight: '600' }}>{formatCurrency(row.total)}</td>
                          </tr>
                       )) : <tr><td colSpan={14} style={{padding: '24px', textAlign: 'center', color: 'var(--text-3)'}}>Data tidak tersedia dalam format yang benar.</td></tr>}
                    </tbody>
                  </table>
               </div>
            )}

            {type === 'rekap-simpanan' && (
               <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                       <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)' }}>Anggota</th>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)' }}>Simpanan Wajib</th>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)' }}>Simpanan Sukarela</th>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>Total</th>
                       </tr>
                    </thead>
                    <tbody>
                       {Array.isArray(data) ? data.map((row: any, i: number) => (
                          <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                             <td style={{ padding: '16px 24px' }}>
                                <div style={{ fontWeight: '600' }}>{row.name}</div>
                                <div style={{ color: 'var(--text-3)', fontSize: '12px' }}>{formatMemberNumber(row.memberNumber)}</div>
                             </td>
                             <td style={{ padding: '16px 24px' }}>{formatCurrency(row.simpananWajib)}</td>
                             <td style={{ padding: '16px 24px' }}>{formatCurrency(row.simpananSukarela)}</td>
                             <td style={{ padding: '16px 24px', textAlign: 'right', fontWeight: '700' }}>{formatCurrency(row.total)}</td>
                          </tr>
                       )) : <tr><td colSpan={4} style={{padding: '24px', textAlign: 'center', color: 'var(--text-3)'}}>Data tidak tersedia dalam format yang benar.</td></tr>}
                    </tbody>
                  </table>
               </div>
            )}

            {type === 'rekap-pinjaman' && (
               <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                       <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)' }}>Anggota</th>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)' }}>Plafon</th>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)' }}>Terbayar (Pokok)</th>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)' }}>Sisa Pokok</th>
                        <th style={{ padding: '16px 24px', borderBottom: '1px solid var(--border)' }}>Status</th>
                       </tr>
                    </thead>
                    <tbody>
                       {Array.isArray(data) ? data.map((row: any, i: number) => (
                          <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                             <td style={{ padding: '16px 24px' }}>
                                <div style={{ fontWeight: '600' }}>{row.member?.name}</div>
                                <div style={{ color: 'var(--text-3)', fontSize: '12px' }}>{formatMemberNumber(row.member?.memberNumber)} (Cair: {row.disbursementDate ? new Date(row.disbursementDate).toLocaleDateString() : '-'})</div>
                             </td>
                             <td style={{ padding: '16px 24px' }}>{formatCurrency(row.principalAmount)}</td>
                             <td style={{ padding: '16px 24px', color: 'var(--success)' }}>{formatCurrency(row.totalPaid)}</td>
                             <td style={{ padding: '16px 24px', fontWeight: '700' }}>{formatCurrency(row.remainingPrincipal)}</td>
                             <td style={{ padding: '16px 24px' }}>
                                <span style={{ padding: '4px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: '700', background: row.status === 'ACTIVE' ? 'var(--warning-bg)' : 'var(--success-bg)', color: row.status === 'ACTIVE' ? 'var(--warning)' : 'var(--success)' }}>
                                   {row.status}
                                </span>
                             </td>
                          </tr>
                       )) : <tr><td colSpan={5} style={{padding: '24px', textAlign: 'center', color: 'var(--text-3)'}}>Data tidak tersedia dalam format yang benar.</td></tr>}
                    </tbody>
                  </table>
               </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
