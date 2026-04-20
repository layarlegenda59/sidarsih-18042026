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
              display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 20px', 
              borderRadius: '16px', fontSize: '14px', fontWeight: isActive ? '700' : '500', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              background: isActive ? 'rgba(0, 242, 254, 0.1)' : 'transparent',
              color: isActive ? 'var(--accent-1)' : 'var(--text-2)',
              border: isActive ? '1px solid rgba(0, 242, 254, 0.2)' : '1px solid transparent',
              boxShadow: isActive ? '0 4px 15px -5px rgba(0, 242, 254, 0.3)' : 'none'
            }}>
              <span style={{ fontSize: '20px', filter: isActive ? 'drop-shadow(0 0 8px var(--accent-1))' : 'none' }}>{item.icon}</span>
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
      <button 
        onClick={async () => {
          await fetch('/api/auth/login', { method: 'DELETE' });
          window.location.href = '/login';
        }}
        style={{ marginTop: '16px', padding: '12px', borderRadius: '16px', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--danger)', cursor: 'pointer', textAlign: 'center', fontWeight: '500', fontSize: '14px' }}
      >
        Logout User
      </button>
    </aside>
  );
}
