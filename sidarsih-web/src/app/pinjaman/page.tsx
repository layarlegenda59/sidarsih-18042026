"use client";
import React, { useEffect, useState } from 'react';
import { fetchApi, endpoints, formatCurrency, formatDate, formatNumber, parseNumber, formatMemberNumber } from '@/lib/api-client';
import ImportModal from '@/components/ImportModal';
import * as XLSX from 'xlsx';

export default function Pinjaman() {
  const [loans, setLoans] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [showInstallmentModal, setShowInstallmentModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<any>(null);

  // Statistics summary
  const [stats, setStats] = useState({
    totalPinjamanKeluar: 0,
    totalCicilanMasuk: 0,
    totalSisaPinjaman: 0
  });

  const [loanForm, setLoanForm] = useState({
    memberId: "",
    disbursementDate: new Date().toISOString().split('T')[0],
    principalAmount: "1000000",
    tenorMonths: "6",
    purpose: ""
  });
  const [editingLoan, setEditingLoan] = useState<any>(null);

  const [installmentForm, setInstallmentForm] = useState({
    paymentDate: new Date().toISOString().split('T')[0],
    principalAmount: "",
    interestAmount: "",
    notes: ""
  });

  // Multiple installments state
  const [installmentsList, setInstallmentsList] = useState<any[]>([]);

  // Edit installment states
  const [showEditInstallmentModal, setShowEditInstallmentModal] = useState(false);
  const [editingInstallment, setEditingInstallment] = useState<any>(null);
  const [editInstallmentForm, setEditInstallmentForm] = useState({
    paymentDate: "",
    principalAmount: "",
    interestAmount: "",
    notes: ""
  });

  // Toggle expanded loan rows
  const [expandedLoans, setExpandedLoans] = useState<Set<string>>(new Set());

  const toggleLoanExpand = (loanId: string) => {
    const newExpanded = new Set(expandedLoans);
    if (newExpanded.has(loanId)) {
      newExpanded.delete(loanId);
    } else {
      newExpanded.add(loanId);
    }
    setExpandedLoans(newExpanded);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [loanRes, membersRes] = await Promise.all([
        fetchApi(endpoints.pinjaman),
        fetchApi(`${endpoints.anggota}?limit=1000`) // Fetch all members, not just 20
      ]);
      const loansData = loanRes.data;
      setLoans(loansData);
      setMembers(membersRes.data.filter((m: any) => m.status === 'ACTIVE'));

      // Calculate statistics (hanya pokok, tanpa jasa)
      const totalPinjamanKeluar = loansData.reduce((sum: number, loan: any) => sum + loan.principalAmount, 0);
      const totalCicilanMasuk = loansData.reduce((sum: number, loan: any) => {
        const loanInstallments = loan.installments?.reduce((instSum: number, inst: any) => instSum + inst.principalAmount, 0) || 0;
        return sum + loanInstallments;
      }, 0);
      const totalSisaPinjaman = loansData.reduce((sum: number, loan: any) => {
        const paidPrincipal = loan.installments?.reduce((instSum: number, inst: any) => instSum + inst.principalAmount, 0) || 0;
        return sum + (loan.principalAmount - paidPrincipal);
      }, 0);

      setStats({
        totalPinjamanKeluar,
        totalCicilanMasuk,
        totalSisaPinjaman
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi(endpoints.pinjaman, {
        method: 'POST',
        body: JSON.stringify(loanForm)
      });
      setShowLoanModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleEditLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLoan) return;
    try {
      await fetchApi(`${endpoints.pinjaman}/${editingLoan.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          purpose: loanForm.purpose,
          // Hanya status dan purpose yang bisa di-edit
        })
      });
      setShowLoanModal(false);
      setEditingLoan(null);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteLoan = async (loan: any) => {
    if (!confirm(`Hapus pinjaman ${loan.member.name} sebesar ${formatCurrency(loan.principalAmount)}?\n\nCatatan: Pinjaman yang sudah memiliki cicilan tidak bisa dihapus.`)) return;
    try {
      await fetchApi(`${endpoints.pinjaman}/${loan.id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const openEditModal = (loan: any) => {
    setEditingLoan(loan);
    setLoanForm({
      memberId: loan.memberId,
      disbursementDate: new Date(loan.disbursementDate).toISOString().split('T')[0],
      principalAmount: loan.principalAmount.toString(),
      tenorMonths: loan.tenorMonths.toString(),
      purpose: loan.purpose || ""
    });
    setShowLoanModal(true);
  };

  const handleCreateInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Submit all installments in the list
      const installmentsToSubmit = installmentsList.length > 0 ? installmentsList : [installmentForm];
      
      for (const inst of installmentsToSubmit) {
        await fetchApi(endpoints.cicilan, {
          method: 'POST',
          body: JSON.stringify({
            loanId: selectedLoan.id,
            paymentDate: inst.paymentDate,
            principalAmount: inst.principalAmount,
            interestAmount: "0",
            notes: inst.notes || `Cicilan`
          })
        });
      }
      setShowInstallmentModal(false);
      setInstallmentsList([]);
      setInstallmentForm({
        paymentDate: new Date().toISOString().split('T')[0],
        principalAmount: "",
        interestAmount: "",
        notes: ""
      });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const addInstallmentToList = () => {
    if (!installmentForm.principalAmount || parseInt(installmentForm.principalAmount) <= 0) {
      alert("Nominal Cicilan harus diisi");
      return;
    }
    setInstallmentsList([...installmentsList, { ...installmentForm, id: Date.now() }]);
    // Reset form untuk cicilan berikutnya
    const nextDate = new Date(installmentForm.paymentDate);
    nextDate.setMonth(nextDate.getMonth() + 1);
    setInstallmentForm({
      paymentDate: nextDate.toISOString().split('T')[0],
      principalAmount: "",
      interestAmount: "",
      notes: `Cicilan ke-${installmentsList.length + 2}`
    });
  };

  const removeInstallmentFromList = (id: number) => {
    setInstallmentsList(installmentsList.filter(inst => inst.id !== id));
  };

  // Edit installment handlers
  const openEditInstallmentModal = (installment: any) => {
    setEditingInstallment(installment);
    const dateValue = installment.paymentDate ? new Date(installment.paymentDate) : new Date();
    const validDate = !isNaN(dateValue.getTime()) ? dateValue : new Date();
    setEditInstallmentForm({
      paymentDate: validDate.toISOString().split('T')[0],
      principalAmount: installment.principalAmount?.toString() || "",
      interestAmount: installment.interestAmount?.toString() || "",
      notes: installment.notes || ""
    });
    setShowEditInstallmentModal(true);
  };

  const handleUpdateInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInstallment) return;
    try {
      await fetchApi(`${endpoints.cicilan}/${editingInstallment.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...editInstallmentForm,
          interestAmount: "0"
        })
      });
      setShowEditInstallmentModal(false);
      setEditingInstallment(null);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteInstallment = async (installment: any) => {
    if (!confirm(`Hapus cicilan tanggal ${formatDate(installment.paymentDate)} sebesar Rp ${formatNumber(installment.principalAmount)}?`)) return;
    try {
      await fetchApi(`${endpoints.cicilan}/${installment.id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const openInstallmentModal = (loan: any) => {
    setSelectedLoan(loan);
    setInstallmentsList([]);
    setInstallmentForm({
      paymentDate: new Date().toISOString().split('T')[0],
      principalAmount: "",
      interestAmount: "",
      notes: `Cicilan ke-${loan._count.installments + 1}`
    });
    setShowInstallmentModal(true);
  };

  const handleImport = async (data: any[]) => {
    setLoading(true);
    try {
      for (const row of data) {
        const memberNum = String(row["Nomor Anggota"]).replace(/[^0-9]/g, '');
        const member = members.find(m => String(m.memberNumber).replace(/[^0-9]/g, '') === memberNum);
        
        if (!member) continue;

        const amount = typeof row["Nominal Pokok"] === 'number' ? row["Nominal Pokok"] : parseInt(String(row["Nominal Pokok"]).replace(/\D/g, '')) || 0;
        const date = row["Tanggal Cair"] ? new Date(row["Tanggal Cair"]).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
        
        await fetchApi(endpoints.pinjaman, {
          method: 'POST',
          body: JSON.stringify({
            memberId: member.id,
            principalAmount: amount,
            tenorMonths: String(row["Tenor"] || "6"),
            disbursementDate: date,
            purpose: row["Tujuan"] || "Import"
          })
        });
      }
      alert(`Berhasil mengimport ${data.length} data pinjaman.`);
      loadData();
    } catch (err: any) {
      alert("Gagal import: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadTemplate = () => {
    const data = [
      { "Nomor Anggota": "KPPA-01", "Tanggal Cair": "2024-01-01", "Nominal Pokok": 5000000, "Tenor": 12, "Tujuan": "Modal Usaha" },
      { "Nomor Anggota": "KPPA-02", "Tanggal Cair": "2024-01-05", "Nominal Pokok": 2000000, "Tenor": 6, "Tujuan": "Biaya Sekolah" },
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Pinjaman");
    XLSX.writeFile(wb, "Template_Pinjaman.xlsx");
  };

  return (
    <>
      <div className="animate-in">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '48px' }}>
          <div>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Manajemen Pinjaman</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Kelola pengajuan, pencairan, dan angsuran pinjaman koperasi.</p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button 
              onClick={() => setShowImportModal(true)}
              style={{ padding: '12px 24px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', color: 'var(--text-1)', fontWeight: '600', cursor: 'pointer' }}
            >
              📥 Import Excel
            </button>
            <button 
              onClick={() => { setEditingLoan(null); setLoanForm({ memberId: "", disbursementDate: new Date().toISOString().split('T')[0], principalAmount: "1000000", tenorMonths: "6", purpose: "" }); setShowLoanModal(true); }}
              style={{ padding: '12px 24px', background: 'var(--accent-1)', border: 'none', borderRadius: '12px', color: '#000', fontWeight: '600', cursor: 'pointer' }}
            >
              + Buat Pinjaman Baru
            </button>
          </div>
        </header>

        {/* Statistics Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '32px' }}>
          <div className="card animate-in delay-1" style={{ padding: '24px', borderLeft: '4px solid var(--danger)' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-2)', marginBottom: '8px' }}>Total Pinjaman Keluar</div>
            <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--danger)' }}>{formatCurrency(stats.totalPinjamanKeluar)}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-3)', marginTop: '4px' }}>{loans.length} Pinjaman Aktif</div>
          </div>
          <div className="card animate-in delay-2" style={{ padding: '24px', borderLeft: '4px solid var(--success)' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-2)', marginBottom: '8px' }}>Total Cicilan Masuk</div>
            <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--success)' }}>{formatCurrency(stats.totalCicilanMasuk)}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-3)', marginTop: '4px' }}>Total Pembayaran</div>
          </div>
          <div className="card animate-in delay-3" style={{ padding: '24px', borderLeft: '4px solid var(--accent-1)' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-2)', marginBottom: '8px' }}>Total Sisa Pinjaman</div>
            <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--accent-1)' }}>{formatCurrency(stats.totalSisaPinjaman)}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-3)', marginTop: '4px' }}>Belum Terbayar</div>
          </div>
        </div>

        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Anggota</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Pinjaman</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Sisa Pokok</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Jatuh Tempo</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Status</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Memuat data...</td></tr>
              ) : loans.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Tidak ada data pinjaman.</td></tr>
              ) : loans.map((loan) => {
                const totalPaid = loan.installments?.reduce((sum: number, inst: any) => sum + inst.principalAmount, 0) || 0;
                const remaining = loan.principalAmount - totalPaid;
                const paidCount = loan.installments?.length || 0;
                
                // Hitung jatuh tempo berikutnya (bulan depan dari cicilan terakhir atau dari tanggal cair)
                const nextDueDate = new Date(loan.disbursementDate);
                nextDueDate.setMonth(nextDueDate.getMonth() + paidCount + 1);
                
                const isOverdue = loan.status === 'ACTIVE' && nextDueDate < new Date();

                return (
                  <React.Fragment key={loan.id}>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '16px 24px' }}>
                      <div style={{ fontWeight: '600' }}>{loan.member.name}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{formatMemberNumber(loan.member.memberNumber)}</div>
                    </td>
                    <td style={{ padding: '16px 24px' }}>
                      <div style={{ fontWeight: '600' }}>{formatCurrency(loan.principalAmount)}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{formatDate(loan.disbursementDate)} • {loan.tenorMonths}Bln</div>
                    </td>
                    <td style={{ padding: '16px 24px' }}>
                      <div style={{ fontWeight: '700', color: remaining > 0 ? 'var(--accent-1)' : 'var(--success)' }}>
                        {formatCurrency(remaining)}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-3)', marginBottom: '4px' }}>
                        {paidCount}/{loan.tenorMonths} Cicilan
                      </div>
                      {loan.installments && loan.installments.length > 0 && (
                        <button
                          onClick={() => toggleLoanExpand(loan.id)}
                          style={{
                            fontSize: '11px',
                            padding: '4px 10px',
                            background: expandedLoans.has(loan.id) ? 'rgba(59, 130, 246, 0.2)' : 'rgba(59, 130, 246, 0.1)',
                            border: '1px solid var(--accent-1)',
                            borderRadius: '6px',
                            color: 'var(--accent-1)',
                            cursor: 'pointer',
                            fontWeight: '500',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          {expandedLoans.has(loan.id) ? '▲ Tutup Rincian' : '▼ Lihat Rincian'}
                          <span style={{ fontSize: '10px', opacity: 0.8 }}>({loan.installments.length})</span>
                        </button>
                      )}
                    </td>
                    <td style={{ padding: '16px 24px' }}>
                       {loan.status === 'ACTIVE' ? (
                         <>
                           <div style={{ fontSize: '14px', fontWeight: '600', color: isOverdue ? 'var(--danger)' : 'var(--text-1)' }}>
                              {formatDate(nextDueDate)}
                           </div>
                           <div style={{ fontSize: '11px', color: isOverdue ? 'var(--danger)' : 'var(--text-3)' }}>
                             {isOverdue ? "⚠️ Lewat Jatuh Tempo" : "Jadwal Berikutnya"}
                           </div>
                         </>
                       ) : "-"}
                    </td>
                    <td style={{ padding: '16px 24px' }}>
                      <span style={{ 
                        padding: '4px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: '700',
                        background: loan.status === 'ACTIVE' ? 'var(--warning-bg)' : 'rgba(16, 185, 129, 0.1)',
                        color: loan.status === 'ACTIVE' ? 'var(--warning)' : 'var(--success)'
                      }}>
                        {loan.status === 'ACTIVE' ? 'BERJALAN' : 'LUNAS'}
                      </span>
                    </td>
                    <td style={{ padding: '16px 24px' }}>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {loan.status === 'ACTIVE' && (
                          <button 
                            onClick={() => openInstallmentModal(loan)}
                            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', padding: '6px 12px', borderRadius: '8px', color: 'var(--text-1)', cursor: 'pointer', fontSize: '12px' }}
                          >
                            Bayar Cicilan
                          </button>
                        )}
                        <button 
                          onClick={() => openEditModal(loan)}
                          style={{ background: 'transparent', border: 'none', color: 'var(--accent-1)', cursor: 'pointer', fontSize: '12px' }}
                        >
                          Edit
                        </button>
                        <button 
                          onClick={() => handleDeleteLoan(loan)}
                          style={{ background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: '12px' }}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                  {loan.installments && loan.installments.length > 0 && expandedLoans.has(loan.id) && (
                    <tr style={{ background: 'rgba(0,0,0,0.15)' }}>
                      <td colSpan={6} style={{ padding: '16px 24px' }}>
                        <div style={{ background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border)', overflow: 'hidden' }}>
                          <div style={{ padding: '12px 16px', background: 'rgba(59, 130, 246, 0.1)', borderBottom: '1px solid var(--border)', fontSize: '13px', fontWeight: '600', color: 'var(--text-1)' }}>
                            📋 Riwayat Pembayaran Cicilan ({loan.installments.length}x)
                          </div>
                          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                <th style={{ padding: '10px 16px', fontSize: '12px', color: 'var(--text-3)', textAlign: 'left', fontWeight: '500', width: '60px' }}>No</th>
                                <th style={{ padding: '10px 16px', fontSize: '12px', color: 'var(--text-3)', textAlign: 'left', fontWeight: '500' }}>Tanggal Bayar</th>
                                <th style={{ padding: '10px 16px', fontSize: '12px', color: 'var(--text-3)', textAlign: 'right', fontWeight: '500' }}>Nominal</th>
                                <th style={{ padding: '10px 16px', fontSize: '12px', color: 'var(--text-3)', textAlign: 'left', fontWeight: '500', width: '100px' }}>Aksi</th>
                              </tr>
                            </thead>
                            <tbody>
                              {loan.installments.map((inst: any, idx: number) => (
                                <tr key={inst.id} style={{ borderBottom: idx < loan.installments.length - 1 ? '1px solid var(--border)' : 'none' }}>
                                  <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--text-3)' }}>{idx + 1}</td>
                                  <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--text-1)', fontWeight: '500' }}>{formatDate(inst.paymentDate)}</td>
                                  <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--success)', fontWeight: '600', textAlign: 'right' }}>
                                    {formatCurrency(inst.principalAmount)}
                                  </td>
                                  <td style={{ padding: '12px 16px' }}>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                      <button
                                        onClick={() => openEditInstallmentModal(inst)}
                                        style={{ 
                                          background: 'rgba(59, 130, 246, 0.1)', 
                                          border: 'none', 
                                          color: 'var(--accent-1)', 
                                          cursor: 'pointer', 
                                          fontSize: '12px', 
                                          padding: '6px 10px',
                                          borderRadius: '4px',
                                          fontWeight: '500'
                                        }}
                                        title="Edit"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        onClick={() => handleDeleteInstallment(inst)}
                                        style={{ 
                                          background: 'rgba(239, 68, 68, 0.1)', 
                                          border: 'none', 
                                          color: 'var(--danger)', 
                                          cursor: 'pointer', 
                                          fontSize: '12px', 
                                          padding: '6px 10px',
                                          borderRadius: '4px',
                                          fontWeight: '500'
                                        }}
                                        title="Hapus"
                                      >
                                        Hapus
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showLoanModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '24px' }}>{editingLoan ? "Edit Pinjaman" : "Buat Pinjaman Baru"}</h3>
            <form onSubmit={editingLoan ? handleEditLoan : handleCreateLoan} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {editingLoan ? (
                <div style={{ padding: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '8px' }}>
                  <div style={{ fontSize: '13px', color: 'var(--text-2)', marginBottom: '4px' }}>Anggota</div>
                  <div style={{ fontWeight: '600' }}>[{formatMemberNumber(editingLoan.member?.memberNumber)}] {editingLoan.member?.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-3)', marginTop: '4px' }}>
                    {formatCurrency(editingLoan.principalAmount)} • {editingLoan.tenorMonths} Bulan • {formatDate(editingLoan.disbursementDate)}
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Pilih Anggota</label>
                    <select 
                      style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                      value={loanForm.memberId}
                      required
                      onChange={e => setLoanForm({...loanForm, memberId: e.target.value})}
                    >
                      <option value="">-- Pilih Anggota --</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id}>[{formatMemberNumber(m.memberNumber)}] {m.name}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Pokok Pinjaman</label>
                      <input type="text" 
                        style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                        value={formatNumber(loanForm.principalAmount)}
                        onChange={e => setLoanForm({...loanForm, principalAmount: parseNumber(e.target.value)})}
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Tenor (Bulan)</label>
                      <input type="number" 
                        style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                        value={loanForm.tenorMonths}
                        onChange={e => setLoanForm({...loanForm, tenorMonths: e.target.value})}
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Tanggal Pencairan</label>
                    <input type="date" 
                      style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                      value={loanForm.disbursementDate}
                      onChange={e => setLoanForm({...loanForm, disbursementDate: e.target.value})}
                    />
                  </div>
                </>
              )}
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Tujuan Pinjaman</label>
                <input 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={loanForm.purpose}
                  onChange={e => setLoanForm({...loanForm, purpose: e.target.value})}
                  placeholder="Contoh: Modal Usaha"
                />
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button type="button" onClick={() => { setShowLoanModal(false); setEditingLoan(null); }} style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600', textAlign: 'center' }}>Batal</button>
                <button type="submit" style={{ flex: 1, padding: '14px', background: 'var(--accent-1)', border: 'none', borderRadius: '100px', color: '#000', fontWeight: '700', cursor: 'pointer', textAlign: 'center' }}>{editingLoan ? 'Simpan Perubahan' : 'Cairkan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showInstallmentModal && selectedLoan && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxHeight: '80vh', overflow: 'auto' }}>
            <h3 style={{ marginBottom: '8px' }}>Bayar Cicilan</h3>
            <p style={{ fontSize: '14px', color: 'var(--text-2)', marginBottom: '24px' }}>{selectedLoan.member.name} - Pokok Rp {selectedLoan.principalAmount.toLocaleString()}</p>
            
            {/* Daftar cicilan yang akan ditambahkan */}
            {installmentsList.length > 0 && (
              <div style={{ marginBottom: '20px', padding: '16px', background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: '13px', fontWeight: '600', marginBottom: '12px', color: 'var(--text-1)' }}>
                  Cicilan yang akan disimpan ({installmentsList.length}):
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {installmentsList.map((inst, idx) => (
                    <div key={inst.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '6px' }}>
                      <div style={{ fontSize: '12px' }}>
                        <span style={{ color: 'var(--text-2)' }}>{idx + 1}. {formatDate(inst.paymentDate)}</span>
                        <span style={{ color: 'var(--accent-1)', fontWeight: '600', marginLeft: '8px' }}>
                          Rp {formatNumber(inst.principalAmount)}
                          {inst.interestAmount > 0 && ` + Jasa Rp ${formatNumber(inst.interestAmount)}`}
                        </span>
                      </div>
                      <button 
                        type="button"
                        onClick={() => removeInstallmentFromList(inst.id)}
                        style={{ background: 'transparent', border: 'none', color: 'var(--danger)', fontSize: '11px', cursor: 'pointer', padding: '4px 8px' }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleCreateInstallment} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '13px', color: 'var(--text-2)' }}>Tanggal Bayar</label>
                  <span style={{ fontSize: '11px', color: 'var(--accent-1)', fontWeight: '600' }}>{formatDate(installmentForm.paymentDate)}</span>
                </div>
                <input type="date" 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={installmentForm.paymentDate}
                  onChange={e => setInstallmentForm({...installmentForm, paymentDate: e.target.value})}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Nominal Cicilan</label>
                <input type="text" 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={formatNumber(installmentForm.principalAmount)}
                  onChange={e => setInstallmentForm({...installmentForm, principalAmount: parseNumber(e.target.value)})}
                  placeholder="Isi nominal"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Keterangan</label>
                <input 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={installmentForm.notes}
                  onChange={e => setInstallmentForm({...installmentForm, notes: e.target.value})}
                  placeholder={`Cicilan ke-${selectedLoan._count.installments + installmentsList.length + 1}`}
                />
              </div>
              
              {/* Tombol Tambah Cicilan Lain */}
              <button 
                type="button" 
                onClick={addInstallmentToList}
                style={{ 
                  padding: '12px', 
                  background: 'transparent', 
                  border: '2px dashed var(--border)', 
                  borderRadius: '8px', 
                  color: 'var(--accent-1)', 
                  cursor: 'pointer', 
                  fontWeight: '600',
                  textAlign: 'center',
                  fontSize: '13px'
                }}
              >
                + Tambah Cicilan Lain
              </button>

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button type="button" onClick={() => { setShowInstallmentModal(false); setInstallmentsList([]); }} style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600', textAlign: 'center' }}>Batal</button>
                <button type="submit" style={{ flex: 1, padding: '14px', background: 'var(--success)', border: 'none', borderRadius: '100px', color: '#000', fontWeight: '700', cursor: 'pointer', textAlign: 'center' }}>
                  Simpan {installmentsList.length > 0 ? `(${installmentsList.length}) Cicilan` : 'Cicilan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Installment Modal */}
      {showEditInstallmentModal && editingInstallment && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '8px' }}>Edit Cicilan</h3>
            <p style={{ fontSize: '14px', color: 'var(--text-2)', marginBottom: '24px' }}>
              Edit tanggal atau nominal cicilan
            </p>
            <form onSubmit={handleUpdateInstallment} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '13px', color: 'var(--text-2)' }}>Tanggal Bayar</label>
                  <span style={{ fontSize: '11px', color: 'var(--accent-1)', fontWeight: '600' }}>{formatDate(editInstallmentForm.paymentDate)}</span>
                </div>
                <input type="date" 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={editInstallmentForm.paymentDate}
                  onChange={e => setEditInstallmentForm({...editInstallmentForm, paymentDate: e.target.value})}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Nominal Cicilan</label>
                <input type="text" 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={formatNumber(editInstallmentForm.principalAmount)}
                  onChange={e => setEditInstallmentForm({...editInstallmentForm, principalAmount: parseNumber(e.target.value)})}
                  placeholder="0"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Keterangan</label>
                <input 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={editInstallmentForm.notes}
                  onChange={e => setEditInstallmentForm({...editInstallmentForm, notes: e.target.value})}
                  placeholder="Keterangan cicilan"
                />
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button type="button" onClick={() => { setShowEditInstallmentModal(false); setEditingInstallment(null); }} style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600', textAlign: 'center' }}>Batal</button>
                <button type="submit" style={{ flex: 1, padding: '14px', background: 'var(--accent-1)', border: 'none', borderRadius: '100px', color: '#000', fontWeight: '700', cursor: 'pointer', textAlign: 'center' }}>Simpan Perubahan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImportModal 
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={handleImport}
        title="Pinjaman"
        expectedHeaders={["Nomor Anggota", "Tanggal Cair", "Nominal Pokok", "Tenor", "Tujuan"]}
      />
      <div style={{ position: 'fixed', bottom: '24px', right: '24px' }}>
         <button onClick={downloadTemplate} style={{ padding: '12px 20px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '100px', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
           📄 Download Template Excel
         </button>
      </div>
    </>
  );
}
