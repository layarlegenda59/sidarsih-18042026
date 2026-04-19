"use client";
import React, { useEffect, useState, useRef } from 'react';
import { fetchApi, endpoints, formatCurrency, formatMemberNumber } from '@/lib/api-client';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface DanaSimpanan {
  masuk: {
    simpananWajib: number;
    simpananSukarela: number;
    cicilanPinjaman: number;
    total: number;
  };
  keluar: {
    pinjamanCair: number;
    pengeluaranPinjaman: number;
    total: number;
  };
  saldo: number;
}

interface DanaOperasional {
  masuk: {
    iuranWajib: number;
    total: number;
  };
  keluar: {
    pengeluaranOpex: number;
    total: number;
  };
  saldo: number;
}

interface ReportData {
  year: number;
  totalSaldo: number;
  danaSimpanan: DanaSimpanan;
  danaOperasional: DanaOperasional;
}

type PeriodType = 'triwulan1' | 'triwulan2' | 'triwulan3' | 'triwulan4' | 'semester1' | 'semester2' | 'tahunan';

const periodLabels: Record<PeriodType, string> = {
  triwulan1: 'Triwulan I (Jan-Mar)',
  triwulan2: 'Triwulan II (Apr-Jun)',
  triwulan3: 'Triwulan III (Jul-Sep)',
  triwulan4: 'Triwulan IV (Okt-Des)',
  semester1: 'Semester I (Jan-Jun)',
  semester2: 'Semester II (Jul-Des)',
  tahunan: 'Tahunan (Jan-Des)'
};

export default function Laporan() {
  const [type, setType] = useState("ringkasan");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(2023);
  const [exportPeriod, setExportPeriod] = useState<PeriodType>('tahunan');
  const [showExportModal, setShowExportModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await fetchApi(`${endpoints.laporan}?type=${type}&year=${year}`);
      
      // Handle different response structures based on type
      if (type === 'ringkasan') {
        setData(res.data);
      } else {
        // For rekap types, the API returns { data: [...] } or { year, data: [...] }
        setData(res.data?.data || res.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [type, year]);

  const generatePDF = async () => {
    if (!reportRef.current || !data) return;
    
    setIsGenerating(true);
    setShowExportModal(false);
    
    // Wait for modal to close
    await new Promise(resolve => setTimeout(resolve, 300));
    
    try {
      const element = reportRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: element.offsetWidth + 40
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      
      // Calculate dimensions to fit page with margins
      const margin = 20;
      const maxWidth = pdfWidth - (margin * 2);
      const maxHeight = pdfHeight - (margin * 2);
      const ratio = Math.min(maxWidth / imgWidth, maxHeight / imgHeight);
      
      const finalWidth = imgWidth * ratio;
      const finalHeight = imgHeight * ratio;
      const x = (pdfWidth - finalWidth) / 2;
      const y = margin + 20;
      
      // Add header
      pdf.setFontSize(16);
      pdf.setTextColor(0, 0, 0);
      pdf.text('NERACA KEUANGAN KOPERASI FKPPA CIMAHI', pdfWidth / 2, 12, { align: 'center' });
      
      pdf.setFontSize(11);
      pdf.setTextColor(80, 80, 80);
      pdf.text(`Periode: ${periodLabels[exportPeriod]} Tahun ${year}`, pdfWidth / 2, 20, { align: 'center' });
      pdf.text(`Dicetak: ${new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`, pdfWidth / 2, 26, { align: 'center' });
      
      // Add line separator
      pdf.setDrawColor(200, 200, 200);
      pdf.setLineWidth(0.5);
      pdf.line(margin, 30, pdfWidth - margin, 30);
      
      pdf.addImage(imgData, 'PNG', x, y + 10, finalWidth, finalHeight);
      
      pdf.save(`Neraca_${periodLabels[exportPeriod].replace(/\s+/g, '_')}_${year}.pdf`);
    } catch (error) {
      console.error('PDF generation error:', error);
      alert('Gagal membuat PDF. Silakan coba lagi.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="animate-in" style={{ padding: '24px 0' }}>
      {/* Header */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '28px',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '4px', color: 'var(--text-1)' }}>
            Laporan Keuangan
          </h1>
          <p style={{ color: 'var(--text-2)', fontSize: '13px' }}>
            Neraca & Rekapitulasi FKPPA Cimahi
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <select 
            value={year} 
            onChange={e => setYear(parseInt(e.target.value))}
            style={{ 
              padding: '8px 12px', 
              borderRadius: '8px', 
              background: 'var(--bg-card)', 
              border: '1px solid var(--border)', 
              color: 'var(--text-1)',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          
          <button 
            onClick={() => setShowExportModal(true)}
            disabled={isGenerating}
            style={{ 
              padding: '8px 14px', 
              borderRadius: '8px', 
              background: 'var(--accent-1)', 
              border: 'none', 
              color: '#000', 
              cursor: isGenerating ? 'not-allowed' : 'pointer',
              fontWeight: '600',
              fontSize: '13px',
              opacity: isGenerating ? 0.6 : 1
            }}
          >
            {isGenerating ? '⏳ Generating...' : '📄 Export PDF'}
          </button>
          
          <button 
            onClick={loadReport}
            style={{ 
              padding: '8px 12px', 
              borderRadius: '8px', 
              background: 'var(--bg-card)', 
              border: '1px solid var(--border)', 
              color: 'var(--text-1)', 
              cursor: 'pointer',
              fontSize: '13px'
            }}
          >
            🔄
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ 
        display: 'flex', 
        gap: '4px', 
        marginBottom: '20px',
        borderBottom: '1px solid var(--border)'
      }}>
        {[
          { id: 'ringkasan', label: 'Ringkasan' },
          { id: 'rekap-iuran', label: 'Iuran' },
          { id: 'rekap-simpanan', label: 'Simpanan' },
          { id: 'rekap-pinjaman', label: 'Pinjaman' }
        ].map(tab => (
          <button 
            key={tab.id}
            onClick={() => setType(tab.id)}
            style={{ 
              padding: '10px 20px', 
              border: 'none',
              borderBottom: type === tab.id ? '2px solid var(--accent-1)' : '2px solid transparent',
              cursor: 'pointer',
              fontWeight: type === tab.id ? '600' : '400',
              fontSize: '13px',
              background: 'transparent',
              color: type === tab.id ? 'var(--accent-1)' : 'var(--text-2)',
              transition: 'all 0.2s'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="card" style={{ padding: '0', borderRadius: '12px', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-3)' }}>
            <div style={{ fontSize: '32px', marginBottom: '12px' }}>⏳</div>
            <div>Memuat laporan...</div>
          </div>
        ) : !data ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-3)' }}>
            <div style={{ fontSize: '32px', marginBottom: '12px' }}>📭</div>
            <div>Data tidak tersedia.</div>
          </div>
        ) : (
          <div>
            {type === 'ringkasan' && (
              <div ref={reportRef} style={{ padding: '32px', background: '#ffffff' }}>
                {/* Report Header for Print */}
                <div style={{ 
                  textAlign: 'center', 
                  marginBottom: '32px',
                  paddingBottom: '20px',
                  borderBottom: '2px solid #e5e7eb'
                }}>
                  <h2 style={{ 
                    fontSize: '20px', 
                    fontWeight: '700', 
                    marginBottom: '8px',
                    color: '#1f2937'
                  }}>
                    NERACA KEUANGAN KOPERASI FKPPA CIMAHI
                  </h2>
                  <p style={{ 
                    fontSize: '14px', 
                    color: '#6b7280',
                    fontWeight: '500'
                  }}>
                    Tahun {data.year || year}
                  </p>
                </div>

                {/* Total Saldo Card */}
                <div style={{ 
                  padding: '24px', 
                  borderRadius: '8px', 
                  background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', 
                  marginBottom: '28px',
                  textAlign: 'center',
                  color: '#ffffff'
                }}>
                  <div style={{ fontSize: '12px', marginBottom: '8px', opacity: 0.9 }}>
                    TOTAL SALDO KAS KOPERASI
                  </div>
                  <div style={{ fontSize: '32px', fontWeight: '700' }}>
                    {formatCurrency(data.totalSaldo)}
                  </div>
                </div>

                {/* Two Column Layout */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                  {/* Dana Simpanan */}
                  <div>
                    <h3 style={{ 
                      fontSize: '16px', 
                      fontWeight: '700', 
                      marginBottom: '16px',
                      color: '#1f2937',
                      paddingBottom: '12px',
                      borderBottom: '2px solid #10b981'
                    }}>
                      Dana Simpanan
                    </h3>
                    
                    <div style={{ marginBottom: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px', background: '#f9fafb', borderRadius: '6px', marginBottom: '8px' }}>
                        <span style={{ color: '#6b7280', fontSize: '13px' }}>Simpanan Wajib</span>
                        <span style={{ fontWeight: '600', color: '#1f2937' }}>{formatCurrency(data.danaSimpanan?.masuk?.simpananWajib)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px', background: '#f9fafb', borderRadius: '6px', marginBottom: '8px' }}>
                        <span style={{ color: '#6b7280', fontSize: '13px' }}>Simpanan Sukarela</span>
                        <span style={{ fontWeight: '600', color: '#1f2937' }}>{formatCurrency(data.danaSimpanan?.masuk?.simpananSukarela)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px', background: '#f9fafb', borderRadius: '6px', marginBottom: '8px' }}>
                        <span style={{ color: '#6b7280', fontSize: '13px' }}>Cicilan Pinjaman</span>
                        <span style={{ fontWeight: '600', color: '#1f2937' }}>{formatCurrency(data.danaSimpanan?.masuk?.cicilanPinjaman)}</span>
                      </div>
                    </div>

                    <div style={{ padding: '16px', background: '#ecfdf5', borderRadius: '6px', marginBottom: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ color: '#059669', fontSize: '13px', fontWeight: '600' }}>Total Dana Masuk</span>
                        <span style={{ fontWeight: '700', color: '#059669' }}>{formatCurrency(data.danaSimpanan?.masuk?.total)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ color: '#dc2626', fontSize: '13px' }}>Pinjaman Dicairkan</span>
                        <span style={{ fontWeight: '600', color: '#dc2626' }}>{formatCurrency(data.danaSimpanan?.keluar?.pinjamanCair)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ color: '#dc2626', fontSize: '13px' }}>Pengeluaran Pinjaman</span>
                        <span style={{ fontWeight: '600', color: '#dc2626' }}>{formatCurrency(data.danaSimpanan?.keluar?.pengeluaranPinjaman)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '12px', borderTop: '1px solid #d1fae5' }}>
                        <span style={{ color: '#3b82f6', fontSize: '13px', fontWeight: '700' }}>Saldo Dana Simpanan</span>
                        <span style={{ fontWeight: '700', color: '#3b82f6', fontSize: '16px' }}>{formatCurrency(data.danaSimpanan?.saldo)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Dana Operasional */}
                  <div>
                    <h3 style={{ 
                      fontSize: '16px', 
                      fontWeight: '700', 
                      marginBottom: '16px',
                      color: '#1f2937',
                      paddingBottom: '12px',
                      borderBottom: '2px solid #f59e0b'
                    }}>
                      Dana Operasional
                    </h3>

                    <div style={{ padding: '16px', background: '#fef3c7', borderRadius: '6px', marginBottom: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                        <span style={{ color: '#d97706', fontSize: '13px', fontWeight: '600' }}>Iuran Wajib Masuk</span>
                        <span style={{ fontWeight: '700', color: '#d97706', fontSize: '16px' }}>{formatCurrency(data.danaOperasional?.masuk?.iuranWajib)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                        <span style={{ color: '#dc2626', fontSize: '13px' }}>Pengeluaran Operasional</span>
                        <span style={{ fontWeight: '600', color: '#dc2626' }}>{formatCurrency(data.danaOperasional?.keluar?.pengeluaranOpex)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '12px', borderTop: '1px solid #fde68a' }}>
                        <span style={{ color: '#3b82f6', fontSize: '13px', fontWeight: '700' }}>Saldo Dana Operasional</span>
                        <span style={{ fontWeight: '700', color: '#3b82f6', fontSize: '16px' }}>{formatCurrency(data.danaOperasional?.saldo)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div style={{ 
                  marginTop: '32px',
                  paddingTop: '20px',
                  borderTop: '1px solid #e5e7eb',
                  textAlign: 'center',
                  color: '#6b7280',
                  fontSize: '11px'
                }}>
                  <p>Dicetak pada: {new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            )}

            {type === 'rekap-iuran' && (
               <div style={{ overflowX: 'auto', padding: '28px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f3f4f6' }}>
                        <th style={{ padding: '16px 20px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Anggota</th>
                        {Array.from({length:12}, (_, i) => (
                           <th key={i} style={{ padding: '16px 10px', borderBottom: '3px solid #d1d5db', textAlign: 'center', fontWeight: '700', color: '#111827', fontSize: '12px', minWidth: '40px' }}>{i+1}</th>
                        ))}
                        <th style={{ padding: '16px 20px', borderBottom: '3px solid #d1d5db', textAlign: 'right', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                       {Array.isArray(data) && data.length > 0 ? data.map((row: any, i: number) => (
                          <tr key={i} style={{ borderBottom: '2px solid #e5e7eb', backgroundColor: i % 2 === 0 ? '#ffffff' : '#f9fafb' }}>
                             <td style={{ padding: '16px 20px' }}>
                                <div style={{ fontWeight: '700', color: '#111827', fontSize: '14px', marginBottom: '4px' }}>{row.name}</div>
                                <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500' }}>{formatMemberNumber(row.memberNumber)}</div>
                             </td>
                             {row.bulan?.map((b: any, j: number) => (
                                <td key={j} style={{ padding: '16px 10px', textAlign: 'center', fontSize: '16px', fontWeight: '700' }}>
                                   <span style={{ 
                                     display: 'inline-block',
                                     width: '28px',
                                     height: '28px',
                                     lineHeight: '28px',
                                     borderRadius: '50%',
                                     background: b.jumlah > 0 ? '#10b981' : '#e5e7eb',
                                     color: b.jumlah > 0 ? '#ffffff' : '#9ca3af',
                                     fontSize: '14px'
                                   }}>
                                     {b.jumlah > 0 ? "✓" : "-"}
                                   </span>
                                </td>
                             ))}
                             <td style={{ padding: '16px 20px', textAlign: 'right', fontWeight: '700', color: '#111827', fontSize: '14px' }}>{formatCurrency(row.total)}</td>
                          </tr>
                       )) : <tr><td colSpan={14} style={{padding: '48px', textAlign: 'center', color: '#6b7280', fontSize: '14px'}}>Belum ada data iuran untuk tahun ini.</td></tr>}
                    </tbody>
                  </table>
               </div>
            )}

            {type === 'rekap-simpanan' && (
               <div style={{ overflowX: 'auto', padding: '28px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                    <thead>
                       <tr style={{ background: '#f3f4f6' }}>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Anggota</th>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Simpanan Wajib</th>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Simpanan Sukarela</th>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', textAlign: 'right', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total</th>
                       </tr>
                    </thead>
                    <tbody>
                       {Array.isArray(data) && data.length > 0 ? data.map((row: any, i: number) => (
                          <tr key={i} style={{ borderBottom: '2px solid #e5e7eb', backgroundColor: i % 2 === 0 ? '#ffffff' : '#f9fafb' }}>
                             <td style={{ padding: '18px 24px' }}>
                                <div style={{ fontWeight: '700', color: '#111827', fontSize: '15px', marginBottom: '4px' }}>{row.name}</div>
                                <div style={{ color: '#6b7280', fontSize: '13px', fontWeight: '500' }}>{formatMemberNumber(row.memberNumber)}</div>
                             </td>
                             <td style={{ padding: '18px 24px', color: '#1f2937', fontWeight: '600', fontSize: '14px' }}>{formatCurrency(row.simpananWajib)}</td>
                             <td style={{ padding: '18px 24px', color: '#1f2937', fontWeight: '600', fontSize: '14px' }}>{formatCurrency(row.simpananSukarela)}</td>
                             <td style={{ padding: '18px 24px', textAlign: 'right', fontWeight: '800', color: '#111827', fontSize: '15px' }}>{formatCurrency(row.total)}</td>
                          </tr>
                       )) : <tr><td colSpan={4} style={{padding: '48px', textAlign: 'center', color: '#6b7280', fontSize: '14px'}}>Belum ada data simpanan.</td></tr>}
                    </tbody>
                  </table>
               </div>
            )}

            {type === 'rekap-pinjaman' && (
               <div style={{ overflowX: 'auto', padding: '28px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                    <thead>
                       <tr style={{ background: '#f3f4f6' }}>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Anggota</th>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Plafon</th>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Terbayar (Pokok)</th>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Sisa Pokok</th>
                        <th style={{ padding: '18px 24px', borderBottom: '3px solid #d1d5db', fontWeight: '700', color: '#111827', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Status</th>
                       </tr>
                    </thead>
                    <tbody>
                       {Array.isArray(data) && data.length > 0 ? data.map((row: any, i: number) => (
                          <tr key={i} style={{ borderBottom: '2px solid #e5e7eb', backgroundColor: i % 2 === 0 ? '#ffffff' : '#f9fafb' }}>
                             <td style={{ padding: '18px 24px' }}>
                                <div style={{ fontWeight: '700', color: '#111827', fontSize: '15px', marginBottom: '4px' }}>{row.member?.name}</div>
                                <div style={{ color: '#6b7280', fontSize: '12px', fontWeight: '500', marginBottom: '2px' }}>{formatMemberNumber(row.member?.memberNumber)}</div>
                                <div style={{ color: '#9ca3af', fontSize: '11px' }}>Cair: {row.disbursementDate ? new Date(row.disbursementDate).toLocaleDateString('id-ID') : '-'}</div>
                             </td>
                             <td style={{ padding: '18px 24px', color: '#1f2937', fontWeight: '600', fontSize: '14px' }}>{formatCurrency(row.principalAmount)}</td>
                             <td style={{ padding: '18px 24px', color: '#059669', fontWeight: '700', fontSize: '14px' }}>{formatCurrency(row.totalPaid)}</td>
                             <td style={{ padding: '18px 24px', fontWeight: '800', color: '#111827', fontSize: '15px' }}>{formatCurrency(row.remainingPrincipal)}</td>
                             <td style={{ padding: '18px 24px' }}>
                                <span style={{ 
                                  padding: '6px 16px', 
                                  borderRadius: '20px', 
                                  fontSize: '12px', 
                                  fontWeight: '700', 
                                  background: row.status === 'ACTIVE' ? '#fef3c7' : '#ecfdf5', 
                                  color: row.status === 'ACTIVE' ? '#d97706' : '#059669',
                                  border: row.status === 'ACTIVE' ? '2px solid #fcd34d' : '2px solid #34d399',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.5px'
                                }}>
                                   {row.status === 'ACTIVE' ? 'AKTIF' : 'LUNAS'}
                                </span>
                             </td>
                          </tr>
                       )) : <tr><td colSpan={5} style={{padding: '48px', textAlign: 'center', color: '#6b7280', fontSize: '14px'}}>Belum ada data pinjaman.</td></tr>}
                    </tbody>
                  </table>
               </div>
            )}
          </div>
        )}
      </div>

      {/* Export Modal */}
      {showExportModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '32px',
            maxWidth: '420px',
            width: '100%',
            border: '2px solid #e5e7eb',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
          }}>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div style={{ fontSize: '32px', marginBottom: '12px' }}>📄</div>
              <h3 style={{ fontSize: '20px', fontWeight: '800', marginBottom: '8px', color: '#111827' }}>
                Export Neraca ke PDF
              </h3>
              <p style={{ fontSize: '14px', color: '#6b7280', fontWeight: '500' }}>
                Pilih periode laporan yang ingin diexport
              </p>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ 
                display: 'block', 
                fontSize: '13px', 
                fontWeight: '700', 
                marginBottom: '10px', 
                color: '#374151',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                Periode Laporan
              </label>
              <select
                value={exportPeriod}
                onChange={(e) => setExportPeriod(e.target.value as PeriodType)}
                style={{
                  width: '100%',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  background: '#f9fafb',
                  border: '2px solid #d1d5db',
                  color: '#111827',
                  fontSize: '15px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
              >
                <option value="tahunan">📅 Tahunan (Januari - Desember)</option>
                <option value="semester1">📆 Semester I (Januari - Juni)</option>
                <option value="semester2">📆 Semester II (Juli - Desember)</option>
                <option value="triwulan1">🔹 Triwulan I (Januari - Maret)</option>
                <option value="triwulan2">🔹 Triwulan II (April - Juni)</option>
                <option value="triwulan3">🔹 Triwulan III (Juli - September)</option>
                <option value="triwulan4">🔹 Triwulan IV (Oktober - Desember)</option>
              </select>
            </div>

            <div style={{ 
              padding: '16px',
              background: '#eff6ff',
              borderRadius: '10px',
              marginBottom: '24px',
              border: '2px solid #bfdbfe'
            }}>
              <p style={{ fontSize: '13px', color: '#1e40af', fontWeight: '600', margin: 0 }}>
                <span style={{ marginRight: '8px' }}>📁</span>
                File: <span style={{ fontFamily: 'monospace', background: '#dbeafe', padding: '2px 6px', borderRadius: '4px' }}>
                  Neraca_{periodLabels[exportPeriod].replace(/\s+/g, '_')}_{year}.pdf
                </span>
              </p>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setShowExportModal(false)}
                style={{
                  flex: 1,
                  padding: '14px 20px',
                  borderRadius: '10px',
                  background: '#f3f4f6',
                  border: '2px solid #d1d5db',
                  color: '#374151',
                  cursor: 'pointer',
                  fontWeight: '700',
                  fontSize: '14px',
                  transition: 'all 0.2s'
                }}
              >
                Batal
              </button>
              <button
                onClick={generatePDF}
                disabled={isGenerating}
                style={{
                  flex: 1,
                  padding: '14px 20px',
                  borderRadius: '10px',
                  background: '#3b82f6',
                  border: '2px solid #2563eb',
                  color: '#ffffff',
                  cursor: isGenerating ? 'not-allowed' : 'pointer',
                  fontWeight: '700',
                  fontSize: '14px',
                  opacity: isGenerating ? 0.6 : 1,
                  transition: 'all 0.2s'
                }}
              >
                {isGenerating ? '⏳ Generating...' : '�️ Export PDF'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
