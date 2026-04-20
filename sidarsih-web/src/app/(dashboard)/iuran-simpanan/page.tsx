"use client";
import React, { useState, useEffect, useMemo } from 'react';
import { fetchApi, endpoints, formatCurrency, formatDate, formatNumber, parseNumber, formatMemberNumber } from '@/lib/api-client';
import ImportModal from '@/components/ImportModal';
import * as XLSX from 'xlsx';

// -- UI Components --

const StatCard = ({ title, value, subValue, icon, color, delay }: any) => (
  <div className={`card animate-in ${delay}`} style={{ 
    padding: '24px', 
    position: 'relative', 
    overflow: 'hidden',
    border: '1px solid var(--border)',
    background: 'linear-gradient(145deg, var(--bg-card), rgba(255,255,255,0.02))'
  }}>
    <div style={{ position: 'absolute', top: '-10px', right: '-10px', fontSize: '64px', opacity: 0.05, color }}>{icon}</div>
    <div style={{ fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>{title}</div>
    <div style={{ fontSize: '24px', fontWeight: '800', color: color || 'var(--text-1)', marginBottom: '4px' }}>{value}</div>
    <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>{subValue}</div>
  </div>
);

const Badge = ({ children, type }: { children: React.ReactNode, type: string }) => {
  const styles: any = {
    IURAN: { bg: 'rgba(16, 185, 129, 0.1)', text: '#10b981', border: '1px solid rgba(16, 185, 129, 0.2)' },
    WAJIB: { bg: 'rgba(245, 158, 11, 0.1)', text: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.2)' },
    SUKARELA: { bg: 'rgba(59, 130, 246, 0.1)', text: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.2)' },
  };
  const s = type.includes('IURAN') ? styles.IURAN : type.includes('WAJIB') ? styles.WAJIB : styles.SUKARELA;
  return (
    <span style={{ 
      padding: '4px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: '700', 
      background: s.bg, color: s.text, border: s.border, display: 'inline-flex', alignItems: 'center', textTransform: 'uppercase'
    }}>{children}</span>
  );
};

export default function IuranSimpanan() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [importYear, setImportYear] = useState(new Date().getFullYear());
  const itemsPerPage = 10;
  
  const [formData, setFormData] = useState({
    memberId: "",
    type: "IURAN_WAJIB",
    amount: "50000",
    paymentDate: new Date().toISOString().split('T')[0],
    periodMonth: new Date().getMonth() + 1,
    periodYear: new Date().getFullYear(),
    paymentMethod: "Tunai",
    notes: ""
  });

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
      ].sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());

      setTransactions(combine);
      setMembers(membersRes.data.filter((m:any) => m.status === 'ACTIVE'));
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const transactionYear = t.periodYear || new Date(t.paymentDate).getFullYear();
      if (transactionYear !== importYear) return false;

      if (search.trim()) {
        const s = search.toLowerCase();
        return (
          t.member?.name?.toLowerCase().includes(s) ||
          t.member?.memberNumber?.toLowerCase().includes(s) ||
          t.displayType?.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [transactions, search, importYear]);

  const paginatedTransactions = filteredTransactions.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage);

  const summary = useMemo(() => {
    return filteredTransactions.reduce((acc: any, t: any) => {
      acc[t.displayType] = (acc[t.displayType] || 0) + Number(t.amount);
      return acc;
    }, {});
  }, [filteredTransactions]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (formData.type === "IURAN_WAJIB") {
        await fetchApi(endpoints.iuran, { method: 'POST', body: JSON.stringify(formData) });
      } else {
        await fetchApi(endpoints.simpanan, { 
          method: 'POST', 
          body: JSON.stringify({ ...formData, savingType: formData.type === "SIMPANAN_WAJIB" ? "WAJIB" : "SUKARELA" }) 
        });
      }
      setShowModal(false);
      loadData();
    } catch (err: any) { alert(err.message); }
  };

  const handleImportTransactions = async (data: any[]) => {
    setLoading(true);
    let successCount = 0;
    let failCount = 0;

    try {
      for (const row of data) {
        try {
          // Headers: Nomor Anggota, Tanggal, Jenis, Nominal
          const memberNumRaw = row["Nomor Anggota"] || row[0];
          const paymentDateRaw = row["Tanggal"] || row[1];
          const typeRaw = String(row["Jenis"] || row[2]).toUpperCase();
          const amountRaw = row["Nominal"] || row[3];

          if (!memberNumRaw || !amountRaw) continue;

          // Find member by number
          const memberNum = String(memberNumRaw).replace(/\D/g, '').padStart(2, '0');
          const member = members.find(m => m.memberNumber.includes(memberNum));
          if (!member) {
            console.warn("Member not found for import:", memberNum);
            failCount++;
            continue;
          }

          // Parse Date
          let paymentDate = paymentDateRaw;
          if (typeof paymentDateRaw === 'number') {
             const date = new Date((paymentDateRaw - 25569) * 86400 * 1000);
             paymentDate = date.toISOString().split('T')[0];
          }
          const dateObj = new Date(paymentDate);

          const payload = {
            memberId: member.id,
            amount: parseInt(String(amountRaw).replace(/\D/g, '')) || 0,
            paymentDate: paymentDate,
            periodMonth: dateObj.getMonth() + 1,
            periodYear: dateObj.getFullYear(),
            paymentMethod: "Import",
            notes: "Import Bulk"
          };

          if (typeRaw.includes("IURAN")) {
            await fetchApi(endpoints.iuran, { method: 'POST', body: JSON.stringify({ ...payload, type: 'IURAN_WAJIB' }) });
          } else {
            const savingType = typeRaw.includes("WAJIB") ? "WAJIB" : "SUKARELA";
            await fetchApi(endpoints.simpanan, { method: 'POST', body: JSON.stringify({ ...payload, savingType }) });
          }
          successCount++;
        } catch (e) {
          console.error("Row import failed:", row, e);
          failCount++;
        }
      }
      alert(`Import Transaksi Selesai!\nBerhasil: ${successCount}\nGagal: ${failCount}`);
      loadData();
    } catch (err: any) {
      alert("Terjadi kesalahan sistem saat import: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (row: any) => {
    if (!confirm('Hapus transaksi ini?')) return;
    try {
      const id = row.id.substring(2);
      const endpoint = row.rawType === 'IURAN' ? endpoints.iuran : endpoints.simpanan;
      await fetchApi(`${endpoint}/${id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) { alert(err.message); }
  };

  return (
    <div className="animate-in">
      <header style={{ marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: '800', letterSpacing: '-0.01em', marginBottom: '8px' }}>Iuran & Simpanan</h1>
          <p style={{ color: 'var(--text-3)', fontSize: '15px' }}>Pemantauan iuran wajib dan simpanan anggota untuk ketahanan modal.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-card)', padding: '6px 14px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-3)', fontWeight: '700', textTransform: 'uppercase' }}>Tahun:</span>
            <select value={importYear} onChange={e => { setImportYear(parseInt(e.target.value)); setPage(1); }} style={{ background: 'transparent', border: 'none', color: 'var(--accent-1)', fontSize: '14px', fontWeight: '700', outline: 'none', cursor: 'pointer' }}>
              {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <button onClick={() => setShowImportModal(true)} className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '12px' }}>📥 Import</button>
          <button onClick={() => setShowModal(true)} className="btn-primary" style={{ padding: '10px 24px', background: 'var(--accent-1)', color: '#000', fontWeight: '700', borderRadius: '12px' }}>+ Catat Transaksi</button>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <StatCard title="Total Iuran Wajib" value={formatCurrency(summary['Iuran Wajib'] || 0)} subValue={`Tahun ${importYear}`} color="#10b981" delay="delay-1" icon="💎" />
        <StatCard title="Simpanan Wajib" value={formatCurrency(summary['Simpanan Wajib'] || 0)} subValue={`Tahun ${importYear}`} color="var(--accent-1)" delay="delay-2" icon="🏦" />
        <StatCard title="Simpanan Sukarela" value={formatCurrency(summary['Simpanan Sukarela'] || 0)} subValue={`Tahun ${importYear}`} color="#3b82f6" delay="delay-3" icon="🛡️" />
      </div>

      <div style={{ marginBottom: '24px' }}>
        <div style={{ position: 'relative', width: '100%' }}>
          <div style={{ position: 'absolute', left: '20px', top: '50%', transform: 'translateY(-50%)', opacity: 0.5, fontSize: '20px' }}>🔍</div>
          <input type="text" placeholder="Cari anggota atau nomor ID..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: '100%', padding: '16px 24px 16px 56px', background: 'var(--bg-card)', border: '2px solid var(--border)', borderRadius: '20px', color: 'var(--text-1)', fontSize: '16px', transition: '0.3s' }} />
          {search && <button onClick={() => setSearch('')} style={{ position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.05)', border: 'none', color: 'var(--text-3)', padding: '8px 12px', borderRadius: '10px', cursor: 'pointer' }}>Hapus</button>}
        </div>
      </div>

      <div className="card" style={{ padding: '0', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '24px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Tanggal</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Anggota</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Jenis Setoran</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Nominal</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase', textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ padding: '100px', textAlign: 'center', opacity: 0.5 }}>Memuat transaksi...</td></tr>
              ) : paginatedTransactions.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: '80px', textAlign: 'center', opacity: 0.4 }}>Belum ada data untuk tahun {importYear}.</td></tr>
              ) : paginatedTransactions.map((row) => (
                <tr key={row.id} style={{ borderBottom: '1px solid var(--border)', transition: '0.2s' }} className="hover-row">
                  <td style={{ padding: '24px', fontSize: '14px', color: 'var(--text-2)' }}>{formatDate(row.paymentDate)}</td>
                  <td style={{ padding: '24px' }}>
                    <div style={{ fontWeight: '700', color: 'var(--text-1)' }}>{row.member?.name}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>{formatMemberNumber(row.member?.memberNumber)}</div>
                  </td>
                  <td style={{ padding: '24px' }}>
                    <Badge type={row.displayType}>{row.displayType}</Badge>
                    {row.periodMonth && <span style={{ fontSize: '11px', color: 'var(--text-3)', marginLeft: '8px' }}>Bln {row.periodMonth}</span>}
                  </td>
                  <td style={{ padding: '24px', fontWeight: '800', color: '#10b981', fontSize: '15px' }}>{formatCurrency(row.amount)}</td>
                  <td style={{ padding: '24px', textAlign: 'right' }}>
                    <button onClick={() => handleDelete(row)} style={{ background:'transparent', border:'none', color: '#ef4444', cursor: 'pointer', fontSize: '13px', opacity: 0.6 }}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ padding: '24px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>Hal <strong>{page}</strong> dari <strong>{totalPages || 1}</strong></div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="nav-btn" style={{ padding: '8px 16px', fontSize: '13px', borderRadius: '10px', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-1)', cursor: 'pointer' }}>Sebelumnya</button>
            <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="nav-btn" style={{ padding: '8px 16px', fontSize: '13px', borderRadius: '10px', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-1)', cursor: 'pointer' }}>Berikutnya</button>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '440px' }}>
            <h2 style={{ marginBottom: '8px', fontSize: '24px', fontWeight: '800' }}>Catat Setoran</h2>
            <p style={{ color: 'var(--text-3)', fontSize: '14px', marginBottom: '32px' }}>Input iuran atau simpanan anggota koperasi.</p>
            
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Pilih Anggota</label>
                <select className="ui-input" value={formData.memberId} onChange={e => setFormData({...formData, memberId: e.target.value})} required>
                  <option value="">-- Pilih --</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>[{formatMemberNumber(m.memberNumber)}] {m.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Jenis</label>
                  <select className="ui-input" value={formData.type} onChange={e => {
                    const newType = e.target.value;
                    let amt = formData.amount;
                    if (newType === 'SIMPANAN_WAJIB') amt = '100000';
                    else if (newType === 'IURAN_WAJIB') amt = '50000';
                    setFormData({...formData, type: newType, amount: amt});
                  }}>
                    <option value="IURAN_WAJIB">Iuran Wajib</option>
                    <option value="SIMPANAN_WAJIB">Simpanan Wajib</option>
                    <option value="SIMPANAN_SUKARELA">Simpanan Sukarela</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nominal (Rp)</label>
                  <input className="ui-input" value={formatNumber(formData.amount)} onChange={e => setFormData({...formData, amount: parseNumber(e.target.value)})} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Tanggal Bayar</label>
                  <input className="ui-input" type="date" value={formData.paymentDate} onChange={e => setFormData({...formData, paymentDate: e.target.value})} />
                </div>
                {formData.type === "IURAN_WAJIB" && (
                    <div>
                        <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Bulan Ke-</label>
                        <select className="ui-input" value={formData.periodMonth} onChange={e => setFormData({...formData, periodMonth: parseInt(e.target.value)})}>
                            {Array.from({length:12}, (_, i) => <option key={i+1} value={i+1}>{i+1}</option>)}
                        </select>
                    </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: '16px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '16px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '700' }}>Batal</button>
                <button type="submit" style={{ padding: '16px', background: 'var(--accent-1)', border: 'none', borderRadius: '16px', color: '#000', fontWeight: '800', cursor: 'pointer' }}>Simpan Setoran</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImportModal isOpen={showImportModal} onClose={() => setShowImportModal(false)} onImport={handleImportTransactions} title="Iuran & Simpanan" expectedHeaders={["Nomor Anggota", "Tanggal", "Jenis", "Nominal"]} />
      
      <style jsx>{`
        .ui-input { width: 100%; padding: 12px 16px; background: rgba(255,255,255,0.02); border: 1px solid var(--border); border-radius: 12px; color: var(--text-1); font-size: 14px; }
        .ui-input:focus { border-color: var(--accent-1); outline: none; background: rgba(255,255,255,0.05); }
        .nav-btn:disabled { opacity: 0.3; cursor: not-allowed; }
        .hover-row:hover { background: rgba(255,255,255,0.02); }
      `}</style>
    </div>
  );
}
