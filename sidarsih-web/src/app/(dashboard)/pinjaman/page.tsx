"use client";
import React, { useEffect, useState, useMemo } from 'react';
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
    <div style={{ fontSize: '13px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>{title}</div>
    <div style={{ fontSize: '28px', fontWeight: '800', color: color || 'var(--text-1)', marginBottom: '4px' }}>{value}</div>
    <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{subValue}</div>
  </div>
);

const Badge = ({ children, status }: { children: React.ReactNode, status: string }) => {
  const styles: any = {
    ACTIVE: { bg: 'rgba(245, 158, 11, 0.1)', text: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.2)' },
    PAID_OFF: { bg: 'rgba(16, 185, 129, 0.1)', text: '#10b981', border: '1px solid rgba(16, 185, 129, 0.2)' },
    OVERDUE: { bg: 'rgba(239, 68, 68, 0.1)', text: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)' },
    PROBLEM: { bg: 'rgba(139, 92, 246, 0.1)', text: '#8b5cf6', border: '1px solid rgba(139, 92, 246, 0.2)' },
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
      gap: '4px',
      textTransform: 'uppercase'
    }}>
      {status === 'OVERDUE' && '⚠️ '}
      {children}
    </span>
  );
};

export default function Pinjaman() {
  const [loans, setLoans] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [showInstallmentModal, setShowInstallmentModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<any>(null);
  
  // Tabs & Search
  const [activeTab, setActiveTab] = useState<'ALL' | 'ACTIVE' | 'PAID_OFF' | 'OVERDUE'>('ALL');
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Stats
  const [stats, setStats] = useState({
    totalOut: 0,
    totalIn: 0,
    totalRemaining: 0,
    activeCount: 0,
    overdueCount: 0
  });

  const [loanForm, setLoanForm] = useState({
    memberId: "",
    disbursementDate: new Date().toISOString().split('T')[0],
    principalAmount: "1000000",
    tenorMonths: "6",
    purpose: ""
  });
  
  const [editingLoan, setEditingLoan] = useState<any>(null);
  const [expandedLoans, setExpandedLoans] = useState<Set<string>>(new Set());

  // Installment multiple state
  const [installmentsList, setInstallmentsList] = useState<any[]>([]);
  const [installmentForm, setInstallmentForm] = useState({
    paymentDate: new Date().toISOString().split('T')[0],
    principalAmount: "",
    interestAmount: "0",
    notes: ""
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [loanRes, membersRes] = await Promise.all([
        fetchApi(`${endpoints.pinjaman}?limit=5000`),
        fetchApi(`${endpoints.anggota}?limit=1000`)
      ]);
      
      const loansData = loanRes.data || [];
      setLoans(loansData);
      setMembers(membersRes.data.filter((m: any) => m.status === 'ACTIVE'));

      // Stats Calculation
      let totalOut = 0;
      let totalIn = 0;
      let totalRemaining = 0;
      let activeCount = 0;
      let overdueCount = 0;

      loansData.forEach((loan: any) => {
        totalOut += loan.principalAmount;
        const paid = loan.installments?.reduce((sum: number, i: any) => sum + i.principalAmount, 0) || 0;
        totalIn += paid;
        
        const rem = Math.max(0, loan.principalAmount - paid);
        if (loan.status === 'ACTIVE') {
          totalRemaining += rem;
          activeCount++;
          
          // Overdue Check
          const paidCount = loan.installments?.length || 0;
          const nextDueDate = new Date(loan.disbursementDate);
          nextDueDate.setMonth(nextDueDate.getMonth() + paidCount + 1);
          if (nextDueDate < new Date()) overdueCount++;
        }
      });

      setStats({
        totalOut,
        totalIn,
        totalRemaining,
        activeCount,
        overdueCount
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  // -- Filtering Logic (Fixed and Optimized) --
  const filteredLoans = useMemo(() => {
    return loans.filter(loan => {
      // 1. Tab Filter
      if (activeTab === 'ACTIVE' && loan.status !== 'ACTIVE') return false;
      if (activeTab === 'PAID_OFF' && loan.status !== 'PAID_OFF') return false;
      if (activeTab === 'OVERDUE') {
        if (loan.status !== 'ACTIVE') return false;
        const paidCount = loan.installments?.length || 0;
        const nextDueDate = new Date(loan.disbursementDate);
        nextDueDate.setMonth(nextDueDate.getMonth() + paidCount + 1);
        if (nextDueDate >= new Date()) return false;
      }

      // 2. Search Filter (Improved with multi-field search)
      if (search.trim()) {
        const s = search.toLowerCase();
        const memberName = loan.member?.name?.toLowerCase() || "";
        const memberNum = loan.member?.memberNumber?.toLowerCase() || "";
        const purpose = loan.purpose?.toLowerCase() || "";
        const nominal = loan.principalAmount.toString();
        
        return memberName.includes(s) || 
               memberNum.includes(s) || 
               purpose.includes(s) || 
               nominal.includes(s);
      }
      return true;
    });
  }, [loans, activeTab, search]);

  const paginatedLoans = filteredLoans.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const totalPages = Math.ceil(filteredLoans.length / itemsPerPage);

  const toggleExpand = (id: string) => {
    const next = new Set(expandedLoans);
    if (next.has(id)) next.delete(id); else next.add(id);
    setExpandedLoans(next);
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi(endpoints.pinjaman, { method: 'POST', body: JSON.stringify(loanForm) });
      setShowLoanModal(false);
      loadData();
    } catch (err: any) { alert(err.message); }
  };

  const openInstallmentModal = (loan: any) => {
    setSelectedLoan(loan);
    setInstallmentsList([]);
    setInstallmentForm({
      paymentDate: new Date().toISOString().split('T')[0],
      principalAmount: "",
      interestAmount: "0",
      notes: `Cicilan ke-${(loan.installments?.length || 0) + 1}`
    });
    setShowInstallmentModal(true);
  };

  const handleCreateInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const list = installmentsList.length > 0 ? installmentsList : [installmentForm];
      for (const inst of list) {
        await fetchApi(endpoints.cicilan, {
          method: 'POST',
          body: JSON.stringify({ ...inst, loanId: selectedLoan.id })
        });
      }
      setShowInstallmentModal(false);
      loadData();
    } catch (err: any) { alert(err.message); }
  };

  const handleImportLoans = async (data: any[]) => {
    setLoading(true);
    let successCount = 0;
    let failCount = 0;

    try {
      for (const row of data) {
        try {
          // Headers: Nomor Anggota, Tanggal Cair, Nominal Pokok, Tenor, Tujuan
          const memberNumRaw = row["Nomor Anggota"] || row[0];
          const dateRaw = row["Tanggal Cair"] || row[1];
          const principalRaw = row["Nominal Pokok"] || row[2];
          const tenorRaw = row["Tenor"] || row[3];
          const purpose = row["Tujuan"] || row[4];

          if (!memberNumRaw || !principalRaw) continue;

          // Find member
          const memberNum = String(memberNumRaw).replace(/\D/g, '').padStart(2, '0');
          const member = members.find(m => m.memberNumber.includes(memberNum));
          if (!member) {
            console.warn("Member not found for loan import:", memberNum);
            failCount++;
            continue;
          }

          // Parse Date
          let disbursementDate = dateRaw;
          if (typeof dateRaw === 'number') {
             const date = new Date((dateRaw - 25569) * 86400 * 1000);
             disbursementDate = date.toISOString().split('T')[0];
          }

          await fetchApi(endpoints.pinjaman, {
            method: 'POST',
            body: JSON.stringify({
              memberId: member.id,
              disbursementDate,
              principalAmount: parseInt(String(principalRaw).replace(/\D/g, '')) || 0,
              tenorMonths: parseInt(String(tenorRaw)) || 12,
              purpose: purpose || "Import Bulk"
            })
          });
          successCount++;
        } catch (e) {
          console.error("Row import failed:", row, e);
          failCount++;
        }
      }
      alert(`Import Pinjaman Selesai!\nBerhasil: ${successCount}\nGagal: ${failCount}`);
      loadData();
    } catch (err: any) {
      alert("Terjadi kesalahan sistem saat import: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteLoan = async (loan: any) => {
    if (!confirm(`Hapus pinjaman ${loan.member.name}?`)) return;
    try {
      await fetchApi(`${endpoints.pinjaman}/${loan.id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) { alert(err.message); }
  };

  return (
    <div className="animate-in" style={{ paddingBottom: '100px' }}>
      {/* Header Section */}
      <header style={{ marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: '800', letterSpacing: '-0.02em', marginBottom: '8px' }}>Manajemen Pinjaman</h1>
          <p style={{ color: 'var(--text-3)', fontSize: '15px' }}>Kelola arus pinjaman dan pemantauan cicilan anggota koperasi.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={() => setShowImportModal(true)} className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '12px' }}>📥 Import</button>
          <button onClick={() => { setEditingLoan(null); setShowLoanModal(true); }} className="btn-primary" style={{ padding: '10px 24px', background: 'var(--accent-1)', color: '#000', fontWeight: '700', borderRadius: '12px' }}>+ Pinjaman Baru</button>
        </div>
      </header>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '32px' }}>
        <StatCard title="Penyaluran" value={formatCurrency(stats.totalOut)} subValue={`${loans.length} Transaksi`} color="var(--text-1)" delay="delay-1" icon="💰" />
        <StatCard title="Pemulihan" value={formatCurrency(stats.totalIn)} subValue="Pokok terkumpul" color="#10b981" delay="delay-2" icon="📉" />
        <StatCard title="Outstanding" value={formatCurrency(stats.totalRemaining)} subValue="Sisa piutang aktif" color="var(--accent-1)" delay="delay-3" icon="⏳" />
        <StatCard title="Macet" value={stats.overdueCount} subValue="Melewati jadwal" color="#ef4444" delay="delay-4" icon="⚠️" />
      </div>

      {/* Modern Search & Filter Area */}
      <div style={{ marginBottom: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Search Bar - Larger and more prominent */}
        <div style={{ position: 'relative', width: '100%' }}>
          <div style={{ 
            position: 'absolute', 
            left: '20px', 
            top: '50%', 
            transform: 'translateY(-50%)', 
            opacity: 0.5,
            fontSize: '20px'
          }}>🔍</div>
          <input 
            type="text" 
            placeholder="Cari anggota, nomor ID, nominal, atau tujuan..." 
            value={search}
            onChange={(e) => { 
                setSearch(e.target.value); 
                setCurrentPage(1); 
            }}
            style={{ 
                width: '100%', 
                padding: '18px 24px 18px 56px', 
                background: 'var(--bg-card)', 
                border: '2px solid var(--border)', 
                borderRadius: '20px', 
                color: 'var(--text-1)', 
                fontSize: '16px',
                transition: '0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
            }}
            className="search-input"
          />
          {search && (
            <button 
                onClick={() => setSearch('')}
                style={{ 
                    position: 'absolute', 
                    right: '16px', 
                    top: '50%', 
                    transform: 'translateY(-50%)', 
                    background: 'rgba(255,255,255,0.05)', 
                    border: 'none', 
                    color: 'var(--text-3)', 
                    padding: '8px 12px', 
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '12px'
                }}
            >Hapus</button>
          )}
        </div>

        {/* Tab Pills */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          {[
            { id: 'ALL', label: 'Semua', count: loans.length },
            { id: 'ACTIVE', label: 'Aktif', count: stats.activeCount },
            { id: 'PAID_OFF', label: 'Lunas', count: loans.filter(l => l.status === 'PAID_OFF').length },
            { id: 'OVERDUE', label: 'Macet', count: stats.overdueCount }
          ].map((tab) => (
            <button 
              key={tab.id}
              onClick={() => { setActiveTab(tab.id as any); setCurrentPage(1); }}
              style={{ 
                padding: '10px 18px', 
                borderRadius: '14px', 
                border: '1.5px solid',
                borderColor: activeTab === tab.id ? 'var(--accent-1)' : 'var(--border)',
                background: activeTab === tab.id ? 'rgba(var(--accent-1-rgb), 0.1)' : 'var(--bg-card)',
                color: activeTab === tab.id ? 'var(--accent-1)' : 'var(--text-3)',
                fontSize: '14px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: '0.2s'
              }}
            >
              {tab.label}
              <span style={{ 
                  background: activeTab === tab.id ? 'var(--accent-1)' : 'rgba(255,255,255,0.1)', 
                  color: activeTab === tab.id ? '#000' : 'var(--text-3)', 
                  fontSize: '11px', 
                  padding: '2px 8px', 
                  borderRadius: '6px' 
              }}>
                {tab.count}
              </span>
            </button>
          ))}
          
          <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-3)' }}>
             Menyaring <strong style={{ color: 'var(--text-1)' }}>{filteredLoans.length}</strong> data
          </div>
        </div>
      </div>

      {/* Content Table Area */}
      <div className="card" style={{ padding: '0', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '24px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Anggota</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Pinjaman</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Pelunasan</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase' }}>Status</th>
                <th style={{ padding: '20px 24px', fontSize: '12px', color: 'var(--text-3)', fontWeight: '600', textTransform: 'uppercase', textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ padding: '100px', textAlign: 'center', opacity: 0.5 }}>Menyinkronkan data...</td></tr>
              ) : paginatedLoans.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: '80px', textAlign: 'center', opacity: 0.4 }}>Data tidak ditemukan. Cobalah kata kunci lain.</td></tr>
              ) : paginatedLoans.map((loan) => {
                const paid = loan.installments?.reduce((s: number, i: any) => s + i.principalAmount, 0) || 0;
                const rem = Math.max(0, loan.principalAmount - paid);
                const progress = (paid / loan.principalAmount) * 100;
                
                const paidCount = loan.installments?.length || 0;
                const nextDueDate = new Date(loan.disbursementDate);
                nextDueDate.setMonth(nextDueDate.getMonth() + paidCount + 1);
                const isOverdue = loan.status === 'ACTIVE' && nextDueDate < new Date();

                return (
                  <React.Fragment key={loan.id}>
                    <tr style={{ borderBottom: '1px solid var(--border)', transition: '0.2s' }} className="hover-row">
                      <td style={{ padding: '24px' }}>
                        <div style={{ fontWeight: '700', color: 'var(--text-1)', fontSize: '15px' }}>{loan.member?.name || "Member Terhapus"}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{formatMemberNumber(loan.member?.memberNumber)}</div>
                      </td>
                      <td style={{ padding: '24px' }}>
                        <div style={{ fontWeight: '700', color: 'var(--text-1)' }}>{formatCurrency(loan.principalAmount)}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{loan.tenorMonths} Bulan • {loan.interestRate}% Jasa</div>
                      </td>
                      <td style={{ padding: '24px' }}>
                        <div style={{ width: '100%', maxWidth: '160px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '6px' }}>
                            <span style={{ color: 'var(--text-2)' }}>Lunas: <strong>{formatCurrency(paid)}</strong></span>
                            <span style={{ color: 'var(--text-3)' }}>{Math.round(progress)}%</span>
                          </div>
                          <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '100px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${progress}%`, background: progress >= 100 ? '#10b981' : 'var(--accent-1)', transition: '0.8s cubic-bezier(0.4, 0, 0.2, 1)' }}></div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '24px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                          <Badge status={isOverdue ? 'OVERDUE' : loan.status}>
                            {isOverdue ? 'MACET' : loan.status === 'ACTIVE' ? 'BERJALAN' : 'Selesai'}
                          </Badge>
                          {loan.status === 'ACTIVE' && (
                            <div style={{ fontSize: '10px', color: isOverdue ? '#ef4444' : 'var(--text-3)', fontWeight: '600' }}>
                              🗓 {isOverdue ? 'Terlambat!' : `Tempo: ${formatDate(nextDueDate)}`}
                            </div>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '24px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          <button onClick={() => toggleExpand(loan.id)} style={{ padding: '8px 14px', borderRadius: '10px', border: '1.5px solid var(--border)', background: 'transparent', color: 'var(--text-2)', cursor: 'pointer', fontSize: '12px', fontWeight: '600' }}>Riwayat</button>
                          {loan.status === 'ACTIVE' && (
                            <button onClick={() => openInstallmentModal(loan)} style={{ padding: '8px 16px', borderRadius: '10px', border: 'none', background: 'var(--accent-1)', color: '#000', fontWeight: '700', cursor: 'pointer', fontSize: '12px' }}>Bayar</button>
                          )}
                          <button onClick={() => handleDeleteLoan(loan)} style={{ padding: '8px', background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', opacity: 0.5 }}>🗑️</button>
                        </div>
                      </td>
                    </tr>
                    
                    {/* Expanded History */}
                    {expandedLoans.has(loan.id) && (
                      <tr>
                        <td colSpan={5} style={{ padding: '0 24px 24px 24px', background: 'rgba(255,255,255,0.01)' }}>
                          <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border)', borderRadius: '20px', padding: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                               <h4 style={{ fontSize: '13px', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Detail Pembayaran</h4>
                               <div style={{ fontSize: '13px', color: 'var(--text-1)' }}>Cair: <strong>{formatDate(loan.disbursementDate)}</strong></div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
                              {loan.installments?.length > 0 ? loan.installments.map((inst: any, idx: number) => (
                                <div key={inst.id} style={{ padding: '12px 16px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '14px', borderLeft: '3px solid #10b981' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                     <span style={{ fontSize: '10px', color: 'var(--text-3)' }}>#{idx+1}</span>
                                     <span style={{ fontSize: '11px', color: 'var(--text-2)' }}>{formatDate(inst.paymentDate)}</span>
                                  </div>
                                  <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--text-1)' }}>{formatCurrency(inst.principalAmount)}</div>
                                  <div style={{ fontSize: '10px', color: 'var(--text-3)', marginTop: '4px' }}>{inst.notes || 'Pembayaran'}</div>
                                </div>
                              )) : <div style={{ fontSize: '13px', opacity: 0.5, padding: '20px' }}>Belum ada cicilan yang masuk.</div>}
                            </div>
                            
                            {loan.purpose && (
                                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)', fontSize: '12px', color: 'var(--text-3)' }}>
                                   Tujuan: <span style={{ color: 'var(--text-2)' }}>{loan.purpose}</span>
                                </div>
                            )}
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

        {/* Improved Pagination */}
        <div style={{ padding: '24px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-3)' }}>
             Hal <strong style={{ color: 'var(--text-1)' }}>{currentPage}</strong> dari <strong>{totalPages || 1}</strong>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button disabled={currentPage === 1} onClick={() => setCurrentPage(c => c - 1)} className="nav-btn" style={{ padding: '8px 16px', fontSize: '13px' }}>← Sebelumnya</button>
            <button disabled={currentPage >= totalPages} onClick={() => setCurrentPage(c => c + 1)} className="nav-btn" style={{ padding: '8px 16px', fontSize: '13px' }}>Selanjutnya →</button>
          </div>
        </div>
      </div>

      {/* -- Modals (Refined Design) -- */}

      {showLoanModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2 style={{ marginBottom: '8px', fontSize: '24px', fontWeight: '800' }}>Cairkan Pinjaman</h2>
            <p style={{ color: 'var(--text-3)', fontSize: '14px', marginBottom: '32px' }}>Input detail pinjaman anggota koperasi.</p>
            
            <form onSubmit={handleCreateLoan} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="form-group">
                <label>Pilih Anggota</label>
                <select className="ui-input" value={loanForm.memberId} onChange={e => setLoanForm({...loanForm, memberId: e.target.value})} required>
                  <option value="">-- Pilih --</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>[{formatMemberNumber(m.memberNumber)}] {m.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Pokok (Rp)</label>
                  <input className="ui-input" value={formatNumber(loanForm.principalAmount)} onChange={e => setLoanForm({...loanForm, principalAmount: parseNumber(e.target.value)})} />
                </div>
                <div className="form-group">
                  <label>Tenor (Bulan)</label>
                  <input className="ui-input" type="number" value={loanForm.tenorMonths} onChange={e => setLoanForm({...loanForm, tenorMonths: e.target.value})} />
                </div>
              </div>

              <div className="form-group">
                <label>Tanggal Cair</label>
                <input className="ui-input" type="date" value={loanForm.disbursementDate} onChange={e => setLoanForm({...loanForm, disbursementDate: e.target.value})} />
              </div>

              <div className="form-group">
                <label>Tujuan</label>
                <textarea className="ui-input" style={{ minHeight: '80px' }} value={loanForm.purpose} onChange={e => setLoanForm({...loanForm, purpose: e.target.value})} placeholder="Alasan pinjam..."></textarea>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
                <button type="button" onClick={() => setShowLoanModal(false)} style={{ padding: '16px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '16px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '700' }}>Batal</button>
                <button type="submit" style={{ padding: '16px', background: 'var(--accent-1)', border: 'none', borderRadius: '16px', color: '#000', fontWeight: '800', cursor: 'pointer' }}>Konfirmasi Cair</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showInstallmentModal && selectedLoan && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px' }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '22px', fontWeight: '800' }}>Terima Cicilan</h2>
              <p style={{ color: 'var(--text-3)', fontSize: '14px' }}>{selectedLoan.member?.name}</p>
            </div>

            <div style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', marginBottom: '20px', border: '1px solid var(--border)' }}>
               <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-3)' }}>Sisa Pokok:</span>
                  <span style={{ fontWeight: '800', color: 'var(--accent-1)' }}>{formatCurrency(Math.max(0, selectedLoan.principalAmount - (selectedLoan.installments?.reduce((s:number, i:any)=>s+i.principalAmount,0)||0)))}</span>
               </div>
            </div>

            <form onSubmit={handleCreateInstallment} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="form-group">
                    <label>Nominal Pembayaran</label>
                    <input 
                        className="ui-input" 
                        style={{ fontSize: '20px', fontWeight: '800', color: '#10b981' }} 
                        value={formatNumber(installmentForm.principalAmount)} 
                        onChange={e => setInstallmentForm({...installmentForm, principalAmount: parseNumber(e.target.value)})}
                        placeholder="0"
                        autoFocus
                    />
                </div>

                <div className="form-group">
                    <label>Tanggal Bayar</label>
                    <input className="ui-input" type="date" value={installmentForm.paymentDate} onChange={e => setInstallmentForm({...installmentForm, paymentDate: e.target.value})} />
                </div>

                <div className="form-group">
                    <label>Keterangan</label>
                    <input className="ui-input" value={installmentForm.notes} onChange={e => setInstallmentForm({...installmentForm, notes: e.target.value})} placeholder="Input Manual" />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '12px', marginTop: '16px' }}>
                    <button type="button" onClick={() => setShowInstallmentModal(false)} style={{ padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '16px', color: 'var(--text-1)', cursor: 'pointer' }}>Batal</button>
                    <button type="submit" style={{ padding: '14px', background: '#10b981', border: 'none', borderRadius: '16px', color: '#000', fontWeight: '800', cursor: 'pointer' }}>Simpan Cicilan</button>
                </div>
            </form>
          </div>
        </div>
      )}

      <ImportModal isOpen={showImportModal} onClose={() => setShowImportModal(false)} onImport={handleImportLoans} title="Pinjaman" expectedHeaders={["Nomor Anggota", "Tanggal Cair", "Nominal Pokok", "Tenor", "Tujuan"]} />
      
      <style jsx>{`
        .search-input:focus {
          border-color: var(--accent-1) !important;
          background: rgba(255,255,255,0.06) !important;
          box-shadow: 0 0 0 4px rgba(var(--accent-1-rgb), 0.1) !important;
          outline: none;
        }
        .ui-input {
          width: 100%;
          padding: 12px 16px;
          background: rgba(255,255,255,0.02);
          border: 1px solid var(--border);
          border-radius: 12px;
          color: var(--text-1);
          font-size: 14px;
        }
        .form-group label {
          display: block;
          font-size: 12px;
          color: var(--text-3);
          margin-bottom: 6px;
          font-weight: 600;
        }
        .nav-btn {
          padding: 8px 16px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 8px;
          color: var(--text-1);
          cursor: pointer;
        }
        .nav-btn:disabled { opacity: 0.3; cursor: not-allowed; }
        .hover-row:hover { background: rgba(255,255,255,0.02); }
      `}</style>
    </div>
  );
}
