import './globals.css'
import Sidebar from '@/components/Sidebar'

export const metadata = {
  title: 'SIDARSIH - Dashboard',
  description: 'Sistem Informasi Dara Anggota Simpan Pinjam Hidup',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="id">
      <body>
        <div style={{ display: 'flex', minHeight: '100vh' }}>
          <Sidebar />

          {/* Main Content */}
          <main style={{ flex: 1, height: '100vh', overflowY: 'auto' }}>
            <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '40px 40px 100px 40px' }}>
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  )
}
