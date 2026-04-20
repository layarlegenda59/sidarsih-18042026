"use client";
import React, { useEffect, useState, useMemo } from 'react';
import { fetchApi, endpoints, formatCurrency } from '@/lib/api-client';
import { useRouter } from 'next/navigation';

// -- UI Components --

const MiniCard = ({ title, value, icon, color, delay, subValue }: any) => (
  <div className={`card animate-in ${delay}`} style={{ 
    padding: '24px', 
    position: 'relative', 
    overflow: 'hidden',
    border: '1px solid var(--border)',
    background: 'linear-gradient(145deg, var(--bg-card), rgba(255,255,255,0.02))'
  }}>
    <div style={{ position: 'absolute', top: '-10px', right: '-10px', fontSize: '64px', opacity: 0.05, color }}>{icon}</div>
    <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>{title}</div>
    <div style={{ fontSize: '24px', fontWeight: '800', color: color || 'var(--text-1)', marginBottom: '4px' }}>{value}</div>
    {subValue && <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>{subValue}</div>}
  </div>
);

const SectionHeader = ({ title, subtitle }: { title: string, subtitle?: string }) => (
    <div style={{ marginBottom: '24px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', letterSpacing: '-0.01em', marginBottom: '4px' }}>{title}</h3>
        {subtitle && <p style={{ fontSize: '13px', color: 'var(--text-3)' }}>{subtitle}</p>}
    </div>
);

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const stats = await fetchApi(`${endpoints.laporan}?type=ringkasan&year=${selectedYear}`);
      setData(stats.data);
    } catch (err) {
      console.error("Failed to load dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadDashboard(); }, [selectedYear]);

  const ringkasan = useMemo(() => data || {
    year: selectedYear,
    totalSaldo: 0,
    danaSimpanan: { masuk: { simpananWajib: 0, simpananSukarela: 0, cicilanPokok: 0, total: 0 }, keluar: { pinjamanCair: 0, tarikSimpanan: 0, total: 0 }, saldo: 0 },
    danaOperasional: { masuk: { iuranWajib: 0, pemasukanOpexLainnya: 0, total: 0 }, keluar: { pengeluaranOpex: 0, total: 0 }, saldo: 0 },
    pinjaman: { aktif: 0 },
    anggota: { aktif: 0 },
    allTimeTotalSaldo: 0
  }, [data, selectedYear]);

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: 'var(--text-3)' }}>Menyusun dasbor...</div>;
  }

  return (
    <div className="animate-in">
      <header style={{ marginBottom: '48px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '42px', fontWeight: '800', letterSpacing: '-0.03em', lineHeight: '1.1', marginBottom: '12px' }}>
            <span style={{ color: 'var(--accent-1)' }}>Halo,</span><br/>
            Admin Sidarsih.
          </h1>
          <p style={{ color: 'var(--text-3)', fontSize: '16px' }}>Status finansial dan ringkasan operasional koperasi hari ini.</p>
        </div>
        
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ background: 'linear-gradient(135deg, rgba(var(--accent-1-rgb), 0.1) 0%, transparent 100%)', padding: '12px 24px', borderRadius: '16px', border: '1.5px solid var(--accent-1)', textAlign: 'right' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: '800', marginBottom: '4px' }}>SALDO REALTIME (KUMULATIF)</div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: 'var(--text-1)' }}>{formatCurrency(ringkasan.allTimeTotalSaldo)}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--bg-card)', padding: '12px 16px', borderRadius: '16px', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: '800' }}>TAHUN:</span>
            <select value={selectedYear} onChange={(e) => setSelectedYear(parseInt(e.target.value))} style={{ background: 'transparent', border: 'none', color: 'var(--accent-1)', fontSize: '15px', fontWeight: '700', outline: 'none', cursor: 'pointer' }}>
               {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <button onClick={() => router.push('/pengeluaran')} className="btn-primary" style={{ padding: '12px 24px', background: 'var(--accent-1)', color: '#000', fontWeight: '800', borderRadius: '16px', border: 'none', cursor: 'pointer' }}>+ Catat Kas</button>
        </div>
      </header>

      {/* Main Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2px', background: 'var(--border)', borderRadius: '32px', overflow: 'hidden', border: '1px solid var(--border)', marginBottom: '40px' }}>
        <div style={{ padding: '40px', background: 'var(--bg-card)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Total Kas Konsolidasi</div>
            <div style={{ fontSize: '48px', fontWeight: '900', color: 'var(--text-1)', letterSpacing: '-0.04em' }}>{formatCurrency(ringkasan.totalSaldo)}</div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span style={{ padding: '4px 10px', background: 'var(--success-bg)', color: '#10b981', fontSize: '11px', fontWeight: '800', borderRadius: '6px' }}>TAHUN {selectedYear}</span>
                <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>Tersedia di Kas</span>
            </div>
        </div>
        <div style={{ background: 'var(--bg-card)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px' }}>
            <div style={{ padding: '32px', background: 'var(--bg-app)', display: 'flex', flexDirection: 'column', justifyContent: 'center', borderRight: '1px solid var(--border)' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: '700', marginBottom: '8px' }}>ANGGOTA</div>
                <div style={{ fontSize: '28px', fontWeight: '800' }}>{ringkasan.anggota.aktif}</div>
                <div style={{ fontSize: '12px', color: '#10b981', fontWeight: '600' }}>Aktif Berkontribusi</div>
            </div>
            <div style={{ padding: '32px', background: 'var(--bg-app)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: '700', marginBottom: '8px' }}>PINJAMAN</div>
                <div style={{ fontSize: '28px', fontWeight: '800' }}>{ringkasan.pinjaman.aktif}</div>
                <div style={{ fontSize: '12px', color: 'var(--accent-1)', fontWeight: '600' }}>Kasus Berjalan</div>
            </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '32px' }}>
        {/* Left Column: Detailed breakdown */}
        <div>
           <SectionHeader title="Distribusi Dana Simpanan" subtitle="Sumber pembiayaan untuk pinjaman anggota." />
           <div className="card" style={{ padding: '32px', background: 'var(--bg-card)', borderRadius: '24px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {[
                      { label: 'Simpanan Wajib', val: ringkasan.danaSimpanan?.masuk?.simpananWajib, color: '#10b981' },
                      { label: 'Simpanan Sukarela', val: ringkasan.danaSimpanan?.masuk?.simpananSukarela, color: '#3b82f6' },
                      { label: 'Kembalian Pokok (Inflow)', val: ringkasan.danaSimpanan?.masuk?.cicilanPokok, color: 'var(--accent-1)' }
                  ].map((item, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '15px', color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: item.color }}></div>
                              {item.label}
                          </span>
                          <span style={{ fontWeight: '700', color: 'var(--text-1)' }}>{formatCurrency(item.val)}</span>
                      </div>
                  ))}
                  
                  <div style={{ margin: '12px 0', height: '1px', background: 'var(--border)' }}></div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '15px', color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444' }}></div>
                          Pinjaman Keluar (Outflow)
                      </span>
                      <span style={{ fontWeight: '700', color: '#ef4444' }}>-{formatCurrency(ringkasan.danaSimpanan?.keluar?.pinjamanCair)}</span>
                  </div>

                  <div style={{ marginTop: '20px', padding: '24px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '13px', color: 'var(--text-3)', fontWeight: '700' }}>NET SALDO SIMPANAN</div>
                      <div style={{ fontSize: '24px', fontWeight: '900', color: 'var(--accent-1)' }}>{formatCurrency(ringkasan.danaSimpanan?.saldo)}</div>
                  </div>
              </div>
           </div>
        </div>

        {/* Right Column: Operasional */}
        <div>
           <SectionHeader title="Ketahanan Operasional" subtitle="Kesehatan dana iuran anggota." />
           <div className="card" style={{ padding: '32px', background: 'var(--bg-card)', borderRadius: '24px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: '700' }}>IURAN MASUK</span>
                      <span style={{ fontSize: '12px', fontWeight: '800', color: '#10b981' }}>{formatCurrency(ringkasan.danaOperasional?.masuk?.iuranWajib + (ringkasan.danaOperasional?.masuk?.pemasukanOpexLainnya || 0))}</span>
                  </div>
                  <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', overflow: 'hidden' }}>
                      <div style={{ width: '100%', height: '100%', background: '#10b981' }}></div>
                  </div>
              </div>

              <div style={{ marginBottom: '32px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: '700' }}>BIAYA OPERASIONAL</span>
                      <span style={{ fontSize: '12px', fontWeight: '800', color: '#ef4444' }}>{formatCurrency(ringkasan.danaOperasional?.keluar?.pengeluaranOpex)}</span>
                  </div>
                  <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', overflow: 'hidden' }}>
                      <div style={{ 
                        width: `${Math.min(100, (ringkasan.danaOperasional?.keluar?.pengeluaranOpex / (ringkasan.danaOperasional?.masuk?.total || 1)) * 100)}%`, 
                        height: '100%', 
                        background: '#ef4444' 
                      }}></div>
                  </div>
              </div>

              <div style={{ padding: '24px', background: 'linear-gradient(135deg, rgba(var(--accent-1-rgb), 0.1) 0%, transparent 100%)', borderRadius: '20px', border: '1.5px solid var(--border)', textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: '700', textTransform: 'uppercase', marginBottom: '6px' }}>Saldo Kas</div>
                  <div style={{ fontSize: '24px', fontWeight: '900', color: 'var(--text-1)' }}>{formatCurrency(ringkasan.danaOperasional?.saldo)}</div>
              </div>

              <button onClick={() => router.push('/laporan')} style={{ width: '100%', marginTop: '24px', padding: '14px', background: 'rgba(255,255,255,0.04)', color: 'var(--text-1)', border: '1px solid var(--border)', borderRadius: '12px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', transition: '0.2s' }} className="hover-btn">
                  Lihat Detail Neraca →
              </button>
           </div>
        </div>
      </div>

      <style jsx>{`
        .hover-btn:hover { background: rgba(255,255,255,0.1) !important; border-color: var(--accent-1) !important; }
      `}</style>
    </div>
  );
}
