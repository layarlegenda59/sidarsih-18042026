"use client";

import React, { useState, useRef } from 'react';

// DUMMY STATE
const initialData = [
  { id: 1, type: 'Iuran Wajib', name: 'Bapak Suharto', no: 'A-001', period: 'Januari 2025', amount: 80000, date: '05 Jan 2025' },
  { id: 2, type: 'Simpanan Wajib', name: 'Bapak Suharto', no: 'A-001', period: 'Januari 2025', amount: 35000, date: '05 Jan 2025' },
  { id: 3, type: 'Iuran Wajib', name: 'Ibu Fatimah', no: 'A-005', period: 'Januari 2025', amount: 80000, date: '08 Jan 2025' },
  { id: 4, type: 'Simpanan Sukarela', name: 'Pak Yanto', no: 'A-012', period: '-', amount: 150000, date: '10 Jan 2025' },
];

export default function IuranSimpanan() {
  const [data, setData] = useState(initialData);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Drag & Drop Handlers ---
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file: File) => {
    setUploadStatus(`Membaca file ${file.name}...`);
    // Simulasi parsing CSV dengan timeout
    setTimeout(() => {
      setUploadStatus('Berhasil mengimpor 32 baris data baru!');
      // Simulasi nambah data (hanya dummy display)
      setData(prev => [{
        id: Math.random(),
        type: 'Iuran Wajib',
        name: 'Data dari CSV/Excel',
        no: 'A-XXX',
        period: 'Februari 2025',
        amount: 80000,
        date: new Date().toLocaleDateString('id-ID')
      }, ...prev]);
      
      setTimeout(() => setUploadStatus(null), 3000); // clear status
    }, 1500);
  };

  // --- CRUD Handlers ---
  const handleDelete = (id: number) => {
    if(confirm('Hapus data transaksi ini?')) {
      setData(data.filter(item => item.id !== id));
    }
  };

  return (
    <div className="animate-in delay-1">
      <header style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Iuran & Simpanan</h2>
          <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Kelola pencatatan setoran wajib dan sukarela anggota.</p>
        </div>
        <button style={{ padding: '12px 24px', background: 'var(--accent-1)', color: '#000', borderRadius: '100px', fontWeight: '600', cursor: 'pointer' }}>
          + Tambah Manual
        </button>
      </header>

      {/* Drag and Drop Zone */}
      <div 
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragging ? 'var(--accent-1)' : 'var(--border)'}`,
          background: isDragging ? 'rgba(79, 172, 254, 0.05)' : 'var(--bg-card)',
          borderRadius: '24px', padding: '40px 20px', textAlign: 'center', cursor: 'pointer',
          marginBottom: '32px', transition: 'all 0.2s', position: 'relative', overflow: 'hidden'
        }}
        className="card"
      >
        <input type="file" accept=".csv, .xlsx" ref={fileInputRef} onChange={handleFileChange} style={{ display: 'none' }} />
        
        <div style={{ fontSize: '40px', marginBottom: '16px', color: isDragging ? 'var(--accent-1)' : 'var(--text-3)' }}>
          {isDragging ? '📥' : '📄'}
        </div>
        <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px', color: isDragging ? 'var(--accent-1)' : 'var(--text-1)' }}>
          {isDragging ? 'Lepaskan file di sini' : 'Drag & Drop file CSV/Excel Impor'}
        </h3>
        <p style={{ color: 'var(--text-3)', fontSize: '14px', maxWidth: '400px', margin: '0 auto' }}>
          Atau klik area ini untuk memilih file. Gunakan template struktur dari (SIDARSIH_Template_Import).
        </p>
        
        {uploadStatus && (
          <div style={{ marginTop: '20px', display: 'inline-block', padding: '8px 16px', background: 'var(--success-bg)', color: 'var(--success)', borderRadius: '100px', fontSize: '14px', fontWeight: '600' }}>
            {uploadStatus}
          </div>
        )}
      </div>

      {/* Table Data */}
      <div className="card" style={{ padding: '0', overflowX: 'auto' }}>
        <div style={{ padding: '24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '600' }}>Riwayat Transaksi Terbaru</h3>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
              <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Tanggal</th>
              <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Anggota</th>
              <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Jenis</th>
              <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Nominal</th>
              <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Periode</th>
              <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={row.id} style={{ borderBottom: i === data.length - 1 ? 'none' : '1px solid var(--border)', transition: 'background 0.2s' }} onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'} onMouseOut={e => e.currentTarget.style.background = 'transparent'}>
                <td style={{ padding: '16px 24px', fontSize: '14px', color: 'var(--text-2)' }}>{row.date}</td>
                <td style={{ padding: '16px 24px' }}>
                  <div style={{ fontSize: '14px', fontWeight: '600' }}>{row.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{row.no}</div>
                </td>
                <td style={{ padding: '16px 24px' }}>
                  <span style={{ 
                    padding: '4px 10px', borderRadius: '100px', fontSize: '12px', fontWeight: '500',
                    background: row.type.includes('Wajib') ? 'var(--success-bg)' : 'rgba(79, 172, 254, 0.1)',
                    color: row.type.includes('Wajib') ? 'var(--success)' : 'var(--accent-1)'
                  }}>
                    {row.type}
                  </span>
                </td>
                <td style={{ padding: '16px 24px', fontSize: '14px', fontWeight: '600', color: 'var(--text-1)' }}>Rp {row.amount.toLocaleString('id-ID')}</td>
                <td style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-2)' }}>{row.period}</td>
                <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                   {/* Edit Button */}
                   <button style={{ color: 'var(--text-2)', cursor: 'pointer', padding: '6px', fontSize: '16px', marginRight: '8px' }} title="Edit" onClick={() => alert('Fitur Edit (Modal Edit) akan terbuka.')}>
                     ✏️
                   </button>
                   {/* Delete Button */}
                   <button style={{ color: 'var(--danger)', cursor: 'pointer', padding: '6px', fontSize: '16px', opacity: 0.8 }} title="Hapus" onClick={() => handleDelete(row.id)}>
                     🗑
                   </button>
                </td>
              </tr>
            ))}
            {data.length === 0 && (
              <tr><td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Tidak ada data.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
