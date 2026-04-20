"use client";

import React, { useState, useEffect } from 'react';
import { fetchApi, endpoints, formatCurrency, formatDate, formatNumber, parseNumber, formatMemberNumber } from '@/lib/api-client';
import ImportModal from '@/components/ImportModal';
import * as XLSX from 'xlsx';

export default function Pengeluaran() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [summary, setSummary] = useState({ totalDebit: 0, totalCredit: 0, balance: 0 });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  const [currentExpense, setCurrentExpense] = useState<any>(null);
  const [formData, setFormData] = useState({
    expenseDate: new Date().toISOString().split('T')[0],
    type: "CREDIT", // DEBIT or CREDIT
    category: "",
    amount: "",
    notes: "",
    hasProof: false,
    inputBy: "Admin",
    memberId: "",
    tenorMonths: "12"
  });

  // Members list untuk Pinjaman Anggota
  const [members, setMembers] = useState<any[]>([]);
  const [selectedYear, setSelectedYear] = useState(2023);

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, membersRes] = await Promise.all([
        fetchApi(`${endpoints.pengeluaran}?year=${selectedYear}`),
        fetchApi(`${endpoints.anggota}?limit=1000`) // Fetch all members, not just 20
      ]);
      setExpenses(res.data.items);
      setSummary({ 
        totalDebit: res.data.totalDebit, 
        totalCredit: res.data.totalCredit, 
        balance: res.data.balance 
      });
      setMembers(membersRes.data.filter((m: any) => m.status === 'ACTIVE'));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Improved Excel date parser with debug
  const parseExcelDate = (rawDate: any): { date: string; year: number } | null => {
    console.log("Parsing date:", rawDate, "Type:", typeof rawDate);
    
    if (rawDate === null || rawDate === undefined || rawDate === '') {
      console.warn("Empty date value");
      return null;
    }
    
    // Handle Excel serial date (number like 45658)
    if (typeof rawDate === 'number') {
      // Excel epoch starts at 1900-01-00 (with Lotus 1-2-3 bug) or 1900-01-01
      // Using 1900-01-01 as epoch
      const excelEpoch = new Date(1900, 0, 1);
      // Adjust for Excel's leap year bug
      const days = rawDate > 60 ? rawDate - 1 : rawDate;
      const d = new Date(excelEpoch.getTime() + days * 86400000);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const result = { date: `${year}-${month}-${day}`, year };
      console.log("Excel serial date parsed:", rawDate, "->", result);
      return result;
    }
    
    // Handle string dates
    if (typeof rawDate === 'string') {
      // Try DD/MM/YYYY or DD-MM-YYYY
      const dashSlashMatch = rawDate.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
      if (dashSlashMatch) {
        const day = dashSlashMatch[1].padStart(2, '0');
        const month = dashSlashMatch[2].padStart(2, '0');
        const year = parseInt(dashSlashMatch[3]);
        const result = { date: `${year}-${month}-${day}`, year };
        console.log("DD/MM/YYYY parsed:", rawDate, "->", result);
        return result;
      }
      
      // Try YYYY-MM-DD
      const isoMatch = rawDate.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
      if (isoMatch) {
        const year = parseInt(isoMatch[1]);
        const month = isoMatch[2].padStart(2, '0');
        const day = isoMatch[3].padStart(2, '0');
        const result = { date: `${year}-${month}-${day}`, year };
        console.log("YYYY-MM-DD parsed:", rawDate, "->", result);
        return result;
      }
    }
    
    // Try Date object
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const result = { date: `${year}-${month}-${day}`, year };
      console.log("Date object parsed:", rawDate, "->", result);
      return result;
    }
    
    console.error("Failed to parse date:", rawDate);
    return null;
  };

  // Improved amount parser
  const parseExcelAmount = (rawAmount: any): number => {
    console.log("Parsing amount:", rawAmount, "Type:", typeof rawAmount);
    
    if (rawAmount === null || rawAmount === undefined) {
      console.warn("Empty amount value, defaulting to 0");
      return 0;
    }
    
    // If already a number
    if (typeof rawAmount === 'number') {
      console.log("Number amount:", rawAmount);
      return Math.round(rawAmount);
    }
    
    // If string, clean and parse
    if (typeof rawAmount === 'string') {
      // Remove currency symbols, dots (thousand separator), and spaces
      // Keep only digits, minus sign, and decimal point
      let cleaned = rawAmount
        .replace(/Rp/gi, '')
        .replace(/\./g, '')
        .replace(/,/g, '.')  // Convert comma decimal to dot
        .replace(/[^\d.-]/g, '');
      
      const num = parseFloat(cleaned);
      if (!isNaN(num)) {
        console.log("String amount parsed:", rawAmount, "->", Math.round(num));
        return Math.round(num);
      }
    }
    
    console.error("Failed to parse amount:", rawAmount);
    return 0;
  };

  // Flexible column mapper - handles different Excel header names
  const mapColumns = (row: any): { 
    tanggal: any, 
    jenis: string, 
    keterangan: string, 
    kategori: string, 
    nominal: any 
  } | null => {
    const keys = Object.keys(row);
    console.log("Available columns:", keys);
    
    // Find date column (Tanggal, Date, Tgl, Tanggal, etc.)
    const dateKey = keys.find(k => 
      /tanggal|date|tgl|waktu/i.test(k)
    );
    
    // Find type column (Jenis, Type, Debit/Kredit, etc.)
    const typeKey = keys.find(k => 
      /jenis|type|debit|kredit|masuk|keluar|dk/i.test(k)
    );
    
    // Find description column (Keterangan, Desc, Description, Uraian, etc.)
    const descKey = keys.find(k => 
      /keterangan|desc|description|uraian|detail|keteran/i.test(k)
    );
    
    // Find category column (Kategori, Category, Jenis, etc.)
    const catKey = keys.find(k => 
      /kategori|category|kat|klasifikasi/i.test(k)
    );
    
    // Find amount column (Nominal, Amount, Jumlah, Nilai, Rp, Total, etc.)
    const amountKey = keys.find(k => 
      /nominal|amount|jumlah|nilai|rp|total|harga|biaya/i.test(k)
    );
    
    console.log("Mapped keys:", { dateKey, typeKey, descKey, catKey, amountKey });
    
    if (!dateKey || !amountKey) {
      console.error("Required columns not found! Need at least date and amount.");
      return null;
    }
    
    return {
      tanggal: row[dateKey],
      jenis: typeKey ? String(row[typeKey]) : 'Keluar',
      keterangan: descKey ? String(row[descKey]) : '',
      kategori: catKey ? String(row[catKey]) : 'Umum',
      nominal: row[amountKey]
    };
  };

  const handleImport = async (data: any[]) => {
    console.log("=== IMPORT DATA ===");
    console.log("Raw data:", data);
    
    if (data.length === 0) {
      alert("File Excel kosong atau tidak ada data.");
      return;
    }
    
    // Check first row to see available columns
    const sampleRow = data[0];
    console.log("Sample row keys:", Object.keys(sampleRow));
    
    setLoading(true);
    const importedYears = new Set<number>();
    const errors: string[] = [];
    let successCount = 0;
    
    try {
      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        console.log(`\n--- Processing row ${i + 1}/${data.length} ---`);
        
        // Map columns flexibly
        const mapped = mapColumns(row);
        
        if (!mapped) {
          errors.push(`Baris ${i + 1}: Format kolom tidak sesuai. Kolom yang tersedia: ${Object.keys(row).join(', ')}`);
          continue;
        }
        
        console.log("Mapped data:", mapped);
        
        // Parse amount with improved function
        const amount = parseExcelAmount(mapped.nominal);
        
        // Determine type
        const jenis = mapped.jenis.toUpperCase();
        const type = jenis.includes('MASUK') || jenis.includes('DEBIT') || jenis.includes('IN') ? 'DEBIT' : 'CREDIT';
        
        // Parse date with improved function
        const dateResult = parseExcelDate(mapped.tanggal);
        
        if (!dateResult) {
          errors.push(`Baris ${i + 1}: Tanggal tidak valid "${mapped.tanggal}"`);
          continue;
        }
        
        const { date, year } = dateResult;
        importedYears.add(year);
        
        const payload = {
          expenseDate: date,
          type,
          notes: mapped.keterangan || 'Import',
          category: mapped.kategori || 'Umum',
          amount: amount,
          inputBy: "Admin"
        };
        
        console.log("Sending payload:", payload);
        
        const res = await fetchApi(endpoints.pengeluaran, {
          method: 'POST',
          body: JSON.stringify(payload)
        });

        if (!res.success) {
          errors.push(`Baris ${i + 1}: ${res.message || 'Gagal menyimpan'}`);
          console.error("Import error:", res);
        } else {
          successCount++;
          console.log("Import success:", res.data);
        }
      }
      
      // Summary
      console.log("\n=== IMPORT SUMMARY ===");
      console.log(`Success: ${successCount}/${data.length}`);
      console.log(`Errors: ${errors.length}`);
      console.log("Years:", Array.from(importedYears));
      
      if (errors.length > 0) {
        console.error("Errors:", errors);
      }
      
      // Auto-switch year if needed
      const years = Array.from(importedYears);
      
      if (successCount > 0) {
        if (years.length > 0 && !years.includes(selectedYear)) {
          const targetYear = years[0];
          setSelectedYear(targetYear);
          
          if (errors.length > 0) {
            alert(`Import selesai dengan ${successCount} sukses dan ${errors.length} gagal.\nTahun: ${targetYear}\n\nError:\n${errors.slice(0, 3).join('\n')}${errors.length > 3 ? '\n...' : ''}`);
          } else {
            alert(`Berhasil mengimport ${successCount} data untuk tahun ${targetYear}.\n\nTampilan otomatis beralih ke tahun ${targetYear}.`);
          }
        } else {
          if (errors.length > 0) {
            alert(`Import selesai dengan ${successCount} sukses dan ${errors.length} gagal.\n\nError:\n${errors.slice(0, 3).join('\n')}${errors.length > 3 ? '\n...' : ''}`);
          } else {
            alert(`Berhasil mengimport ${successCount} data.`);
          }
          loadData();
        }
      } else {
        alert(`Gagal mengimport semua data.\n\nError:\n${errors.slice(0, 5).join('\n')}`);
      }
    } catch (err: any) {
      console.error("Import exception:", err);
      alert("Gagal import: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedYear]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (currentExpense) {
        await fetchApi(`${endpoints.pengeluaran}/${currentExpense.id}`, {
          method: 'PUT',
          body: JSON.stringify(formData)
        });
      } else {
        await fetchApi(endpoints.pengeluaran, {
          method: 'POST',
          body: JSON.stringify(formData)
        });
      }
      setShowModal(false);
      setCurrentExpense(null);
      setFormData({
        expenseDate: new Date().toISOString().split('T')[0],
        type: "CREDIT",
        category: "",
        amount: "",
        notes: "",
        hasProof: false,
        inputBy: "Admin",
        memberId: "",
        tenorMonths: "12"
      });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleEdit = (exp: any) => {
    setCurrentExpense(exp);
    // Untuk Pinjaman Anggota, ambil memberId dan tenorMonths dari loan data
    const isPinjamanAnggota = exp.category === "Pinjaman Anggota";
    const memberId = isPinjamanAnggota && exp.loan ? exp.loan.memberId : "";
    const tenorMonths = isPinjamanAnggota && exp.loan ? String(exp.loan.tenorMonths) : "12";
    
    setFormData({
      expenseDate: new Date(exp.expenseDate).toISOString().split('T')[0],
      type: exp.type,
      category: exp.category,
      amount: exp.amount.toString(),
      notes: exp.notes || "",
      hasProof: exp.hasProof,
      inputBy: exp.inputBy,
      memberId: memberId,
      tenorMonths: tenorMonths
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus catatan transaksi ini?")) return;
    try {
      await fetchApi(`${endpoints.pengeluaran}/${id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Hapus ${selectedIds.length} data transaksi yang dipilih?`)) return;
    setLoading(true);
    try {
      for (const id of selectedIds) {
        await fetchApi(`${endpoints.pengeluaran}/${id}`, { method: 'DELETE' });
      }
      setSelectedIds([]);
      loadData();
    } catch (err: any) {
      alert("Gagal menghapus beberapa data: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === expenses.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(expenses.map(e => e.id));
    }
  };

  const downloadTemplate = () => {
    const data = [
      { "Tanggal": "2024-01-01", "Jenis": "Masuk / Keluar", "Keterangan": "Tarik dari Bank", "Kategori": "Umum", "Nominal": 6000000 },
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Arus Kas");
    XLSX.writeFile(wb, "Template_Arus_Kas.xlsx");
  };

  const defaultCategories = [
    "Pinjaman Anggota",
    "Partisipasi Anggota",
    "Iuran Partisipasi Acara",
    "Honor Pengurus",
    "Perawatan Pipa / Alat",
    "Konsumsi Rapat",
    "Alat Tulis Kantor",
    "Biaya Transport",
    "Lain-lain"
  ];

  const dynamicCategories = Array.from(new Set([
    ...defaultCategories,
    ...expenses.map(exp => exp.category).filter(Boolean)
  ])).sort();

  return (
    <>
      <div className="animate-in">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '48px' }}>
          <div>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Arus Kas Kasir</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Kelola Pemasukan & Pengeluaran operasional.</p>
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '12px', color: 'var(--text-3)' }}>Tahun</label>
              <select 
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                style={{ 
                  padding: '10px 16px', 
                  background: 'var(--bg-card)', 
                  border: '1px solid var(--border)', 
                  borderRadius: '8px', 
                  color: 'var(--text-1)', 
                  fontSize: '14px',
                  cursor: 'pointer',
                  minWidth: '100px'
                }}
              >
                <option value={2023}>2023</option>
                <option value={2024}>2024</option>
                <option value={2025}>2025</option>
                <option value={2026}>2026</option>
              </select>
            </div>
            <button 
              onClick={() => setShowImportModal(true)}
              style={{ padding: '12px 24px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', color: 'var(--text-1)', fontWeight: '600', cursor: 'pointer' }}
            >
              📥 Import Excel
            </button>
            <button 
              onClick={() => { setCurrentExpense(null); setFormData({ expenseDate: new Date().toISOString().split('T')[0], type: "CREDIT", category: "", amount: "", notes: "", hasProof: false, inputBy: "Admin", memberId: "", tenorMonths: "12" }); setShowModal(true); }}
              style={{ padding: '12px 24px', background: 'var(--accent-1)', border: 'none', borderRadius: '12px', color: '#fff', fontWeight: '600', cursor: 'pointer' }}
            >
              + Tambah Transaksi
            </button>
          </div>
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px', marginBottom: '32px' }}>
          <div className="card" style={{ padding: '24px', borderLeft: '4px solid var(--success)' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-3)', marginBottom: '8px', textTransform: 'uppercase' }}>Pemasukan (Debit)</div>
            <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--success)' }}>{formatCurrency(summary.totalDebit)}</div>
          </div>
          <div className="card" style={{ padding: '24px', borderLeft: '4px solid var(--danger)' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-3)', marginBottom: '8px', textTransform: 'uppercase' }}>Pengeluaran (Kredit)</div>
            <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--danger)' }}>{formatCurrency(summary.totalCredit)}</div>
          </div>
          <div className="card" style={{ padding: '24px', borderLeft: '4px solid var(--accent-1)', background: 'linear-gradient(135deg, rgba(59,130,246,0.05) 0%, rgba(59,130,246,0.01) 100%)' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-3)', marginBottom: '8px', textTransform: 'uppercase' }}>Saldo Akhir (Balance)</div>
            <div style={{ fontSize: '28px', fontWeight: '700', color: 'var(--accent-1)' }}>{formatCurrency(summary.balance)}</div>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="card animate-in" style={{ padding: '20px 32px', borderLeft: '4px solid var(--danger)', background: 'rgba(239, 68, 68, 0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div style={{ fontSize: '18px', fontWeight: '700', color: 'var(--danger)' }}>{selectedIds.length} Transaksi Terpilih</div>
            <button onClick={handleBulkDelete} style={{ padding: '10px 24px', background: 'var(--danger)', color: 'white', border: 'none', borderRadius: '100px', fontWeight: '700', cursor: 'pointer' }}>🗑️ Hapus Masal</button>
          </div>
        )}

        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                <th style={{ padding: '16px 24px', width: '40px' }}><input type="checkbox" checked={expenses.length > 0 && selectedIds.length === expenses.length} onChange={toggleSelectAll} /></th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Tanggal</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Kategori & Jenis</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Keterangan</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Debit (In)</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Kredit (Out)</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Memuat data...</td></tr>
              ) : expenses.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Belum ada transaksi.</td></tr>
              ) : expenses.map((exp) => (
                <tr key={exp.id} style={{ borderBottom: '1px solid var(--border)', background: selectedIds.includes(exp.id) ? 'rgba(59, 130, 246, 0.03)' : 'transparent' }}>
                  <td style={{ padding: '16px 24px' }}>
                    <input type="checkbox" checked={selectedIds.includes(exp.id)} onChange={() => toggleSelection(exp.id)} />
                  </td>
                  <td style={{ padding: '16px 24px', color: 'var(--text-2)' }}>{formatDate(exp.expenseDate)}</td>
                  <td style={{ padding: '16px 24px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '14px', fontWeight: '600' }}>{exp.category}</span>
                      <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '4px', width: 'fit-content', background: exp.type === 'DEBIT' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: exp.type === 'DEBIT' ? 'var(--success)' : 'var(--danger)' }}>
                        {exp.type === 'DEBIT' ? 'KAS MASUK' : 'KAS KELUAR'}
                      </span>
                    </div>
                  </td>
                  <td style={{ padding: '16px 24px', fontSize: '13px' }}>
                    {exp.notes || "-"}
                    {exp.category === "Pinjaman Anggota" && exp.loan?.member && (
                      <div style={{ fontSize: '11px', color: 'var(--accent-1)', marginTop: '4px' }}>
                        👤 {exp.loan.member.name} ({formatMemberNumber(exp.loan.member.memberNumber)}) • {exp.loan.tenorMonths} Bln
                      </div>
                    )}
                    {(exp.category === "Iuran Partisipasi Acara" || exp.category === "Partisipasi Anggota") && (
                      <div style={{ fontSize: '11px', color: 'var(--success)', marginTop: '4px' }}>
                        ✅ Masuk ke Iuran Wajib
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '16px 24px', color: 'var(--success)', fontWeight: '600' }}>{exp.type === 'DEBIT' ? formatCurrency(exp.amount) : "-"}</td>
                  <td style={{ padding: '16px 24px', color: 'var(--danger)', fontWeight: '600' }}>{exp.type === 'CREDIT' ? formatCurrency(exp.amount) : "-"}</td>
                  <td style={{ padding: '16px 24px' }}>
                    <div style={{ display: 'flex', gap: '12px' }}>
                      <button onClick={() => handleEdit(exp)} style={{ background: 'transparent', border: 'none', color: 'var(--accent-1)', cursor: 'pointer', fontSize: '13px' }}>Edit</button>
                      <button onClick={() => handleDelete(exp.id)} style={{ background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: '13px' }}>Hapus</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '24px' }}>{currentExpense ? "Edit Transaksi" : "Tambah Transaksi Baru"}</h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Jenis Arus Kas</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                   <button type="button" onClick={() => setFormData({...formData, type: 'DEBIT'})} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: formData.type === 'DEBIT' ? 'var(--success)' : 'var(--bg-card)', color: formData.type === 'DEBIT' ? 'white' : 'var(--text-1)', fontWeight: '600', cursor: 'pointer' }}>📥 Kas Masuk (Debit)</button>
                   <button type="button" onClick={() => setFormData({...formData, type: 'CREDIT'})} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: formData.type === 'CREDIT' ? 'var(--danger)' : 'var(--bg-card)', color: formData.type === 'CREDIT' ? 'white' : 'var(--text-1)', fontWeight: '600', cursor: 'pointer' }}>📤 Kas Keluar (Kredit)</button>
                </div>
              </div>

              {/* Fields untuk Pinjaman Anggota */}
              {formData.category === "Pinjaman Anggota" && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Pilih Anggota</label>
                    <select 
                      style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                      value={formData.memberId}
                      required={formData.category === "Pinjaman Anggota"}
                      onChange={e => setFormData({...formData, memberId: e.target.value})}
                    >
                      <option value="">-- Pilih Anggota --</option>
                      {members.map((m: any) => (
                        <option key={m.id} value={m.id}>[{formatMemberNumber(m.memberNumber)}] {m.name}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Tenor (Bulan)</label>
                      <input type="number" 
                        style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                        value={formData.tenorMonths}
                        onChange={e => setFormData({...formData, tenorMonths: e.target.value})}
                        min="1"
                        max="60"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Pilih atau Ketik Kategori</label>
                <select 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)', marginBottom: (formData.category && !dynamicCategories.includes(formData.category)) || formData.category === 'ADD_NEW' ? '12px' : '0' }}
                  value={dynamicCategories.includes(formData.category) ? formData.category : (formData.category ? 'ADD_NEW' : '')}
                  required
                  onChange={e => {
                    const val = e.target.value;
                    if (val === 'ADD_NEW') {
                      setFormData({...formData, category: ''});
                    } else if (val === "Iuran Partisipasi Acara" || val === "Partisipasi Anggota") {
                      // Auto-set ke Kas Masuk untuk kategori Partisipasi
                      setFormData({...formData, category: val, type: "DEBIT"});
                    } else {
                      setFormData({...formData, category: val});
                    }
                  }}
                >
                  <option value="">-- Pilih Kategori --</option>
                  {dynamicCategories.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value="ADD_NEW">➕ Tambah Kategori Baru...</option>
                </select>

                {(formData.category === '' || !dynamicCategories.includes(formData.category)) && (
                  <input 
                    type="text"
                    placeholder="Tulis kategori baru di sini..."
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formData.category === 'ADD_NEW' ? '' : formData.category}
                    onChange={e => setFormData({...formData, category: e.target.value})}
                    autoFocus
                  />
                )}
                
                {(formData.category === "Iuran Partisipasi Acara" || formData.category === "Partisipasi Anggota") && (
                  <div style={{ marginTop: '8px', padding: '10px 12px', background: 'rgba(34, 197, 94, 0.1)', borderRadius: '6px', fontSize: '12px', color: 'var(--success)' }}>
                    ✅ Otomatis menambahkan ke <strong>Iuran Wajib Anggota</strong> di laporan
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontSize: '13px', color: 'var(--text-2)' }}>Tanggal</label>
                    <span style={{ fontSize: '11px', color: 'var(--accent-1)', fontWeight: '600' }}>{formatDate(formData.expenseDate)}</span>
                  </div>
                  <input type="date" 
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formData.expenseDate}
                    onChange={e => setFormData({...formData, expenseDate: e.target.value})}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Nominal (Rp)</label>
                  <input type="text" 
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formatNumber(formData.amount)}
                    onChange={e => setFormData({...formData, amount: parseNumber(e.target.value)})}
                    placeholder="0"
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Keterangan</label>
                <textarea 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)', minHeight: '60px' }}
                  value={formData.notes}
                  onChange={e => setFormData({...formData, notes: e.target.value})}
                  placeholder="Misal: Biaya Perbaikan Pipa RW 01"
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600' }}>Batal</button>
                <button type="submit" style={{ flex: 1, padding: '14px', background: 'var(--accent-1)', border: 'none', borderRadius: '100px', color: '#fff', fontWeight: '700', cursor: 'pointer' }}>Simpan Transaksi</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImportModal 
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={handleImport}
        title="Arus Kas"
        expectedHeaders={["Tanggal", "Jenis", "Keterangan", "Kategori", "Nominal"]}
      />
      <div style={{ position: 'fixed', bottom: '24px', right: '24px' }}>
         <button onClick={downloadTemplate} style={{ padding: '12px 20px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '100px', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
           📄 Download Template Excel
         </button>
      </div>
    </>
  );
}
