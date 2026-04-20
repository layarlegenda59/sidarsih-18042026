"use client";

import React, { useState, useEffect, useRef } from 'react';
import { fetchApi, endpoints, formatCurrency, formatDate, formatNumber, parseNumber, formatMemberNumber } from '@/lib/api-client';
import ImportModal from '@/components/ImportModal';
import * as XLSX from 'xlsx';

export default function IuranSimpanan() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const itemsPerPage = 10;
  
  const [formData, setFormData] = useState({
    memberId: "",
    type: "IURAN_WAJIB", // IURAN_WAJIB, SIMPANAN_WAJIB, SIMPANAN_SUKARELA
    amount: "50000",
    paymentDate: new Date().toISOString().split('T')[0],
    periodMonth: new Date().getMonth() + 1,
    periodYear: new Date().getFullYear(),
    paymentMethod: "Tunai",
    notes: ""
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [importYear, setImportYear] = useState(new Date().getFullYear());

  const handleImport = async (data: any[]) => {
    setLoading(true);
    try {
      const monthsMap: { [key: string]: number } = {
        "JANUARI": 1, "FEBRUARI": 2, "PEBRUARI": 2, "MARET": 3, "APRIL": 4, "MEI": 5, "JUNI": 6, 
        "JULI": 7, "AGUSTUS": 8, "SEPTEMBER": 9, "OKTOBER": 10, "NOVEMBER": 11, "NOPEMBER": 11, "DESEMBER": 12
      };

      // Detect horizontal month format by checking ALL rows for month headers 
      // (in case there are empty rows/titles at the top)
      let startIdx = -1;
      for (let i = 0; i < Math.min(data.length, 10); i++) {
        if (Object.keys(data[i] || {}).some(k => monthsMap[k.toUpperCase()])) {
          startIdx = i;
          break;
        }
      }

      if (startIdx !== -1) {
        // Handle Horizontal Recap
        for (let i = startIdx; i < data.length; i++) {
          const row = data[i];
          const rawMemberNum = String(row["Nomor Anggota"] || row["NO"]).replace(/[^0-9]/g, '');
          if (!rawMemberNum) continue;

          // Search via integer parsing for leading zero tolerance
          const searchNum = parseInt(rawMemberNum);
          const member = members.find(m => parseInt(String(m.memberNumber).replace(/[^0-9]/g, '')) === searchNum);
          
          if (!member) continue;

          // Determine type from "Jenis" column if exists, otherwise default IURAN_WAJIB
          const rawType = row["Jenis"] || "IURAN_WAJIB";
          const finalType = String(rawType).toUpperCase().replace(/\s+/g, '_');
          const isSaving = finalType.includes("SIMPANAN");

          // Find the value for each month using case-insensitive lookup
          const rowKeys = Object.keys(row);
          for (const [monthName, monthIdx] of Object.entries(monthsMap)) {
            const actualKey = rowKeys.find(k => k.toUpperCase() === monthName);
            const val = actualKey ? row[actualKey] : undefined;
            
            if (val === undefined || val === null || val === "") continue;
            
            const amount = typeof val === 'number' ? val : (parseInt(String(val).replace(/\D/g, '')) || 0);

            // Routing to correct endpoint
            if (isSaving) {
              await fetchApi(endpoints.simpanan, {
                method: 'POST',
                body: JSON.stringify({
                  memberId: member.id,
                  savingType: finalType.includes("WAJIB") ? "WAJIB" : "SUKARELA",
                  amount,
                  paymentDate: `${importYear}-${String(monthIdx).padStart(2, '0')}-${String(row["Tanggal"] || "01").padStart(2, '0')}`,
                  paymentMethod: 'CASH'
                })
              });
            } else {
              await fetchApi(endpoints.iuran, {
                method: 'POST',
                body: JSON.stringify({
                  memberId: member.id,
                  amount,
                  paymentDate: `${importYear}-${String(monthIdx).padStart(2, '0')}-${String(row["Tanggal"] || "01").padStart(2, '0')}`,
                  periodMonth: monthIdx,
                  periodYear: importYear,
                  paymentMethod: 'CASH'
                })
              });
            }
          }
        }
      } else {
        // Handle Original Vertical List
        for (const row of data) {
          const rawMemberNum = String(row["Nomor Anggota"] || row["Nomor"]).replace(/[^0-9]/g, '');
          if (!rawMemberNum) continue;

          const searchNum = parseInt(rawMemberNum);
          const member = members.find(m => parseInt(String(m.memberNumber).replace(/[^0-9]/g, '')) === searchNum);
          
          if (!member) continue;

          const amount = typeof row.Nominal === 'number' ? row.Nominal : parseInt(String(row.Nominal).replace(/\D/g, '')) || 0;
          
          let date: string;
          if (row.Tanggal) {
            const d = new Date(row.Tanggal);
            if (!isNaN(d.getTime())) {
              const y = d.getFullYear();
              const m = String(d.getMonth() + 1).padStart(2, '0');
              const day = String(d.getDate()).padStart(2, '0');
              date = `${y}-${m}-${day}`;
            } else {
              const now = new Date();
              date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
            }
          } else {
            const now = new Date();
            date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
          }

          const finalType = String(row.Jenis || "").toUpperCase();
          const isSaving = finalType.includes("SIMPANAN");

          if (isSaving) {
            await fetchApi(endpoints.simpanan, {
              method: 'POST',
              body: JSON.stringify({
                memberId: member.id,
                savingType: finalType.includes("WAJIB") ? "WAJIB" : "SUKARELA",
                amount,
                paymentDate: date,
                paymentMethod: 'CASH'
              })
            });
          } else {
            await fetchApi(endpoints.iuran, {
              method: 'POST',
              body: JSON.stringify({
                memberId: member.id,
                amount,
                paymentDate: date,
                periodMonth: new Date(date).getMonth() + 1,
                periodYear: new Date(date).getFullYear(),
                paymentMethod: 'CASH'
              })
            });
          }
        }
      }
      alert(`Berhasil mengimport data.`);
      loadData();
    } catch (err: any) {
      alert("Gagal import: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [iuranRes, simpananRes, membersRes] = await Promise.all([
        fetchApi(`${endpoints.iuran}?limit=5000`),
        fetchApi(`${endpoints.simpanan}?limit=5000`),
        fetchApi(`${endpoints.anggota}?limit=5000`)
      ]);

      const combine = [
        ...iuranRes.data.map((i: any) => ({ ...i, displayType: "Iuran Wajib", id: `i-${i.id}`, rawType: 'IURAN' })),
        ...simpananRes.data.map((s: any) => ({ ...s, displayType: s.savingType === "WAJIB" ? "Simpanan Wajib" : "Simpanan Sukarela", id: `s-${s.id}`, rawType: 'SIMPANAN' }))
      ].sort((a, b) => {
        const numA = parseInt(String(a.member?.memberNumber || "").replace(/\D/g, '')) || 0;
        const numB = parseInt(String(b.member?.memberNumber || "").replace(/\D/g, '')) || 0;
        if (numA !== numB) return numA - numB;
        // If same member, sort by date
        return new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime();
      });

      setTransactions(combine);
      setMembers(membersRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search]);

  // Combined filtering and pagination (in-memory)
  const filteredTransactions = transactions.filter(t => {
    const matchesSearch = 
      t.member?.name?.toLowerCase().includes(search.toLowerCase()) ||
      t.member?.memberNumber?.toLowerCase().includes(search.toLowerCase()) ||
      t.displayType?.toLowerCase().includes(search.toLowerCase());
    
    // Filter by year if it matches the periodYear (for Dues) or paymentDate year (for Saving)
    const transactionYear = t.periodYear || new Date(t.paymentDate).getFullYear();
    const matchesYear = transactionYear === importYear;

    return matchesSearch && matchesYear;
  });

  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage);
  const paginatedTransactions = filteredTransactions.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  // Summary calculation
  const summary = filteredTransactions.reduce((acc: any, t: any) => {
    const type = t.displayType;
    acc[type] = (acc[type] || 0) + Number(t.amount);
    return acc;
  }, {});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (formData.type === "IURAN_WAJIB") {
        await fetchApi(endpoints.iuran, {
          method: 'POST',
          body: JSON.stringify({
            memberId: formData.memberId,
            paymentDate: formData.paymentDate,
            periodMonth: formData.periodMonth,
            periodYear: formData.periodYear,
            amount: formData.amount,
            paymentMethod: formData.paymentMethod,
            notes: formData.notes
          })
        });
      } else {
        await fetchApi(endpoints.simpanan, {
          method: 'POST',
          body: JSON.stringify({
            memberId: formData.memberId,
            paymentDate: formData.paymentDate,
            savingType: formData.type === "SIMPANAN_WAJIB" ? "WAJIB" : "SUKARELA",
            amount: formData.amount,
            paymentMethod: formData.paymentMethod,
            notes: formData.notes
          })
        });
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDelete = async (row: any) => {
    if (!confirm('Hapus data transaksi ini?')) return;
    try {
      const id = row.id.substring(2);
      const endpoint = row.rawType === 'IURAN' ? endpoints.iuran : endpoints.simpanan;
      await fetchApi(`${endpoint}/${id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Hapus ${selectedIds.length} transaksi terpilih?`)) return;
    setLoading(true);
    try {
      for (const fullId of selectedIds) {
        const id = fullId.substring(2);
        const prefix = fullId.substring(0, 2);
        const endpoint = prefix === 'i-' ? endpoints.iuran : endpoints.simpanan;
        await fetchApi(`${endpoint}/${id}`, { method: 'DELETE' });
      }
      setSelectedIds([]);
      loadData();
    } catch (err: any) {
      alert("Beberapa data gagal dihapus: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAllSavingsByYear = async () => {
    if (!confirm(`⚠️ PERINGATAN!\n\nIni akan menghapus SEMUA data Simpanan Wajib & Sukarela tahun ${importYear}.\n\nData yang dihapus tidak bisa dikembalikan.\n\nApakah Anda yakin?`)) return;
    
    setLoading(true);
    try {
      // Get all savings for the selected year
      const savingsRes = await fetchApi(`${endpoints.simpanan}?limit=5000`);
      const yearSavings = savingsRes.data.filter((s: any) => 
        new Date(s.paymentDate).getFullYear() === importYear
      );
      
      let deleted = 0;
      for (const saving of yearSavings) {
        try {
          await fetchApi(`${endpoints.simpanan}/${saving.id}`, { method: 'DELETE' });
          deleted++;
        } catch (e) {
          console.error('Failed to delete:', saving.id);
        }
      }
      
      alert(`Berhasil menghapus ${deleted} data simpanan tahun ${importYear}.`);
      loadData();
    } catch (err: any) {
      alert("Gagal menghapus data: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === paginatedTransactions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedTransactions.map(t => t.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const downloadTemplate = () => {
    const data = [
      { 
        "Nomor Anggota": "KPPA-01", "Tanggal": 1, "Jenis": "Iuran Wajib", 
        "Januari": 50000, "Februari": 50000, "Maret": 50000, "April": 50000, "Mei": 50000, "Juni": 50000, 
        "Juli": 50000, "Agustus": 50000, "September": 50000, "Oktober": 50000, "November": 50000, "Desember": 50000 
      },
      { 
        "Nomor Anggota": "KPPA-01", "Tanggal": 1, "Jenis": "Simpanan Wajib", 
        "Januari": 100000, "Februari": 100000, "Maret": 100000, "April": 100000, "Mei": 100000, "Juni": 100000, 
        "Juli": 100000, "Agustus": 100000, "September": 100000, "Oktober": 100000, "November": 100000, "Desember": 100000 
      },
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Iuran Simpanan");
    XLSX.writeFile(wb, "Template_Iuran_Simpanan.xlsx");
  };

  return (
    <>
      <div className="animate-in delay-1">
        <header style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Iuran & Simpanan</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Kelola pencatatan setoran wajib dan sukarela anggota.</p>
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-card)', padding: '6px 12px', borderRadius: '12px', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>Tahun Import:</span>
              <select 
                value={importYear} 
                onChange={e => setImportYear(parseInt(e.target.value))}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-1)', fontSize: '13px', fontWeight: '600', outline: 'none' }}
              >
                {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <button 
              onClick={handleDeleteAllSavingsByYear}
              style={{ padding: '12px 24px', background: 'var(--danger)', border: 'none', borderRadius: '12px', color: '#fff', fontWeight: '600', cursor: 'pointer' }}
              title="Hapus semua data simpanan tahun terpilih"
            >
              🗑 Hapus Simpanan {importYear}
            </button>
            <button 
              onClick={() => setShowImportModal(true)}
              style={{ padding: '12px 24px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', color: 'var(--text-1)', fontWeight: '600', cursor: 'pointer' }}
            >
              📥 Import Excel
            </button>
            <button 
              onClick={() => setShowModal(true)}
              style={{ padding: '12px 24px', background: 'var(--accent-1)', border: 'none', borderRadius: '12px', color: '#000', fontWeight: '600', cursor: 'pointer' }}
            >
              + Catat Iuran/Simpanan
            </button>
          </div>
        </header>

        {/* Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '32px' }}>
          {[
            { label: 'Total Iuran Wajib', type: 'Iuran Wajib', color: 'var(--success)' },
            { label: 'Total Simpanan Wajib', type: 'Simpanan Wajib', color: 'var(--accent-1)' },
            { label: 'Total Simpanan Sukarela', type: 'Simpanan Sukarela', color: '#4facfe' }
          ].map((item) => (
            <div key={item.label} className="card" style={{ padding: '24px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, height: '4px', width: '100%', background: item.color, opacity: 0.6 }}></div>
              <div style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>{item.label}</div>
              <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--text-1)' }}>{formatCurrency(summary[item.type] || 0)}</div>
            </div>
          ))}
        </div>

        {/* Table Data */}
        <div className="card" style={{ padding: '0', overflowX: 'auto' }}>
          <div style={{ padding: '24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)' }}>
            <input 
              type="text" 
              placeholder="Cari nama anggota atau nomor..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', maxWidth: '400px', padding: '12px 20px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', color: 'var(--text-1)' }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              {selectedIds.length > 0 && (
                <button 
                  onClick={handleBulkDelete}
                  style={{ padding: '8px 16px', background: 'var(--danger)', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                >
                  🗑 Hapus Terpilih ({selectedIds.length})
                </button>
              )}
              <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>
                Total: {filteredTransactions.length} Transaksi
              </div>
            </div>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                <th style={{ padding: '16px 24px', width: '48px', borderBottom: '1px solid var(--border)' }}>
                  <input 
                    type="checkbox" 
                    onChange={toggleSelectAll}
                    checked={paginatedTransactions.length > 0 && selectedIds.length === paginatedTransactions.length}
                    style={{ cursor: 'pointer', scale: '1.2' }}
                  />
                </th>
                <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Tanggal</th>
                <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Anggota</th>
                <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Jenis</th>
                <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Nominal</th>
                <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)' }}>Periode</th>
                <th style={{ padding: '16px 24px', fontSize: '12px', fontWeight: '500', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Memuat data...</td></tr>
              ) : paginatedTransactions.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Tidak ada data transaksi.</td></tr>
              ) : paginatedTransactions.map((row) => (
                <tr key={row.id} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.2s', background: selectedIds.includes(row.id) ? 'rgba(79, 172, 254, 0.05)' : 'transparent' }}>
                  <td style={{ padding: '16px 24px' }}>
                    <input 
                      type="checkbox" 
                      checked={selectedIds.includes(row.id)}
                      onChange={() => toggleSelect(row.id)}
                      style={{ cursor: 'pointer', scale: '1.2' }}
                    />
                  </td>
                  <td style={{ padding: '16px 24px', fontSize: '14px', color: 'var(--text-2)' }}>{formatDate(row.paymentDate)}</td>
                  <td style={{ padding: '16px 24px' }}>
                    <div style={{ fontSize: '14px', fontWeight: '600' }}>{row.member?.name}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>{formatMemberNumber(row.member?.memberNumber)}</div>
                  </td>
                  <td style={{ padding: '16px 24px' }}>
                    <span style={{ 
                      padding: '4px 10px', borderRadius: '100px', fontSize: '12px', fontWeight: '500',
                      background: row.displayType.includes('Wajib') ? 'var(--success-bg)' : 'rgba(79, 172, 254, 0.1)',
                      color: row.displayType.includes('Wajib') ? 'var(--success)' : 'var(--accent-1)'
                    }}>
                      {row.displayType}
                    </span>
                  </td>
                  <td style={{ padding: '16px 24px', fontSize: '14px', fontWeight: '600', color: 'var(--text-1)' }}>{formatCurrency(row.amount)}</td>
                  <td style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-2)' }}>
                    {row.periodMonth ? `${row.periodMonth}/${row.periodYear}` : "-"}
                  </td>
                  <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                    <button style={{ background:'transparent', border:'none', color: 'var(--danger)', cursor: 'pointer', padding: '6px', fontSize: '16px', opacity: 0.8 }} title="Hapus" onClick={() => handleDelete(row)}>
                      🗑
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)', borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>
              Menampilkan <strong>{paginatedTransactions.length}</strong> dari <strong>{filteredTransactions.length}</strong> total data
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                disabled={page <= 1 || loading}
                onClick={() => {
                  setPage(page - 1);
                  setSelectedIds([]);
                }}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: 'transparent', color: page <= 1 ? 'var(--text-3)' : 'var(--text-1)', cursor: page <= 1 ? 'not-allowed' : 'pointer', fontSize: '13px', fontWeight: '500' }}
              >
                ← Sebelumnya
              </button>
              <div style={{ display: 'flex', alignItems: 'center', padding: '0 16px', fontSize: '13px', color: 'var(--text-2)', background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border)', gap: '6px' }}>
                <span>Halaman</span>
                <strong style={{ color: 'var(--text-1)' }}>{page}</strong>
                <span>dari</span>
                <strong style={{ color: 'var(--text-1)' }}>{totalPages || 1}</strong>
              </div>
              <button 
                disabled={page >= totalPages || loading}
                onClick={() => {
                  setPage(page + 1);
                  setSelectedIds([]);
                }}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: 'transparent', color: page >= totalPages ? 'var(--text-3)' : 'var(--text-1)', cursor: page >= totalPages ? 'not-allowed' : 'pointer', fontSize: '13px', fontWeight: '500' }}
              >
                Selanjutnya →
              </button>
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '24px' }}>Tambah Transaksi</h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Pilih Anggota</label>
                <select 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={formData.memberId}
                  required
                  onChange={e => setFormData({...formData, memberId: e.target.value})}
                >
                  <option value="">-- Pilih Anggota --</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>[{formatMemberNumber(m.memberNumber)}] {m.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Jenis Transaksi</label>
                <select 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={formData.type}
                  onChange={e => {
                    const newType = e.target.value;
                    let newAmount = formData.amount;
                    if (newType === 'SIMPANAN_WAJIB') newAmount = '100000';
                    else if (newType === 'IURAN_WAJIB') newAmount = '50000';
                    setFormData({...formData, type: newType, amount: newAmount});
                  }}
                >
                  <option value="IURAN_WAJIB">Iuran Wajib</option>
                  <option value="SIMPANAN_WAJIB">Simpanan Wajib</option>
                  <option value="SIMPANAN_SUKARELA">Simpanan Sukarela</option>
                </select>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontSize: '13px', color: 'var(--text-2)' }}>Tanggal Bayar</label>
                    <span style={{ fontSize: '12px', color: 'var(--accent-1)', fontWeight: '600' }}>Preview: {formatDate(formData.paymentDate)}</span>
                  </div>
                  <input type="date" 
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formData.paymentDate}
                    onChange={e => setFormData({...formData, paymentDate: e.target.value})}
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

              {formData.type === "IURAN_WAJIB" && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Bulan</label>
                    <select 
                      style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                      value={formData.periodMonth}
                      onChange={e => setFormData({...formData, periodMonth: parseInt(e.target.value)})}
                    >
                      {Array.from({length:12}, (_, i) => (
                        <option key={i+1} value={i+1}>{new Date(0, i).toLocaleString('id-ID', {month: 'long'})}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Tahun</label>
                    <input type="number" 
                      style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                      value={formData.periodYear}
                      onChange={e => setFormData({...formData, periodYear: parseInt(e.target.value)})}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600', textAlign: 'center' }}>Batal</button>
                <button type="submit" style={{ flex: 1, padding: '14px', background: 'var(--accent-1)', border: 'none', borderRadius: '100px', color: '#000', fontWeight: '700', cursor: 'pointer', textAlign: 'center' }}>Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImportModal 
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={handleImport}
        title="Iuran & Simpanan"
        expectedHeaders={["Nomor Anggota", "Tanggal", "Jenis", "Nominal"]}
      />
      <div style={{ position: 'fixed', bottom: '24px', right: '24px' }}>
         <button onClick={downloadTemplate} style={{ padding: '12px 20px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '100px', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
           📄 Download Template Excel
         </button>
      </div>
    </>
  );
}
