'use client';
import React, { useState, useCallback } from 'react';
import * as XLSX from 'xlsx';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (data: any[]) => void;
  title: string;
  expectedHeaders: string[];
}

export default function ImportModal({ isOpen, onClose, onImport, title, expectedHeaders }: ImportModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const processFile = async (selectedFile: File) => {
    setLoading(true);
    try {
      const data = await selectedFile.arrayBuffer();
      const wb = XLSX.read(data, { type: 'array' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      
      // Try with headers first (default)
      let jsonData = XLSX.utils.sheet_to_json(ws, { defval: "" });
      
      // If no data or data looks wrong (keys are just numbers), try without headers
      if (jsonData.length > 0) {
        const firstRow = jsonData[0] as any;
        const keys = Object.keys(firstRow);
        console.log("Sheet parsed with headers. Keys:", keys);
        
        // If keys are just numbers (0, 1, 2...) or data looks like raw values, 
        // the sheet probably has no header row
        const hasProperHeaders = keys.some(k => /[a-zA-Z]/.test(k) && k.length > 1);
        
        if (!hasProperHeaders) {
          console.log("No proper headers detected, trying without headers...");
          // Re-parse without headers - this returns array of arrays
          const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
          // Convert array of arrays to array of objects with numeric keys
          jsonData = rawData.map((row: any) => {
            const obj: any = {};
            row.forEach((val: any, idx: number) => {
              obj[idx] = val;
            });
            return obj;
          });
          console.log("Parsed without headers:", jsonData);
        }
      }
      
      console.log("Final Import Data:", jsonData);
      await onImport(jsonData);
      onClose();
    } catch (err: any) {
      console.error("Import Error:", err);
      alert(`Gagal: ${err.message || "Pastikan format file benar"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = () => {
    if (file) {
      processFile(file);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '500px' }}>
        <h3 style={{ marginBottom: '8px' }}>Import Data {title}</h3>
        <p style={{ fontSize: '14px', color: 'var(--text-2)', marginBottom: '24px' }}>
          Unggah file Excel (.xlsx) atau CSV yang sesuai dengan format template.
        </p>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            border: `2px dashed ${isDragging ? 'var(--accent-1)' : 'var(--border)'}`,
            borderRadius: '20px',
            padding: '40px 20px',
            textAlign: 'center',
            background: isDragging ? 'rgba(79, 172, 254, 0.05)' : 'var(--bg-card)',
            transition: 'all 0.2s ease',
            cursor: 'pointer',
            marginBottom: '20px'
          }}
          onClick={() => document.getElementById('fileInput')?.click()}
        >
          <input
            id="fileInput"
            type="file"
            accept=".xlsx, .xls, .csv"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>📁</div>
          {file ? (
            <div>
              <div style={{ fontWeight: '600', color: 'var(--text-1)' }}>{file.name}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>{(file.size / 1024).toFixed(1)} KB</div>
            </div>
          ) : (
            <div>
              <div style={{ fontWeight: '600', color: 'var(--text-1)' }}>Pilih atau Tarik File</div>
              <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>Excel (.xlsx) atau CSV</div>
            </div>
          )}
        </div>

        <div style={{ marginBottom: '24px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-3)', marginBottom: '8px' }}>Kolom yang dibutuhkan:</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {expectedHeaders.map(h => (
              <span key={h} style={{ fontSize: '11px', background: 'var(--border)', padding: '4px 8px', borderRadius: '4px' }}>{h}</span>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            type="button"
            onClick={onClose}
            style={{ flex: 1, padding: '14px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '100px', color: 'var(--text-1)', cursor: 'pointer', fontWeight: '600', textAlign: 'center' }}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!file || loading}
            style={{
              flex: 1,
              padding: '14px',
              background: !file || loading ? 'var(--border)' : 'var(--accent-1)',
              border: 'none',
              borderRadius: '100px',
              color: '#000',
              fontWeight: '700',
              cursor: !file || loading ? 'default' : 'pointer',
              textAlign: 'center'
            }}
          >
            {loading ? 'Memproses...' : 'Import Sekarang'}
          </button>
        </div>
      </div>
    </div>
  );
}
