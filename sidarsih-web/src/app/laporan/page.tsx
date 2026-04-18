export default function Laporan() {
  return (
    <div className="animate-in">
      <header style={{ marginBottom: '48px' }}>
        <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Laporan Keuangan</h2>
        <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Transparansi dan rekapitulasi data keuangan bulanan/tahunan.</p>
      </header>

      <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
        <h3 style={{ fontSize: '20px', color: 'var(--text-1)', marginBottom: '8px' }}>Modul Laporan</h3>
        <p style={{ maxWidth: '400px', margin: '0 auto' }}>Di sini nantinya akan tersedia opsi untuk Generate PDF/Excel untuk Rekapitulasi Kas Kas, Piutang, dan Kewajiban sesuai format template 2023-2025.</p>
      </div>
    </div>
  )
}
