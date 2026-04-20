"use client";
import React, { useEffect, useState } from 'react';
import { fetchApi, endpoints, formatMemberNumber } from '@/lib/api-client';
import ImportModal from '@/components/ImportModal';
import * as XLSX from 'xlsx';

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
    }, search ? 500 : 0);
    return () => clearTimeout(timer);
  }, [search, page]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Convert empty phone to null to avoid unique constraint issues
      const payload = {
        ...formData,
        phone: formData.phone.trim() || null
      };
      
      if (currentMember) {
        await fetchApi(`${endpoints.anggota}/${currentMember.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await fetchApi(endpoints.anggota, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }
      setShowModal(false);
      setCurrentMember(null);
      setFormData({ memberNumber: "", name: "", phone: "", address: "", rw: "", kelurahan: "", status: "ACTIVE" });
      loadMembers();
    } catch (err: any) {
      alert(err.message || "Gagal menyimpan anggota. Pastikan nomor anggota dan WhatsApp belum terdaftar.");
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
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleImport = async (data: any[]) => {
    if (data.length === 0) {
      alert("File kosong atau tidak terbaca.");
      return;
    }
    
    // Check headers
    const firstRow = data[0];
    if (!firstRow.hasOwnProperty("Nomor") || !firstRow.hasOwnProperty("Nama")) {
      alert("Format kolom tidak sesuai. Pastikan ada kolom 'Nomor' dan 'Nama'.");
      return;
    }

    setLoading(true);
    let successCount = 0;
    let failCount = 0;
    
    for (const row of data) {
      try {
        const phoneValue = row["Telepon"] ? String(row["Telepon"]).trim() : null;
        const phone = phoneValue || null; // Convert empty string to null
        await fetchApi(endpoints.anggota, {
          method: 'POST',
          body: JSON.stringify({
            memberNumber: String(row["Nomor"] || ""),
            name: String(row["Nama"] || ""),
            phone,
            rw: String(row["RW"] || ""),
            kelurahan: String(row["Kelurahan"] || "Cilame"),
            address: String(row["Alamat"] || ""),
            status: "ACTIVE"
          })
        });
        successCount++;
      } catch (err) {
        console.error(err);
        failCount++;
      }
    }
    
    alert(`Import selesai. Berhasil: ${successCount}, Gagal: ${failCount} (Mungkin nomor anggota sudah ada).`);
    loadMembers();
    setLoading(false);
  };

  const downloadTemplate = () => {
    const data = [
      { "Nomor": "KPPA-01", "Nama": "Budi Santoso", "Telepon": "812345678", "RW": "01", "Kelurahan": "Cilame", "Alamat": "Komplek ABC Blok D1" },
      { "Nomor": "KPPA-02", "Nama": "Siti Aminah", "Telepon": "898765432", "RW": "05", "Kelurahan": "Cilame", "Alamat": "Jl. Melati No. 12" },
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Anggota");
    XLSX.writeFile(wb, "Template_Anggota.xlsx");
  };

  return (
    <>
      <div className="animate-in">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '48px' }}>
          <div>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Data Anggota KPPA</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Direktori keanggotaan dan status Bot WhatsApp masing-masing anggota.</p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button 
              onClick={() => setShowImportModal(true)}
              style={{ padding: '12px 24px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', color: 'var(--text-1)', fontWeight: '600', cursor: 'pointer' }}
            >
              📥 Import Excel
            </button>
            <button 
              onClick={() => { setCurrentMember(null); setFormData({ memberNumber: "", name: "", phone: "", address: "", rw: "", kelurahan: "", status: "ACTIVE" }); setShowModal(true); }}
              style={{ padding: '12px 24px', background: 'var(--accent-1)', border: 'none', borderRadius: '12px', color: '#000', fontWeight: '600', cursor: 'pointer' }}
            >
              + Tambah Anggota
            </button>
          </div>
        </header>

        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
          <div style={{ padding: '24px', borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
            <input 
              type="text" 
              placeholder="Cari nama atau nomor anggota..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', maxWidth: '400px', padding: '12px 20px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', color: 'var(--text-1)' }}
            />
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px' }}>Nama / No</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px' }}>RW / Kelurahan</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px' }}>WhatsApp</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px' }}>Status</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '1px' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Memuat data...</td></tr>
              ) : members.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Tidak ada data anggota.</td></tr>
              ) : members.map((member) => (
                <tr key={member.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '16px 24px' }}>
                    <div style={{ fontWeight: '600' }}>{member.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{formatMemberNumber(member.memberNumber)}</div>
                  </td>
                  <td style={{ padding: '16px 24px' }}>
                    <div style={{ fontSize: '14px' }}>RW {member.rw || "-"}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{member.kelurahan || "-"}</div>
                  </td>
                  <td style={{ padding: '16px 24px', color: 'var(--text-2)' }}>{member.phone || "-"}</td>
                  <td style={{ padding: '16px 24px' }}>
                    <span style={{ 
                      padding: '4px 10px', 
                      borderRadius: '100px', 
                      fontSize: '11px', 
                      fontWeight: '700',
                      background: member.status === 'ACTIVE' ? 'var(--success-bg)' : 'rgba(255,255,255,0.05)',
                      color: member.status === 'ACTIVE' ? 'var(--success)' : 'var(--text-3)'
                    }}>
                      {member.status}
                    </span>
                  </td>
                  <td style={{ padding: '16px 24px' }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button onClick={() => handleEdit(member)} style={{ background: 'transparent', border: 'none', color: 'var(--accent-1)', cursor: 'pointer', fontSize: '13px' }}>Edit</button>
                      <button onClick={() => handleDelete(member.id)} style={{ background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: '13px' }}>Hapus</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          <div style={{ padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)', borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>
              Menampilkan {members.length} dari {meta.total} Anggota
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                disabled={page <= 1 || loading}
                onClick={() => setPage(page - 1)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: 'transparent', color: page <= 1 ? 'var(--text-3)' : 'var(--text-1)', cursor: page <= 1 ? 'not-allowed' : 'pointer', fontSize: '13px' }}
              >
                Sebelumnya
              </button>
              <div style={{ display: 'flex', alignItems: 'center', paddingLeft: '12px', paddingRight: '12px', fontSize: '13px', color: 'var(--text-2)' }}>
                Halaman {page} dari {meta.totalPages}
              </div>
              <button 
                disabled={page >= meta.totalPages || loading}
                onClick={() => setPage(page + 1)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid var(--border)', background: 'transparent', color: page >= meta.totalPages ? 'var(--text-3)' : 'var(--text-1)', cursor: page >= meta.totalPages ? 'not-allowed' : 'pointer', fontSize: '13px' }}
              >
                Selanjutnya
              </button>
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '24px' }}>{currentMember ? "Edit Anggota" : "Tambah Anggota Baru"}</h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Nomor Anggota</label>
                <input 
                  disabled={!!currentMember}
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={formData.memberNumber}
                  onChange={e => setFormData({...formData, memberNumber: e.target.value})}
                  placeholder="Contoh: A-001"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Nama Lengkap</label>
                <input 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  placeholder="Nama anggota"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>WhatsApp (Tanpa + atau 0 depan)</label>
                <input 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={formData.phone}
                  onChange={e => setFormData({...formData, phone: e.target.value})}
                  placeholder="Contoh: 812345678"
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>RW</label>
                  <input 
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formData.rw}
                    onChange={e => setFormData({...formData, rw: e.target.value})}
                    placeholder="Contoh: 01"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Kelurahan</label>
                  <input 
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formData.kelurahan}
                    onChange={e => setFormData({...formData, kelurahan: e.target.value})}
                    placeholder="Contoh: Cilame"
                  />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Alamat Lengkap (Opsional)</label>
                <textarea 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)', minHeight: '60px' }}
                  value={formData.address}
                  onChange={e => setFormData({...formData, address: e.target.value})}
                />
              </div>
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
        title="Anggota"
        expectedHeaders={["Nomor", "Nama", "Telepon", "RW", "Kelurahan", "Alamat"]}
      />
      <div style={{ position: 'fixed', bottom: '24px', right: '24px' }}>
         <button onClick={downloadTemplate} style={{ padding: '12px 20px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '100px', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
           📄 Download Template Excel
         </button>
      </div>
    </>
  );
}
