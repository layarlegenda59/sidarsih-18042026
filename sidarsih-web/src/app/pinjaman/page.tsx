export default function Pinjaman() {
  return (
    <div className="animate-in">
      <header style={{ marginBottom: '48px' }}>
        <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Manajemen Pinjaman</h2>
        <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Kelola pengajuan, pencairan, dan angsuran pinjaman koperasi tanpa bunga.</p>
      </header>

      <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>🤝</div>
        <h3 style={{ fontSize: '20px', color: 'var(--text-1)', marginBottom: '8px' }}>Modul Pinjaman (0% Bunga)</h3>
        <p style={{ maxWidth: '400px', margin: '0 auto' }}>Halaman ini akan diintegrasikan dengan database untuk pelacakan alur pengajuan, tracking angsuran per bulan, dan status jatuh tempo.</p>
      </div>
    </div>
  )
}
