"use client";
import React from 'react';

export default function Dashboard() {
  return (
    <>
      <header className="animate-in" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '48px' }}>
        <div>
          <h2 style={{ fontSize: '42px', fontWeight: '700', lineHeight: 1.1, marginBottom: '8px' }}>
            <span className="text-gradient">Selamat Pagi,</span><br/>
            Admin FKPPA.
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Berikut ringkasan finansial dan aktivitas koperasi hari ini.</p>
        </div>
        
        <div style={{ display: 'flex', gap: '16px' }}>
          <button style={{ padding: '12px 24px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '100px', fontSize: '14px', fontWeight: '500', color: 'var(--text-1)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}
            onMouseOver={e => e.currentTarget.style.borderColor = 'var(--border-hover)'}
            onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}
          >
            <span>+</span> Catat Transaksi
          </button>
          <div style={{ width: '46px', height: '46px', borderRadius: '50%', background: 'var(--bg-card)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            🔔
          </div>
        </div>
      </header>

      {/* Hero Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '24px' }}>
        <div className="card animate-in delay-1" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div style={{ fontSize: '14px', color: 'var(--text-2)', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Kas Koperasi</div>
            <div style={{ padding: '6px 12px', borderRadius: '100px', background: 'var(--success-bg)', color: 'var(--success)', fontSize: '12px', fontWeight: '600' }}>+12.5% MTD</div>
          </div>
          <div style={{ fontSize: '48px', fontWeight: '700', color: 'var(--text-1)', marginBottom: '8px', letterSpacing: '-1px' }}>Rp 45.500.000</div>
          <div style={{ color: 'var(--text-3)', fontSize: '14px' }}>Akumulasi dari iuran & simpanan aktif.</div>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="card animate-in delay-2" style={{ flex: 1, padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-2)', fontWeight: '500', marginBottom: '8px' }}>Total Pinjaman Berjalan</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
              <span style={{ fontSize: '32px', fontWeight: '700' }}>Rp 12.000.000</span>
              <span style={{ fontSize: '13px', color: 'var(--warning)', background: 'var(--warning-bg)', padding: '4px 10px', borderRadius: '100px', fontWeight: '600' }}>4 Anggota</span>
            </div>
          </div>
          <div className="card animate-in delay-3" style={{ flex: 1, padding: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '13px', color: 'var(--text-2)', fontWeight: '500', marginBottom: '4px' }}>Anggota Aktif KPPA</div>
              <div style={{ fontSize: '28px', fontWeight: '700' }}>35 KPPA</div>
            </div>
            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01))', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyItems: 'center', position: 'relative' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-1)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{margin:'auto'}}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px' }}>
        
        {/* Recent Activity */}
        <div className="card animate-in delay-2" style={{ padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Aktivitas Terakhir</h3>
            <button style={{ fontSize: '13px', color: 'var(--accent-1)', fontWeight: '500', background: 'transparent', cursor: 'pointer' }}>Lihat Semua &rarr;</button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {[
              { title: 'Iuran Wajib: KPPA Tirta Mandiri', subtitle: 'Pembayaran Via Transfer', amount: '+ Rp 50.000', type: 'in', time: '10:30 AM' },
              { title: 'Simpanan Sukarela: Pak Suharto', subtitle: 'Setoran Tunai', amount: '+ Rp 150.000', type: 'in', time: '09:15 AM' },
              { title: 'Pencairan Pinjaman: Ibu Fatimah', subtitle: 'Tenor 6 Bulan (0% Bunga)', amount: '- Rp 2.000.000', type: 'out', time: 'Kemarin' },
              { title: 'Pengeluaran (OPEX)', subtitle: 'Perawatan Pipa Utama RW 02', amount: '- Rp 350.000', type: 'out', time: 'Kemarin' },
            ].map((item, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: item.type === 'in' ? 'var(--success-bg)' : 'rgba(239, 68, 68, 0.1)', color: item.type === 'in' ? 'var(--success)' : 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={item.type === 'in' ? "M12 5v14M19 12l-7 7-7-7" : "M12 19V5M5 12l7-7 7 7"}></path></svg>
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: '500', color: 'var(--text-1)', marginBottom: '2px' }}>{item.title}</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>{item.subtitle} • {item.time}</div>
                  </div>
                </div>
                <div style={{ fontSize: '16px', fontWeight: '600', color: item.type === 'in' ? 'var(--success)' : 'var(--text-1)' }}>
                  {item.amount}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Alerts & Insights */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="card animate-in delay-3" style={{ padding: '24px', border: '1px solid var(--warning)', background: 'linear-gradient(180deg, rgba(245, 158, 11, 0.05) 0%, transparent 100%)' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div style={{ color: 'var(--warning)', marginTop: '2px' }}>⚠️</div>
              <div>
                <h4 style={{ fontSize: '15px', fontWeight: '600', marginBottom: '8px', color: 'var(--warning)' }}>Jatuh Tempo Pinjaman</h4>
                <p style={{ fontSize: '13px', color: 'var(--text-2)', lineHeight: 1.6, marginBottom: '16px' }}>
                  Ada 3 anggota yang cicilan pinjamannya jatuh tempo besok. Anda bisa mengirimkan peringatan otomatis via WhatsApp bot.
                </p>
                <button style={{ width: '100%', padding: '10px', background: 'var(--warning)', color: '#000', borderRadius: '10px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
                  Kirim Pesan Broadcast
                </button>
              </div>
            </div>
          </div>
          
          <div className="card animate-in delay-3" style={{ padding: '24px', borderTop: '1px solid rgba(79, 172, 254, 0.3)' }}>
            <h4 style={{ fontSize: '15px', fontWeight: '600', marginBottom: '16px' }}>Status Arus Kas (Bulan Ini)</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--text-2)' }}>Pemasukan</span>
                  <span style={{ color: 'var(--success)', fontWeight:'500' }}>Rp 3.500.000</span>
                </div>
                <div style={{ height: '6px', background: 'var(--bg-card)', borderRadius: '100px', overflow: 'hidden' }}>
                  <div style={{ width: '70%', height: '100%', background: 'var(--success)', borderRadius: '100px' }}></div>
                </div>
              </div>
              
              <div style={{ marginTop: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--text-2)' }}>Pengeluaran & Pinjaman Cair</span>
                  <span style={{ color: 'var(--danger)', fontWeight:'500' }}>Rp 2.350.000</span>
                </div>
                <div style={{ height: '6px', background: 'var(--bg-card)', borderRadius: '100px', overflow: 'hidden' }}>
                  <div style={{ width: '45%', height: '100%', background: 'var(--danger)', borderRadius: '100px' }}></div>
                </div>
              </div>

            </div>
          </div>
        </div>

      </div>
    </>
  );
}
