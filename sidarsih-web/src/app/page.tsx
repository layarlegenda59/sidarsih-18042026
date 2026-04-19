"use client";
import React, { useEffect, useState } from 'react';
import { fetchApi, endpoints, formatCurrency } from '@/lib/api-client';
import { useRouter } from 'next/navigation';

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState<any[]>([]);

  const [selectedYear, setSelectedYear] = useState(2023);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [stats, recent] = await Promise.all([
          fetchApi(`${endpoints.laporan}?type=ringkasan&year=${selectedYear}`),
          // Mocking recent activities or fetching from a real endpoint if added later
          // For now let's just use the stats to populate what we can
          Promise.resolve([]) 
        ]);
        setData(stats.data);
      } catch (err) {
        console.error("Failed to load dashboard data", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, [selectedYear]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div className="spinner">Memuat data...</div>
      </div>
    );
  }

  const ringkasan = data || {
    year: new Date().getFullYear(),
    totalSaldo: 0,
    danaSimpanan: { masuk: { simpananWajib: 0, simpananSukarela: 0, cicilanPinjaman: 0, total: 0 }, keluar: { pinjamanCair: 0, total: 0 }, saldo: 0 },
    danaOperasional: { masuk: { iuranWajib: 0, total: 0 }, keluar: { pengeluaranOpex: 0, total: 0 }, saldo: 0 },
    pinjaman: { aktif: 0 },
    anggota: { aktif: 0, baru: 0 }
  };

  return (
    <>
      <header className="animate-in" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '48px' }}>
        <div>
          <h2 style={{ fontSize: '42px', fontWeight: '700', lineHeight: 1.1, marginBottom: '8px' }}>
            <span className="text-gradient">Selamat Pagi,</span><br/>
            Admin FKPPA.
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Berikut ringkasan finansial dan aktivitas.</p>
        </div>
        
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '12px', color: 'var(--text-3)' }}>Tahun</label>
            <select 
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              style={{ 
                padding: '10px 16px', 
                background: 'var(--bg-card)', 
                border: '1px solid var(--border)', 
                borderRadius: '8px', 
                color: 'var(--text-1)', 
                fontSize: '14px',
                cursor: 'pointer',
                minWidth: '100px'
              }}
            >
              <option value={2023}>2023</option>
              <option value={2024}>2024</option>
              <option value={2025}>2025</option>
              <option value={2026}>2026</option>
            </select>
          </div>
          <button 
            onClick={() => router.push('/pengeluaran')}
            style={{ padding: '12px 24px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '100px', fontSize: '14px', fontWeight: '500', color: 'var(--text-1)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}
            onMouseOver={e => e.currentTarget.style.borderColor = 'var(--border-hover)'}
            onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}
          >
            <span>+</span> Catat Transaksi
          </button>
        </div>
      </header>

      {/* Hero Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '24px' }}>
        <div className="card animate-in delay-1" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div style={{ fontSize: '14px', color: 'var(--text-2)', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Kas ({ringkasan.year || selectedYear})</div>
            <div style={{ padding: '6px 12px', borderRadius: '100px', background: 'var(--success-bg)', color: 'var(--success)', fontSize: '12px', fontWeight: '600' }}>Aktif</div>
          </div>
          <div style={{ fontSize: '48px', fontWeight: '700', color: 'var(--text-1)', marginBottom: '8px', letterSpacing: '-1px' }}>
            {formatCurrency(ringkasan.totalSaldo)}
          </div>
          <div style={{ color: 'var(--text-3)', fontSize: '14px' }}>Saldo Dana Simpanan + Dana Operasional</div>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="card animate-in delay-2" style={{ flex: 1, padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-2)', fontWeight: '500', marginBottom: '8px' }}>Kasus Pinjaman Aktif</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
              <span style={{ fontSize: '32px', fontWeight: '700' }}>{ringkasan.pinjaman.aktif} Anggota</span>
              <span style={{ fontSize: '13px', color: 'var(--warning)', background: 'var(--warning-bg)', padding: '4px 10px', borderRadius: '100px', fontWeight: '600' }}>Berjalan</span>
            </div>
          </div>
          <div className="card animate-in delay-3" style={{ flex: 1, padding: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '13px', color: 'var(--text-2)', fontWeight: '500', marginBottom: '4px' }}>Anggota Aktif KPPA</div>
              <div style={{ fontSize: '28px', fontWeight: '700' }}>{ringkasan.anggota.aktif} KPPA</div>
            </div>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01))', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyItems: 'center', position: 'relative' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-1)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{margin:'auto'}}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px' }}>
        
        {/* Dana Simpanan - Sumber Pinjaman Anggota */}
        <div className="card animate-in delay-2" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Dana Simpanan <span style={{ fontSize: '13px', fontWeight: '400', color: 'var(--text-3)' }}>(Sumber Pinjaman Anggota)</span></h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {[
              { title: 'Simpanan Wajib', amount: ringkasan.danaSimpanan?.masuk?.simpananWajib, color: 'var(--success)' },
              { title: 'Simpanan Sukarela', amount: ringkasan.danaSimpanan?.masuk?.simpananSukarela, color: 'var(--warning)' },
              { title: 'Cicilan Pinjaman (Pokok + Jasa)', amount: ringkasan.danaSimpanan?.masuk?.cicilanPinjaman, color: '#a855f7' },
            ].map((item, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: item.color }}></div>
                  <div style={{ fontSize: '15px', fontWeight: '500', color: 'var(--text-1)' }}>{item.title}</div>
                </div>
                <div style={{ fontSize: '16px', fontWeight: '600', color: 'var(--success)' }}>
                  {formatCurrency(item.amount)}
                </div>
              </div>
            ))}
            <div style={{ borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontWeight: '700', fontSize: '18px', paddingTop: '16px' }}>
                <span>Total Dana Masuk</span>
                <span style={{ color: 'var(--success)' }}>{formatCurrency(ringkasan.danaSimpanan?.masuk?.total)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--danger)' }}></div>
                <div style={{ fontSize: '15px', fontWeight: '500', color: 'var(--text-1)' }}>Pinjaman Dicairkan</div>
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: 'var(--danger)' }}>
                {formatCurrency(ringkasan.danaSimpanan?.keluar?.pinjamanCair)}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--danger)' }}></div>
                <div style={{ fontSize: '15px', fontWeight: '500', color: 'var(--text-1)' }}>Pengeluaran Pinjaman (Arus Kas)</div>
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: 'var(--danger)' }}>
                {formatCurrency(ringkasan.danaSimpanan?.keluar?.pengeluaranPinjaman)}
              </div>
            </div>
            <div style={{ borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontWeight: '700', fontSize: '18px', paddingTop: '16px' }}>
                <span>Saldo Dana Simpanan</span>
                <span style={{ color: 'var(--accent-1)' }}>{formatCurrency(ringkasan.danaSimpanan?.saldo)}</span>
            </div>
          </div>
        </div>

        {/* Dana Operasional - Sumber Iuran Wajib */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="card animate-in delay-3" style={{ padding: '24px', borderTop: '1px solid rgba(251, 191, 36, 0.3)' }}>
            <h4 style={{ fontSize: '15px', fontWeight: '600', marginBottom: '16px' }}>Dana Operasional <span style={{ fontSize: '12px', fontWeight: '400', color: 'var(--text-3)' }}>(Sumber Iuran Wajib)</span></h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px' }}>
                  <span style={{ color: 'var(--text-2)' }}>Iuran Wajib Masuk</span>
                  <span style={{ color: 'var(--warning)', fontWeight:'600' }}>{formatCurrency(ringkasan.danaOperasional?.masuk?.iuranWajib)}</span>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '100px', overflow: 'hidden' }}>
                  <div style={{ width: '100%', height: '100%', background: 'var(--warning)', borderRadius: '100px' }}></div>
                </div>
              </div>
              
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '8px' }}>
                  <span style={{ color: 'var(--text-2)' }}>Pengeluaran Operasional</span>
                  <span style={{ color: 'var(--danger)', fontWeight:'600' }}>{formatCurrency(ringkasan.danaOperasional?.keluar?.pengeluaranOpex)}</span>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '100px', overflow: 'hidden' }}>
                  <div style={{ width: ringkasan.danaOperasional?.masuk?.iuranWajib > 0 ? `${(ringkasan.danaOperasional?.keluar?.pengeluaranOpex / ringkasan.danaOperasional?.masuk?.iuranWajib) * 100}%` : '0%', height: '100%', background: 'var(--danger)', borderRadius: '100px' }}></div>
                </div>
              </div>

              <div style={{ marginTop: '12px', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', textAlign: 'center' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-3)', marginBottom: '4px' }}>Saldo Dana Operasional</div>
                <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--text-1)' }}>{formatCurrency(ringkasan.danaOperasional?.saldo)}</div>
              </div>
            </div>
          </div>
          
          <div className="card animate-in delay-3" style={{ padding: '24px', background: 'var(--accent-gradient)', border: 'none' }}>
             <h4 style={{ color: '#000', fontSize: '15px', fontWeight: '700', marginBottom: '8px' }}>Laporan Cepat</h4>
             <p style={{ color: 'rgba(0,0,0,0.7)', fontSize: '13px', marginBottom: '16px' }}>Download rekapitulasi iuran dan simpanan versi Excel.</p>
             <button style={{ width: '100%', padding: '12px', background: '#000', color: '#fff', borderRadius: '10px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
                Download Rekap (.xlsx)
             </button>
          </div>
        </div>

      </div>
    </>
  );
}
