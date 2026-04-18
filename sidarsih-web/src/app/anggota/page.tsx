export default function Anggota() {
  return (
    <div className="animate-in">
      <header style={{ marginBottom: '48px' }}>
        <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Data Anggota KPPA</h2>
        <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Direktori keanggotaan dan status Bot WhatsApp masing-masing anggota.</p>
      </header>

      <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>👥</div>
        <h3 style={{ fontSize: '20px', color: 'var(--text-1)', marginBottom: '8px' }}>Modul Anggota</h3>
        <p style={{ maxWidth: '400px', margin: '0 auto' }}>Tabel master data untuk ~35 anggota aktif, nomor telepon yang terdaftar pada WhatsApp Bot, dan status aktif keanggotaan FKPPA.</p>
      </div>
    </div>
  )
}
