import * as XLSX from 'xlsx';
import * as fs from 'fs';

const dir = './templates';
if (!fs.existsSync(dir)) fs.mkdirSync(dir);

function gen(name: string, data: any[]) {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  XLSX.writeFile(wb, `${dir}/${name}.xlsx`);
  console.log(`Generated: ${name}.xlsx`);
}

// 1. Template Anggota
gen('Template_Anggota', [
  { 'Nomor Anggota': 'KPPA-01', 'Nama': 'Budi Santoso', 'WhatsApp': '08123456789', 'Alamat': 'Jl. Mawar No. 1' }
]);

// 2. Template Iuran & Simpanan (Rekap Horizontal)
gen('Template_Iuran_Simpanan_Rekap', [
  { 
    'Nomor Anggota': 'KPPA-01', 
    'Tanggal': 1, 
    'Jenis': 'Iuran Wajib', 
    'Januari': 50000, 
    'Februari': 50000, 
    'Maret': 50000, 
    'April': 50000, 
    'Mei': 50000, 
    'Juni': 50000, 
    'Juli': 50000, 
    'Agustus': 50000, 
    'September': 50000, 
    'Oktober': 50000, 
    'November': 50000, 
    'Desember': 50000 
  },
  { 
    'Nomor Anggota': 'KPPA-01', 
    'Tanggal': 1, 
    'Jenis': 'Simpanan Sukarela', 
    'Januari': 100000, 
    'Februari': 0, 
    'Maret': 200000, 
    'April': 0, 
    'Mei': 0, 
    'Juni': 50000, 
    'Juli': 0, 
    'Agustus': 0, 
    'September': 0, 
    'Oktober': 0, 
    'November': 0, 
    'Desember': 0 
  }
]);

// 3. Template Pinjaman
gen('Template_Pinjaman', [
  { 'Nomor Anggota': 'KPPA-01', 'Tanggal Disburse': '2024-01-01', 'Pokok Pinjaman': 5000000, 'Tenor (Bulan)': 12, 'Bunga (%)': 1, 'Keperluan': 'Modal Usaha' }
]);

// 4. Template Pengeluaran
gen('Template_Pengeluaran', [
  { 'Tanggal': '2024-01-01', 'Kategori': 'Perawatan Pipa', 'Nominal': 150000, 'Keterangan': 'Beli lem dan pipa 2 inch' }
]);
