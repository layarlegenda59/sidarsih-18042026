"use client";

import React, { useState, useEffect, useRef } from 'react';
import { fetchApi, endpoints, formatCurrency, formatDate, formatNumber, parseNumber, formatMemberNumber } from '@/lib/api-client';

export default function IuranSimpanan() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  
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

  const loadData = async () => {
    setLoading(true);
    try {
      const [iuranRes, simpananRes, membersRes] = await Promise.all([
        fetchApi(endpoints.iuran),
        fetchApi(endpoints.simpanan),
        fetchApi(endpoints.anggota)
      ]);

      const combine = [
        ...iuranRes.data.map((i: any) => ({ ...i, displayType: "Iuran Wajib", id: `i-${i.id}`, rawType: 'IURAN' })),
        ...simpananRes.data.map((s: any) => ({ ...s, displayType: s.savingType === "WAJIB" ? "Simpanan Wajib" : "Simpanan Sukarela", id: `s-${s.id}`, rawType: 'SIMPANAN' }))
      ].sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());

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
      const id = row.id.split('-')[1];
      const endpoint = row.rawType === 'IURAN' ? endpoints.iuran : endpoints.simpanan;
      await fetchApi(`${endpoint}/${id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <>
      <div className="animate-in delay-1">
        <header style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Iuran & Simpanan</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Kelola pencatatan setoran wajib dan sukarela anggota.</p>
          </div>
          <button 
            onClick={() => setShowModal(true)}
            style={{ padding: '12px 24px', background: 'var(--accent-1)', color: '#000', borderRadius: '100px', fontWeight: '600', cursor: 'pointer', border:'none' }}
          >
            + Tambah Manual
          </button>
        </header>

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
              {loading ? (
                <tr><td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Memuat data...</td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Tidak ada data transaksi.</td></tr>
              ) : transactions.map((row) => (
                <tr key={row.id} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.2s' }}>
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
                  onChange={e => setFormData({...formData, type: e.target.value})}
                >
                  <option value="IURAN_WAJIB">Iuran Wajib</option>
                  <option value="SIMPANAN_WAJIB">Simpanan Wajib</option>
                  <option value="SIMPANAN_SUKARELA">Simpanan Sukarela</option>
                </select>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Tanggal Bayar</label>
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
    </>
  );
}
