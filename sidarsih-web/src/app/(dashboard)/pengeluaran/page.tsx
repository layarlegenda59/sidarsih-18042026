"use client";
import React, { useState, useEffect, useMemo } from 'react';
import { fetchApi, endpoints, formatCurrency, formatDate, formatNumber, parseNumber, formatMemberNumber } from '@/lib/api-client';
import ImportModal from '@/components/ImportModal';
import * as XLSX from 'xlsx';

// -- UI Components --

const StatCard = ({ title, value, color, icon, delay }: any) => (
  <div className={`card animate-in ${delay}`} style={{ 
    padding: '24px', 
    position: 'relative', 
    overflow: 'hidden',
    border: '1px solid var(--border)',
    background: 'linear-gradient(145deg, var(--bg-card), rgba(255,255,255,0.02))'
  }}>
    <div style={{ position: 'absolute', top: '-10px', right: '-10px', fontSize: '64px', opacity: 0.05, color }}>{icon}</div>
    <div style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>{title}</div>
    <div style={{ fontSize: '24px', fontWeight: '800', color: color || 'var(--text-1)' }}>{value}</div>
  </div>
);

const Badge = ({ children, type }: { children: React.ReactNode, type: string }) => {
  const styles: any = {
    DEBIT: { bg: 'rgba(16, 185, 129, 0.1)', text: '#10b981', border: '1px solid rgba(16, 185, 129, 0.2)' },
    CREDIT: { bg: 'rgba(239, 68, 68, 0.1)', text: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)' },
  };
  const s = type === 'DEBIT' ? styles.DEBIT : styles.CREDIT;
  return (
    <span style={{ 
      padding: '4px 10px', borderRadius: '8px', fontSize: '10px', fontWeight: '700', 
      background: s.bg, color: s.text, border: s.border, display: 'inline-flex', alignItems: 'center', textTransform: 'uppercase'
    }}>{children}</span>
  );
};

export default function Pengeluaran() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [members, setMembers] = useState<any[]>([]);
  const [summary, setSummary] = useState({ totalDebit: 0, totalCredit: 0, balance: 0 });

  const [formData, setFormData] = useState({
    expenseDate: new Date().toISOString().split('T')[0],
    type: "CREDIT",
    category: "",
    amount: "",
    notes: "",
    inputBy: "Admin",
    memberId: "",
    tenorMonths: "12"
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, membersRes] = await Promise.all([
        fetchApi(`${endpoints.pengeluaran}?year=${selectedYear}`),
        fetchApi(`${endpoints.anggota}?limit=1000`)
      ]);
      setExpenses(res.data.items);
      setSummary({ totalDebit: res.data.totalDebit, totalCredit: res.data.totalCredit, balance: res.data.balance });
      setMembers(membersRes.data.filter((m: any) => m.status === 'ACTIVE'));
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, [selectedYear]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi(endpoints.pengeluaran, { method: 'POST', body: JSON.stringify(formData) });
      setShowModal(false);
      setFormData({ expenseDate: new Date().toISOString().split('T')[0], type: "CREDIT", category: "", amount: "", notes: "", inputBy: "Admin", memberId: "", tenorMonths: "12" });
      loadData();
    } catch (err: any) { alert(err.message); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus transaksi ini?")) return;
    try {
      await fetchApi(`${endpoints.pengeluaran}/${id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) { alert(err.message); }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Hapus ${selectedIds.length} data terpilih?`)) return;
    setLoading(true);
    try {
      for (const id of selectedIds) await fetchApi(`${endpoints.pengeluaran}/${id}`, { method: 'DELETE' });
      setSelectedIds([]);
      loadData();
    } catch (err: any) { alert(err.message); } finally { setLoading(false); }
  };
  const handleImport = async (data: any[]) => {
    setLoading(true);
    let successCount = 0;
    let failCount = 0;

    try {
      for (const row of data) {
        try {
          // Map Excel columns to API fields
          // Format expected: Tanggal, Jenis, Keterangan, Kategori, Nominal
          const expenseDate = row["Tanggal"] || row[0];
          const typeRaw = row["Jenis"] || row[1];
          const notes = row["Keterangan"] || row[2];
          const category = row["Kategori"] || row[3];
          const amountRaw = row["Nominal"] || row[4];

          if (!expenseDate || !amountRaw || !category) continue;

          // Parse Amount
          const amount = parseInt(String(amountRaw).replace(/[^0-9]/g, "")) || 0;
          
          // Parse Type
          const type = String(typeRaw).toUpperCase().includes("MASUK") || String(typeRaw).toUpperCase().includes("DEBIT") ? "DEBIT" : "CREDIT";

          // Parse Date (Handle XLSX date serial if needed)
          let dateStr = expenseDate;
          if (typeof expenseDate === 'number') {
             const date = new Date((expenseDate - 25569) * 86400 * 1000);
             dateStr = date.toISOString().split('T')[0];
          }

          await fetchApi(endpoints.pengeluaran, {
            method: 'POST',
            body: JSON.stringify({
              expenseDate: dateStr,
              type,
              category,
              notes: notes || "",
              amount,
              inputBy: "Admin Import"
            })
          });
          successCount++;
        } catch (e) {
          console.error("Row import failed:", row, e);
          failCount++;
        }
      }
      alert(`Import Selesai!\nBerhasil: ${successCount}\nGagal: ${failCount}`);
      loadData();
    } catch (err: any) {
      alert("Terjadi kesalahan sistem saat import: " + err.message);
    } finally {
      setLoading(false); 
    }
  };

  const defaultCategories = ["Pinjaman Anggota", "Partisipasi Anggota", "Honor Pengurus", "Perawatan Pipa", "Konsumsi Rapat", "Lain-lain"];
  const dynamicCategories = Array.from(new Set([...defaultCategories, ...expenses.map(exp => exp.category).filter(Boolean)])).sort();

  return (
    <div className="animate-in">
      <header style={{ marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: '800', letterSpacing: '-0.01em', marginBottom: '8px' }}>Arus Kas Koperasi</h1>
          <p style={{ color: 'var(--text-3)', fontSize: '15px' }}>Pemantauan mutasi kas harian, pemasukan, dan biaya operasional.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-card)', padding: '6px 14px', borderRadius: '12px', border: '1px solid var(--border)' }}>
             <span style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: '700' }}>TAHUN:</span>
             <select value={selectedYear} onChange={e => setSelectedYear(parseInt(e.target.value))} style={{ background: 'transparent', border: 'none', color: 'var(--accent-1)', fontSize: '14px', fontWeight: '700', cursor: 'pointer', outline: 'none' }}>
                {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
             </select>
          </div>
          <button onClick={() => setShowImportModal(true)} className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '12px' }}>📥 Import</button>
          <button onClick={() => setShowModal(true)} className="btn-primary" style={{ padding: '10px 24px', background: 'var(--accent-1)', color: '#000', fontWeight: '700', borderRadius: '12px' }}>+ Catat Transaksi</button>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <StatCard title="Pemasukan (Debit)" value={formatCurrency(summary.totalDebit)} color="#10b981" delay="delay-1" icon="📥" />
        <StatCard title="Pengeluaran (Kredit)" value={formatCurrency(summary.totalCredit)} color="#ef4444" delay="delay-2" icon="📤" />
        <StatCard title="Saldo Kas Saat Ini" value={formatCurrency(summary.balance)} color="var(--accent-1)" delay="delay-3" icon="⚖️" />
      </div>

      {selectedIds.length > 0 && (
        <div className="card animate-in" style={{ padding: '16px 24px', borderLeft: '4px solid #ef4444', background: 'rgba(239, 68, 68, 0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderRadius: '16px' }}>
           <div style={{ fontWeight: '700', color: '#ef4444' }}>{selectedIds.length} Transaksi Terpilih</div>
           <button onClick={handleBulkDelete} style={{ padding: '8px 20px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: '700', cursor: 'pointer' }}>Hapus Masal</button>
        </div>
      )}

      <div className="card" style={{ padding: '0', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '24px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                <th style={{ padding: '20px 24px', width: '40px' }}><input type="checkbox" checked={expenses.length > 0 && selectedIds.length === expenses.length} onChange={() => { if(selectedIds.length === expenses.length) setSelectedIds([]); else setSelectedIds(expenses.map(e => e.id)) }} /></th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Tanggal</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Kategori</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Keterangan</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Debit</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Kredit</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase', textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ padding: '100px', textAlign: 'center', opacity: 0.5 }}>Memuat arus kas...</td></tr>
              ) : expenses.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: '80px', textAlign: 'center', opacity: 0.4 }}>Belum ada data untuk tahun {selectedYear}.</td></tr>
              ) : expenses.map((exp) => (
                <tr key={exp.id} style={{ borderBottom: '1px solid var(--border)', transition: '0.2s', background: selectedIds.includes(exp.id) ? 'rgba(255,255,255,0.02)' : 'transparent' }} className="hover-row">
                  <td style={{ padding: '24px' }}><input type="checkbox" checked={selectedIds.includes(exp.id)} onChange={() => { setSelectedIds(prev => prev.includes(exp.id) ? prev.filter(i => i !== exp.id) : [...prev, exp.id]) }} /></td>
                  <td style={{ padding: '24px', fontSize: '14px', color: 'var(--text-2)' }}>{formatDate(exp.expenseDate)}</td>
                  <td style={{ padding: '24px' }}>
                    <div style={{ fontWeight: '700', color: 'var(--text-1)', fontSize: '14px' }}>{exp.category}</div>
                    <Badge type={exp.type}>{exp.type === 'DEBIT' ? 'Masuk' : 'Keluar'}</Badge>
                  </td>
                  <td style={{ padding: '24px', fontSize: '13px', color: 'var(--text-2)' }}>
                    {exp.notes}
                    {exp.loan?.member && <div style={{ fontSize: '11px', color: 'var(--accent-1)', marginTop: '4px' }}>👤 {exp.loan.member.name}</div>}
                  </td>
                  <td style={{ padding: '24px', color: '#10b981', fontWeight: '700' }}>{exp.type === 'DEBIT' ? formatCurrency(exp.amount) : "-"}</td>
                  <td style={{ padding: '24px', color: '#ef4444', fontWeight: '700' }}>{exp.type === 'CREDIT' ? formatCurrency(exp.amount) : "-"}</td>
                  <td style={{ padding: '24px', textAlign: 'right' }}>
                    <button onClick={() => handleDelete(exp.id)} style={{ background:'transparent', border:'none', color: '#ef4444', cursor: 'pointer', fontSize: '13px', opacity: 0.6 }}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '440px' }}>
            <h2 style={{ marginBottom: '8px', fontSize: '24px', fontWeight: '800' }}>Catat Arus Kas</h2>
            <p style={{ color: 'var(--text-3)', fontSize: '14px', marginBottom: '32px' }}>Input pemasukan atau pengeluaran kasir.</p>
            
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                 <button type="button" onClick={() => setFormData({...formData, type: 'DEBIT'})} style={{ flex: 1, padding: '12px', borderRadius: '12px', border: '1.5px solid var(--border)', background: formData.type === 'DEBIT' ? 'rgba(16,185,129,0.1)' : 'transparent', color: formData.type === 'DEBIT' ? '#10b981' : 'var(--text-3)', fontWeight: '700', cursor: 'pointer' }}>📥 MASUK</button>
                 <button type="button" onClick={() => setFormData({...formData, type: 'CREDIT'})} style={{ flex: 1, padding: '12px', borderRadius: '12px', border: '1.5px solid var(--border)', background: formData.type === 'CREDIT' ? 'rgba(239,68,68,0.1)' : 'transparent', color: formData.type === 'CREDIT' ? '#ef4444' : 'var(--text-3)', fontWeight: '700', cursor: 'pointer' }}>📤 KELUAR</button>
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Kategori</label>
                <select className="ui-input" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} required>
                  <option value="">-- Pilih Kategori --</option>
                  {dynamicCategories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Tanggal</label>
                  <input className="ui-input" type="date" value={formData.expenseDate} onChange={e => setFormData({...formData, expenseDate: e.target.value})} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nominal (Rp)</label>
                  <input className="ui-input" value={formatNumber(formData.amount)} onChange={e => setFormData({...formData, amount: parseNumber(e.target.value)})} />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Keterangan</label>
                <textarea className="ui-input" style={{ minHeight: '80px' }} value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} placeholder="Catatan transaksi..."></textarea>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: '16px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '16px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '700' }}>Batal</button>
                <button type="submit" style={{ padding: '16px', background: 'var(--accent-1)', border: 'none', borderRadius: '16px', color: '#000', fontWeight: '800', cursor: 'pointer' }}>Simpan Transaksi</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImportModal isOpen={showImportModal} onClose={() => setShowImportModal(false)} onImport={handleImport} title="Arus Kas" expectedHeaders={["Tanggal", "Jenis", "Keterangan", "Kategori", "Nominal"]} />
      
      <style jsx>{`
        .ui-input { width: 100%; padding: 12px 16px; background: rgba(255,255,255,0.02); border: 1px solid var(--border); border-radius: 12px; color: var(--text-1); font-size: 14px; }
        .ui-input:focus { border-color: var(--accent-1); outline: none; background: rgba(255,255,255,0.05); }
        .hover-row:hover { background: rgba(255,255,255,0.02); }
      `}</style>
    </div>
  );
}
