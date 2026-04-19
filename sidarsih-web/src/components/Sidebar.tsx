"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    { name: 'Dashboard', icon: '⊞', href: '/' },
    { name: 'Iuran & Simpanan', icon: '💰', href: '/iuran-simpanan' },
    { name: 'Pinjaman', icon: '🤝', href: '/pinjaman' },
    { name: 'Laporan Keuangan', icon: '📊', href: '/laporan' },
    { name: 'Pengeluaran', icon: '📉', href: '/pengeluaran' },
    { name: 'Anggota KPPA', icon: '👥', href: '/anggota' },
  ];

  return (
    <aside className="glass-panel" style={{ width: '280px', flexShrink: 0, padding: '32px 24px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '60px' }}>
        <div className="bg-gradient" style={{ width: '40px', height: '40px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '20px', fontWeight: 'bold' }}>
          S
        </div>
        <div>
          <h1 style={{ fontSize: '20px', fontWeight: '700', letterSpacing: '1px' }}>SIDARSIH</h1>
          <p style={{ fontSize: '11px', color: 'var(--text-2)', letterSpacing: '0.5px', textTransform: 'uppercase' }}>FKPPA Cimahi</p>
        </div>
      </div>

      <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {navItems.map(item => {
          const isActive = pathname === item.href;
          return (
            <Link key={item.name} href={item.href} className={`nav-link ${isActive ? 'active' : ''}`} style={{ 
              display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', 
              borderRadius: '16px', fontSize: '14px', fontWeight: '500', transition: 'all 0.2s',
            }}>
              <span style={{ fontSize: '18px', opacity: isActive ? 1 : 0.7 }}>{item.icon}</span>
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div style={{ marginTop: 'auto', background: 'var(--bg-card)', padding: '20px', borderRadius: '20px', border: '1px solid var(--border)' }}>
        <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--accent-2)', marginBottom: '4px' }}>WA Bot Status</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-2)' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 10px var(--success)' }}></div>
          Online 24/7
        </div>
      </div>
    </aside>
  );
}
