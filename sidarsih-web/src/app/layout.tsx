import './globals.css'

export const metadata = {
  title: 'SIDARSIH',
  description: 'Sistem Informasi Data Anggota Simpan Pinjam Hidup',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}
