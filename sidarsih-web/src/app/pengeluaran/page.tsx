"use client";

import React, { useState, useEffect } from 'react';
import { fetchApi, endpoints, formatCurrency, formatDate, formatNumber, parseNumber } from '@/lib/api-client';

export default function Pengeluaran() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [summary, setSummary] = useState({ total: 0 });
  
  const [currentExpense, setCurrentExpense] = useState<any>(null);
  const [formData, setFormData] = useState({
    expenseDate: new Date().toISOString().split('T')[0],
    category: "",
    amount: "",
    notes: "",
    hasProof: false,
    inputBy: "Admin"
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchApi(endpoints.pengeluaran);
      setExpenses(res.data.items);
      setSummary({ total: res.data.totalAmount });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
        category: "",
        amount: "",
        notes: "",
        hasProof: false,
        inputBy: "Admin"
      });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleEdit = (exp: any) => {
    setCurrentExpense(exp);
    setFormData({
      expenseDate: new Date(exp.expenseDate).toISOString().split('T')[0],
      category: exp.category,
      amount: exp.amount.toString(),
      notes: exp.notes || "",
      hasProof: exp.hasProof,
      inputBy: exp.inputBy
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus catatan pengeluaran ini?")) return;
    try {
      await fetchApi(`${endpoints.pengeluaran}/${id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const categories = [
    "Honor Pengurus",
    "Perawatan Pipa / Alat",
    "Konsumsi Rapat",
    "Alat Tulis Kantor",
    "Biaya Transport",
    "Lain-lain"
  ];

  return (
    <>
      <div className="animate-in">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '48px' }}>
          <div>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Manajemen Pengeluaran</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Daftar biaya operasional yang dikeluarkan.</p>
          </div>
          <button 
            onClick={() => { setCurrentExpense(null); setFormData({ expenseDate: new Date().toISOString().split('T')[0], category: "", amount: "", notes: "", hasProof: false, inputBy: "Admin" }); setShowModal(true); }}
            style={{ padding: '12px 24px', background: 'var(--danger)', border: 'none', borderRadius: '12px', color: '#fff', fontWeight: '600', cursor: 'pointer' }}
          >
            + Catat Pengeluaran
          </button>
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '24px', marginBottom: '32px' }}>
          <div className="card" style={{ padding: '32px', borderLeft: '4px solid var(--danger)' }}>
            <div style={{ fontSize: '14px', color: 'var(--text-3)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Pengeluaran</div>
            <div style={{ fontSize: '36px', fontWeight: '700', color: 'var(--danger)' }}>{formatCurrency(summary.total)}</div>
          </div>
        </div>

        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Tanggal</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Kategori</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Keterangan</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Nominal</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Memuat data...</td></tr>
              ) : expenses.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Belum ada catatan pengeluaran.</td></tr>
              ) : expenses.map((exp) => (
                <tr key={exp.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '16px 24px', color: 'var(--text-2)' }}>{formatDate(exp.expenseDate)}</td>
                  <td style={{ padding: '16px 24px' }}>
                    <span style={{ padding: '4px 10px', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', borderRadius: '100px', fontSize: '12px', fontWeight: '600' }}>
                      {exp.category}
                    </span>
                  </td>
                  <td style={{ padding: '16px 24px', fontSize: '14px' }}>{exp.notes || "-"}</td>
                  <td style={{ padding: '16px 24px', fontWeight: '700' }}>{formatCurrency(exp.amount)}</td>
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
            <h3 style={{ marginBottom: '24px' }}>{currentExpense ? "Edit Pengeluaran" : "Catat Pengeluaran Baru"}</h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Pilih Kategori</label>
                <select 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)', marginBottom: formData.category === 'Lainnya' ? '12px' : '0' }}
                  value={categories.includes(formData.category) ? formData.category : (formData.category ? 'Lainnya' : '')}
                  required
                  onChange={e => {
                    const val = e.target.value;
                    if (val === 'Lainnya') {
                      setFormData({...formData, category: 'Lainnya'});
                    } else {
                      setFormData({...formData, category: val});
                    }
                  }}
                >
                  <option value="">-- Pilih Kategori --</option>
                  {categories.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value="Lainnya">➕ Tulis Jenis Lainnya...</option>
                </select>

                {(formData.category === 'Lainnya' || !categories.includes(formData.category) && formData.category !== '') && (
                  <input 
                    type="text"
                    placeholder="Tulis kategori baru di sini..."
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formData.category === 'Lainnya' ? '' : formData.category}
                    onChange={e => setFormData({...formData, category: e.target.value})}
                    autoFocus
                  />
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Tanggal</label>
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
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)', minHeight: '80px' }}
                  value={formData.notes}
                  onChange={e => setFormData({...formData, notes: e.target.value})}
                  placeholder="Misal: Beli pipa 2 inch 5 batang"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Nama Penginput</label>
                <input 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={formData.inputBy}
                  onChange={e => setFormData({...formData, inputBy: e.target.value})}
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600', textAlign: 'center' }}>Batal</button>
                <button type="submit" style={{ flex: 1, padding: '14px', background: 'var(--danger)', border: 'none', borderRadius: '100px', color: '#fff', fontWeight: '700', cursor: 'pointer', textAlign: 'center' }}>Simpan Pengeluaran</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
