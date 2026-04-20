"use client";
import React, { useEffect, useState, useMemo } from 'react';
import { fetchApi, endpoints, formatMemberNumber } from '@/lib/api-client';
import ImportModal from '@/components/ImportModal';
import * as XLSX from 'xlsx';

// -- UI Components --

const Badge = ({ children, status }: { children: React.ReactNode, status: string }) => {
  const styles: any = {
    ACTIVE: { bg: 'rgba(16, 185, 129, 0.1)', text: '#10b981', border: '1px solid rgba(16, 185, 129, 0.2)' },
    INACTIVE: { bg: 'rgba(255, 255, 255, 0.05)', text: 'var(--text-3)', border: '1px solid var(--border)' },
  };
  const s = styles[status] || styles.ACTIVE;
  return (
    <span style={{ 
      padding: '4px 10px', 
      borderRadius: '8px', 
      fontSize: '11px', 
      fontWeight: '700', 
      background: s.bg, 
      color: s.text, 
      border: s.border,
      display: 'inline-flex',
      alignItems: 'center',
      textTransform: 'uppercase'
    }}>
      {children}
    </span>
  );
};

export default function Anggota() {
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<any>({ totalPages: 1, total: 0 });
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [currentMember, setCurrentMember] = useState<any>(null);
  const [formData, setFormData] = useState({ memberNumber: "", name: "", phone: "", address: "", rw: "", kelurahan: "", status: "ACTIVE" });

  const loadMembers = async () => {
    setLoading(true);
    try {
      // Use higher limit for search if needed, but keeping pagination for Anggota
      const res = await fetchApi(`${endpoints.anggota}?q=${search}&page=${page}&limit=10`);
      setMembers(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMembers();
    }, search ? 400 : 0);
    return () => clearTimeout(timer);
  }, [search, page]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...formData, phone: formData.phone.trim() || null };
      if (currentMember) {
        await fetchApi(`${endpoints.anggota}/${currentMember.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await fetchApi(endpoints.anggota, { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowModal(false);
      loadMembers();
    } catch (err: any) {
      alert(err.message || "Gagal menyimpan anggota.");
    }
  };

  const handleEdit = (member: any) => {
    setCurrentMember(member);
    setFormData({
      memberNumber: member.memberNumber,
      name: member.name,
      phone: member.phone || "",
      address: member.address || "",
      rw: member.rw || "",
      kelurahan: member.kelurahan || "",
      status: member.status
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus anggota ini?")) return;
    try {
      await fetchApi(`${endpoints.anggota}/${id}`, { method: 'DELETE' });
      loadMembers();
    } catch (err: any) { alert(err.message); }
  };

  const handleImportMembers = async (data: any[]) => {
    setLoading(true);
    let successCount = 0;
    let failCount = 0;

    try {
      for (const row of data) {
        try {
          const memberNumberRaw = row["Nomor"] || row[0];
          const name = row["Nama"] || row[1];
          const phoneRaw = row["Telepon"] || row[2];
          const rw = row["RW"] || row[3];
          const kelurahan = row["Kelurahan"] || row[4];
          const address = row["Alamat"] || row[5];

          if (!name) continue;

          // Normalize Member Number
          const memberNumber = String(memberNumberRaw).toUpperCase().startsWith("KPPA-") 
            ? String(memberNumberRaw).toUpperCase() 
            : `KPPA-${String(memberNumberRaw).replace(/\D/g, '').padStart(2, '0')}`;

          await fetchApi(endpoints.anggota, {
            method: 'POST',
            body: JSON.stringify({
              memberNumber,
              name: String(name),
              phone: phoneRaw ? String(phoneRaw).replace(/\D/g, '') : null,
              rw: rw ? String(rw) : null,
              kelurahan: kelurahan ? String(kelurahan) : "Cilame",
              address: address ? String(address) : null,
              status: "ACTIVE"
            })
          });
          successCount++;
        } catch (e) {
          console.error("Row import failed:", row, e);
          failCount++;
        }
      }
      alert(`Import Anggota Selesai!\nBerhasil: ${successCount}\nGagal: ${failCount}`);
      loadMembers();
    } catch (err: any) {
      alert("Terjadi kesalahan sistem saat import: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadTemplate = () => {
    const data = [
      { "Nomor": "A-001", "Nama": "Nama Anggota", "Telepon": "812345678", "RW": "01", "Kelurahan": "Cilame", "Alamat": "Alamat Lengkap" }
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Anggota");
    XLSX.writeFile(wb, "Template_Anggota.xlsx");
  };

  return (
    <div className="animate-in">
      {/* Header Section */}
      <header style={{ marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: '800', letterSpacing: '-0.02em', marginBottom: '8px' }}>Daftar Anggota</h1>
          <p style={{ color: 'var(--text-3)', fontSize: '15px' }}>Kelola direktori keanggotaan dan profil identitas anggota koperasi.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={downloadTemplate} className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '12px', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-3)', fontSize: '13px' }}>📄 Template</button>
          <button onClick={() => setShowImportModal(true)} className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '12px' }}>📥 Import</button>
          <button onClick={() => { setCurrentMember(null); setFormData({ memberNumber: "", name: "", phone: "", address: "", rw: "", kelurahan: "", status: "ACTIVE" }); setShowModal(true); }} className="btn-primary" style={{ padding: '10px 24px', background: 'var(--accent-1)', color: '#000', fontWeight: '700', borderRadius: '12px' }}>+ Tambah Anggota</button>
        </div>
      </header>

      {/* Modern Search Area */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ position: 'relative', width: '100%' }}>
          <div style={{ position: 'absolute', left: '20px', top: '50%', transform: 'translateY(-50%)', opacity: 0.5, fontSize: '20px' }}>🔍</div>
          <input 
            type="text" 
            placeholder="Cari nama, nomor anggota, atau alamat..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ 
                width: '100%', 
                padding: '18px 24px 18px 56px', 
                background: 'var(--bg-card)', 
                border: '2px solid var(--border)', 
                borderRadius: '20px', 
                color: 'var(--text-1)', 
                fontSize: '16px',
                transition: '0.3s'
            }}
          />
          {search && (
            <button 
                onClick={() => setSearch('')}
                style={{ position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.05)', border: 'none', color: 'var(--text-3)', padding: '8px 12px', borderRadius: '10px', cursor: 'pointer' }}
            >Hapus</button>
          )}
        </div>
      </div>

      {/* Content Table Area */}
      <div className="card" style={{ padding: '0', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '24px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Nama & No. Anggota</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>RW / Lokasi</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>WhatsApp</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Status</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase', textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ padding: '100px', textAlign: 'center', opacity: 0.5 }}>Memuat anggota...</td></tr>
              ) : members.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: '80px', textAlign: 'center', opacity: 0.4 }}>Data tidak ditemukan.</td></tr>
              ) : members.map((m) => (
                <tr key={m.id} style={{ borderBottom: '1px solid var(--border)', transition: '0.2s' }} className="hover-row">
                  <td style={{ padding: '24px' }}>
                    <div style={{ fontWeight: '700', color: 'var(--text-1)', fontSize: '15px' }}>{m.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{formatMemberNumber(m.memberNumber)}</div>
                  </td>
                  <td style={{ padding: '24px' }}>
                    <div style={{ fontWeight: '600', color: 'var(--text-2)', fontSize: '14px' }}>RW {m.rw || "-"}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{m.kelurahan || "Cilame"}</div>
                  </td>
                  <td style={{ padding: '24px' }}>
                    <div style={{ fontWeight: '500', color: 'var(--text-2)' }}>{m.phone ? `+62 ${m.phone}` : "-"}</div>
                  </td>
                  <td style={{ padding: '24px' }}>
                    <Badge status={m.status}>{m.status === 'ACTIVE' ? 'Aktif' : 'Non-Aktif'}</Badge>
                  </td>
                  <td style={{ padding: '24px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                      <button onClick={() => handleEdit(m)} style={{ background: 'transparent', border: 'none', color: 'var(--accent-1)', cursor: 'pointer', fontSize: '13px', fontWeight: '600' }}>Edit</button>
                      <button onClick={() => handleDelete(m.id)} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '13px', opacity: 0.7 }}>Hapus</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Improved Pagination */}
        <div style={{ padding: '24px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>
             Hal <strong style={{ color: 'var(--text-1)' }}>{page}</strong> dari <strong>{meta.totalPages || 1}</strong>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="nav-btn" style={{ padding: '8px 16px', fontSize: '13px', borderRadius: '10px', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-1)', cursor: 'pointer' }}>← Sebelumnya</button>
            <button disabled={page >= meta.totalPages} onClick={() => setPage(p => p + 1)} className="nav-btn" style={{ padding: '8px 16px', fontSize: '13px', borderRadius: '10px', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-1)', cursor: 'pointer' }}>Selanjutnya →</button>
          </div>
        </div>
      </div>

      {/* -- Modals -- */}

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2 style={{ marginBottom: '8px', fontSize: '24px', fontWeight: '800' }}>{currentMember ? 'Edit Anggota' : 'Tambah Anggota'}</h2>
            <p style={{ color: 'var(--text-3)', fontSize: '14px', marginBottom: '32px' }}>Input detail informasi identitas anggota koperasi.</p>
            
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nomor Anggota</label>
                <input className="ui-input" disabled={!!currentMember} value={formData.memberNumber} onChange={e => setFormData({...formData, memberNumber: e.target.value})} placeholder="KPPA-..." />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nama Lengkap</label>
                <input className="ui-input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Nama lengkap anggota" />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nomor WhatsApp (Tanpa 0 di depan)</label>
                <input className="ui-input" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="812..." />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>RW</label>
                  <input className="ui-input" value={formData.rw} onChange={e => setFormData({...formData, rw: e.target.value})} placeholder="Contoh: 05" />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>Kelurahan</label>
                  <input className="ui-input" value={formData.kelurahan} onChange={e => setFormData({...formData, kelurahan: e.target.value})} placeholder="Cilame" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: '16px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '16px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '700' }}>Batal</button>
                <button type="submit" style={{ padding: '16px', background: 'var(--accent-1)', border: 'none', borderRadius: '16px', color: '#000', fontWeight: '800', cursor: 'pointer' }}>Simpan Data</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImportModal isOpen={showImportModal} onClose={() => setShowImportModal(false)} onImport={handleImportMembers} title="Anggota" expectedHeaders={["Nomor", "Nama", "Telepon", "RW", "Kelurahan", "Alamat"]} />
      
      <style jsx>{`
        .ui-input {
          width: 100%;
          padding: 12px 16px;
          background: rgba(255,255,255,0.02);
          border: 1px solid var(--border);
          border-radius: 12px;
          color: var(--text-1);
          font-size: 14px;
        }
        .ui-input:focus { border-color: var(--accent-1); outline: none; background: rgba(255,255,255,0.05); }
        .nav-btn:disabled { opacity: 0.3; cursor: not-allowed; }
        .hover-row:hover { background: rgba(255,255,255,0.02); }
      `}</style>
    </div>
  );
}
