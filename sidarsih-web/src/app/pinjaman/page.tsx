"use client";
import React, { useEffect, useState } from 'react';
import { fetchApi, endpoints, formatCurrency, formatDate, formatNumber, parseNumber, formatMemberNumber } from '@/lib/api-client';

export default function Pinjaman() {
  const [loans, setLoans] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [showInstallmentModal, setShowInstallmentModal] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<any>(null);

  const [loanForm, setLoanForm] = useState({
    memberId: "",
    disbursementDate: new Date().toISOString().split('T')[0],
    principalAmount: "1000000",
    tenorMonths: "6",
    purpose: ""
  });

  const [installmentForm, setInstallmentForm] = useState({
    paymentDate: new Date().toISOString().split('T')[0],
    principalAmount: "0",
    interestAmount: "0",
    notes: ""
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [loanRes, membersRes] = await Promise.all([
        fetchApi(endpoints.pinjaman),
        fetchApi(endpoints.anggota)
      ]);
      setLoans(loanRes.data);
      setMembers(membersRes.data.filter((m: any) => m.status === 'ACTIVE'));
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

  const handleCreateInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi(endpoints.cicilan, {
        method: 'POST',
        body: JSON.stringify({
          loanId: selectedLoan.id,
          ...installmentForm
        })
      });
      setShowInstallmentModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const openInstallmentModal = (loan: any) => {
    setSelectedLoan(loan);
    const monthlyPrincipal = Math.floor(loan.principalAmount / loan.tenorMonths);
    setInstallmentForm({
      paymentDate: new Date().toISOString().split('T')[0],
      principalAmount: String(monthlyPrincipal),
      interestAmount: "0",
      notes: `Cicilan ke-${loan._count.installments + 1}`
    });
    setShowInstallmentModal(true);
  };

  return (
    <>
      <div className="animate-in">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '48px' }}>
          <div>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Manajemen Pinjaman</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '15px' }}>Kelola pengajuan, pencairan, dan angsuran pinjaman koperasi.</p>
          </div>
          <button 
            onClick={() => setShowLoanModal(true)}
            style={{ padding: '12px 24px', background: 'var(--accent-1)', border: 'none', borderRadius: '12px', color: '#000', fontWeight: '600', cursor: 'pointer' }}
          >
            + Buat Pinjaman Baru
          </button>
        </header>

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
                <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Memuat data...</td></tr>
              ) : loans.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Tidak ada data pinjaman.</td></tr>
              ) : loans.map((loan) => {
                const totalPaid = loan.installments?.reduce((sum: number, inst: any) => sum + inst.principalAmount, 0) || 0;
                const remaining = loan.principalAmount - totalPaid;
                const paidCount = loan.installments?.length || 0;
                
                // Hitung jatuh tempo berikutnya (bulan depan dari cicilan terakhir atau dari tanggal cair)
                const nextDueDate = new Date(loan.disbursementDate);
                nextDueDate.setMonth(nextDueDate.getMonth() + paidCount + 1);
                
                const isOverdue = loan.status === 'ACTIVE' && nextDueDate < new Date();

                return (
                  <tr key={loan.id} style={{ borderBottom: '1px solid var(--border)' }}>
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
                      <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>
                        {paidCount}/{loan.tenorMonths} Cicilan
                      </div>
                    </td>
                    <td style={{ padding: '16px 24px' }}>
                       {loan.status === 'ACTIVE' ? (
                         <>
                           <div style={{ fontSize: '14px', fontWeight: '600', color: isOverdue ? 'var(--danger)' : 'var(--text-1)' }}>
                             {nextDueDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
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
                      {loan.status === 'ACTIVE' && (
                        <button 
                          onClick={() => openInstallmentModal(loan)}
                          style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', padding: '6px 12px', borderRadius: '8px', color: 'var(--text-1)', cursor: 'pointer', fontSize: '12px' }}
                        >
                          Bayar Cicilan
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showLoanModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '24px' }}>Buat Pinjaman Baru</h3>
            <form onSubmit={handleCreateLoan} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
                <button type="button" onClick={() => setShowLoanModal(false)} style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600', textAlign: 'center' }}>Batal</button>
                <button type="submit" style={{ flex: 1, padding: '14px', background: 'var(--accent-1)', border: 'none', borderRadius: '100px', color: '#000', fontWeight: '700', cursor: 'pointer', textAlign: 'center' }}>Cairkan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showInstallmentModal && selectedLoan && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '8px' }}>Bayar Cicilan</h3>
            <p style={{ fontSize: '14px', color: 'var(--text-2)', marginBottom: '24px' }}>{selectedLoan.member.name} - Pokok Rp {selectedLoan.principalAmount.toLocaleString()}</p>
            <form onSubmit={handleCreateInstallment} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Tanggal Bayar</label>
                <input type="date" 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={installmentForm.paymentDate}
                  onChange={e => setInstallmentForm({...installmentForm, paymentDate: e.target.value})}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Nominal Pokok</label>
                  <input type="text" 
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formatNumber(installmentForm.principalAmount)}
                    onChange={e => setInstallmentForm({...installmentForm, principalAmount: parseNumber(e.target.value)})}
                    placeholder="0"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Nominal Jasa/Admin</label>
                  <input type="text" 
                    style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                    value={formatNumber(installmentForm.interestAmount)}
                    onChange={e => setInstallmentForm({...installmentForm, interestAmount: parseNumber(e.target.value)})}
                    placeholder="0"
                  />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>Keterangan</label>
                <input 
                  style={{ width: '100%', padding: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-1)' }}
                  value={installmentForm.notes}
                  onChange={e => setInstallmentForm({...installmentForm, notes: e.target.value})}
                />
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button type="button" onClick={() => setShowInstallmentModal(false)} style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600', textAlign: 'center' }}>Batal</button>
                <button type="submit" style={{ flex: 1, padding: '14px', background: 'var(--success)', border: 'none', borderRadius: '100px', color: '#000', fontWeight: '700', cursor: 'pointer', textAlign: 'center' }}>Simpan Cicilan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
