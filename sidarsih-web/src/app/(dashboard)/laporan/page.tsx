"use client";
import React, { useEffect, useState, useRef } from 'react';
import { fetchApi, endpoints, formatCurrency, formatMemberNumber } from '@/lib/api-client';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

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
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(new Date().getFullYear());
  const [exportPeriod, setExportPeriod] = useState<PeriodType>('tahunan');
  const [showExportModal, setShowExportModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await fetchApi(`${endpoints.laporan}?type=${type}&year=${year}`);
      if (type === 'ringkasan') setData(res.data);
      else setData(res.data?.data || res.data);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { loadReport(); }, [type, year]);

  const generatePDF = async () => {
    if (!reportRef.current || !data) return;
    setIsGenerating(true);
    setShowExportModal(false);
    await new Promise(r => setTimeout(r, 600)); // Wait for render
    try {
      const element = reportRef.current;
      const canvas = await html2canvas(element, { 
        scale: 2, 
        useCORS: true, 
        backgroundColor: '#ffffff',
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgProps = pdf.getImageProperties(imgData);
      const pdfImgHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      let heightLeft = pdfImgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfImgHeight);
      heightLeft -= pdfHeight;

      while (heightLeft >= 0) {
        position = heightLeft - pdfImgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfImgHeight);
        heightLeft -= pdfHeight;
      }
      
      pdf.save(`Laporan_${type}_${year}.pdf`);
    } catch (e) { 
      console.error(e);
      alert('Gagal membuat PDF. Pastikan data sudah dimuat.'); 
    } finally { setIsGenerating(false); }
  };

  return (
    <div className="animate-in">
      <header style={{ marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '32px', fontWeight: '800', letterSpacing: '-0.01em', marginBottom: '8px' }}>Pusat Laporan</h1>
          <p style={{ color: 'var(--text-3)', fontSize: '15px' }}>Data konsolidasi, neraca keuangan, dan rekapitulasi transaksi koperasi.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <select value={year} onChange={e => setYear(parseInt(e.target.value))} style={{ padding: '10px 16px', borderRadius: '12px', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-1)', fontWeight: '600', cursor: 'pointer', outline: 'none' }}>
            {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button onClick={() => setShowExportModal(true)} disabled={isGenerating} style={{ padding: '10px 24px', borderRadius: '12px', background: 'var(--accent-1)', border: 'none', color: '#000', fontWeight: '700', cursor: isGenerating ? 'not-allowed' : 'pointer', fontSize: '14px' }}>
            {isGenerating ? '⏳ Generating...' : '📄 Download PDF'}
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '32px', background: 'rgba(255,255,255,0.02)', padding: '6px', borderRadius: '16px', border: '1px solid var(--border)', width: 'fit-content' }}>
        {['ringkasan', 'rekap-iuran', 'rekap-simpanan', 'rekap-pinjaman'].map(tab => (
          <button key={tab} onClick={() => setType(tab)} style={{ padding: '10px 24px', borderRadius: '12px', border: 'none', fontSize: '13px', fontWeight: '700', cursor: 'pointer', background: type === tab ? 'rgba(255,255,255,0.08)' : 'transparent', color: type === tab ? 'var(--text-1)' : 'var(--text-3)', transition: '0.2s' }}>
            {tab.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1).replace('rekap', 'Rekap')).join(' ')}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: '0', background: 'transparent', border: 'none', borderRadius: '24px', overflow: 'hidden' }}>
        {loading ? (
             <div style={{ padding: '100px', textAlign: 'center', opacity: 0.5, color: 'var(--text-3)' }}>Menyusun laporan keuangan...</div>
        ) : !data ? (
             <div style={{ padding: '100px', textAlign: 'center', opacity: 0.4, color: 'var(--text-3)' }}>Data tidak tersedia untuk tahun ini.</div>
        ) : (
          <div ref={reportRef} style={{ padding: '0', background: '#fff', borderRadius: '24px', overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,0.1)' }}>
            {type === 'ringkasan' ? (
                <div style={{ background: '#fff', color: '#111', padding: '64px' }}>
                    <div style={{ borderBottom: '2px solid #000', paddingBottom: '24px', marginBottom: '40px', textAlign: 'center' }}>
                        <h2 style={{ fontSize: '22px', fontWeight: '900', color: '#000', margin: '0 0 4px 0', textTransform: 'uppercase' }}>LAPORAN NERACA KEUANGAN</h2>
                        <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#444', margin: '0 0 4px 0' }}>FKPPA CIMAHI</h3>
                        <p style={{ margin: 0, fontWeight: '600', color: '#666', fontSize: '13px' }}>PERIODE TAHUN BUKU {year}</p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '64px' }}>
                        <div>
                            <h3 style={{ fontSize: '14px', fontWeight: '800', borderBottom: '1px solid #ddd', paddingBottom: '10px', marginBottom: '20px', textTransform: 'uppercase', color: '#000' }}>I. SUMBER DANA SIMPANAN</h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '14px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Simpanan Wajib</span><span style={{ fontWeight: '700' }}>{formatCurrency(data.danaSimpanan?.masuk?.simpananWajib)}</span></div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Simpanan Sukarela</span><span style={{ fontWeight: '700' }}>{formatCurrency(data.danaSimpanan?.masuk?.simpananSukarela)}</span></div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Penerimaan Pokok Pinjaman</span><span style={{ fontWeight: '700' }}>{formatCurrency(data.danaSimpanan?.masuk?.cicilanPokok)}</span></div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#ef4444' }}><span>Pengalokasian Pinjaman</span><span>({formatCurrency(data.danaSimpanan?.keluar?.pinjamanCair)})</span></div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '12px', borderTop: '1px solid #ddd', fontWeight: '800', color: '#000' }}>
                                    <span>SALDO DANA SIMPANAN</span>
                                    <span>{formatCurrency(data.danaSimpanan?.saldo)}</span>
                                </div>
                            </div>
                        </div>
                        <div>
                            <h3 style={{ fontSize: '14px', fontWeight: '800', borderBottom: '1px solid #ddd', paddingBottom: '10px', marginBottom: '20px', textTransform: 'uppercase', color: '#000' }}>II. DANA OPERASIONAL</h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '14px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Penerimaan Iuran Wajib</span><span style={{ fontWeight: '700' }}>{formatCurrency(data.danaOperasional?.masuk?.iuranWajib)}</span></div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Penerimaan Lain-lain</span><span style={{ fontWeight: '700' }}>{formatCurrency(data.danaOperasional?.masuk?.pemasukanOpexLainnya)}</span></div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#ef4444' }}><span>Beban Operasional</span><span>({formatCurrency(data.danaOperasional?.keluar?.pengeluaranOpex)})</span></div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '12px', borderTop: '1px solid #ddd', fontWeight: '800', color: '#000' }}>
                                    <span>SALDO DANA OPERASIONAL</span>
                                    <span>{formatCurrency(data.danaOperasional?.saldo)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div style={{ marginTop: '60px', padding: '24px', border: '2px solid #000', borderRadius: '4px', textAlign: 'center' }}>
                        <div style={{ fontSize: '12px', fontWeight: '800', color: '#666', marginBottom: '4px', textTransform: 'uppercase' }}>Total Saldo Kas Konsolidasi (I + II)</div>
                        <div style={{ fontSize: '32px', fontWeight: '900', color: '#000' }}>{formatCurrency(data.totalSaldo)}</div>
                    </div>

                    <div style={{ marginTop: '80px', display: 'flex', justifyContent: 'flex-end' }}>
                        <div style={{ textAlign: 'center', minWidth: '200px' }}>
                            <p style={{ margin: '0 0 80px 0', fontWeight: '700' }}>Ketua FKPPA Cimahi,</p>
                            <div style={{ borderBottom: '1px solid #000', width: '100%' }}></div>
                            <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: '#666' }}>Tanda Tangan & Cap Resmi</p>
                        </div>
                    </div>
                </div>
            ) : (
                <div style={{ overflowX: 'auto', background: '#fff', padding: '24px' }}>
                    <div style={{ marginBottom: '24px', paddingBottom: '16px', borderBottom: '1px solid #eee' }}>
                         <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#000' }}>{type.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1).replace('rekap', 'Rekap')).join(' ')}</h3>
                         <p style={{ fontSize: '12px', color: '#64748b' }}>Data transaksi anggota tahun buku {year}</p>
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', color: '#111' }}>
                        <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                                <th style={{ padding: '20px 24px', fontSize: '12px', color: '#475569', fontWeight: '800', textTransform: 'uppercase', width: '240px' }}>Anggota</th>
                                {type === 'rekap-iuran' && [1,2,3,4,5,6,7,8,9,10,11,12].map(m => (
                                    <th key={m} style={{ padding: '12px 8px', fontSize: '10px', textAlign: 'center', color: '#64748b' }}>B{m}</th>
                                ))}
                                {type === 'rekap-simpanan' && <><th style={{ padding: '24px', fontSize: '12px', color: '#475569' }}>Simp. Wajib</th><th style={{ padding: '24px', fontSize: '12px', color: '#475569' }}>Simp. Sukarela</th></>}
                                {type === 'rekap-pinjaman' && <><th style={{ padding: '24px', fontSize: '12px', color: '#475569' }}>Nominal Pinjaman</th><th style={{ padding: '24px', fontSize: '12px', color: '#475569' }}>Sisa Pokok</th></>}
                                <th style={{ padding: '24px', fontSize: '12px', textAlign: 'right', fontWeight: '800', color: '#475569' }}>TOTAL</th>
                            </tr>
                        </thead>
                        <tbody>
                            {Array.isArray(data) && data.map((row: any, i: number) => (
                                <tr key={i} style={{ borderBottom: '1px solid #f1f5f9', background: i % 2 === 0 ? 'transparent' : '#fcfdfe' }} className="hover-row-light">
                                    <td style={{ padding: '16px 24px' }}>
                                        <div style={{ fontWeight: '700', fontSize: '14px', color: '#0f172a' }}>{row.name || row.member?.name}</div>
                                        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{formatMemberNumber(row.memberNumber || row.member?.memberNumber)}</div>
                                    </td>
                                    {type === 'rekap-iuran' && row.bulan?.map((b: any, j: number) => (
                                        <td key={j} style={{ textAlign: 'center' }}>
                                            <span style={{ 
                                                display: 'inline-flex', width: '22px', height: '22px', alignItems: 'center', justifyContent: 'center',
                                                borderRadius: '50%', background: b.jumlah > 0 ? '#10b981' : '#f1f5f9',
                                                color: b.jumlah > 0 ? '#fff' : '#cbd5e1', fontSize: '11px', fontWeight: '900'
                                            }}>{b.jumlah > 0 ? '✓' : '—'}</span>
                                        </td>
                                    ))}
                                    {type === 'rekap-simpanan' && (
                                        <>
                                            <td style={{ padding: '16px 24px', color: '#334155' }}>{formatCurrency(row.simpananWajib)}</td>
                                            <td style={{ padding: '16px 24px', color: '#334155' }}>{formatCurrency(row.simpananSukarela)}</td>
                                        </>
                                    )}
                                    {type === 'rekap-pinjaman' && (
                                        <>
                                            <td style={{ padding: '16px 24px', color: '#334155' }}>{formatCurrency(row.principalAmount)}</td>
                                            <td style={{ padding: '16px 24px', color: '#0f172a', fontWeight: '700' }}>{formatCurrency(row.remainingPrincipal)}</td>
                                        </>
                                    )}
                                    <td style={{ padding: '16px 24px', textAlign: 'right', fontWeight: '800', color: '#0f172a', fontSize: '14px' }}>
                                        {formatCurrency(row.total || row.principalAmount)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
          </div>
        )}
      </div>

      {showExportModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '400px', textAlign: 'center' }}>
            <h2 style={{ fontSize: '24px', fontWeight: '800', marginBottom: '8px' }}>Ekspor Laporan</h2>
            <p style={{ color: 'var(--text-3)', fontSize: '14px', marginBottom: '32px' }}>Pilih periode untuk dikonversi ke PDF.</p>
            <select className="ui-input" value={exportPeriod} onChange={e => setExportPeriod(e.target.value as any)} style={{ marginBottom: '24px' }}>
                {Object.entries(periodLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <button onClick={() => setShowExportModal(false)} style={{ padding: '16px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '16px', color: 'var(--text-1)', fontWeight: '700', cursor: 'pointer' }}>Batal</button>
                <button onClick={generatePDF} style={{ padding: '16px', background: 'var(--accent-1)', border: 'none', borderRadius: '16px', color: '#000', fontWeight: '800', cursor: 'pointer' }}>Unduh PDF</button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .ui-input { width: 100%; padding: 14px 16px; background: rgba(255,255,255,0.02); border: 1px solid var(--border); border-radius: 12px; color: var(--text-1); font-size: 14px; }
        .hover-row-light:hover { background: #f8fafc !important; }
      `}</style>
    </div>
  );
}
