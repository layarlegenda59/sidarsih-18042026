export async function fetchApi(endpoint: string, options: RequestInit = {}) {
  const res = await fetch(endpoint, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.message || "Something went wrong");
  }
  return json;
}

export const endpoints = {
  anggota: "/api/anggota",
  iuran: "/api/iuran",
  simpanan: "/api/simpanan",
  pinjaman: "/api/pinjaman",
  cicilan: "/api/cicilan",
  laporan: "/api/laporan",
  pengeluaran: "/api/pengeluaran",
};

export function formatCurrency(amount: any) {
  const num = Number(amount);
  if (isNaN(num) || amount === null || amount === undefined) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(num);
}

export function formatDate(date: string | Date) {
  if (!date) return "-";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "-";
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatNumber(val: string | number) {
  if (val === undefined || val === null || val === "") return "";
  const num = typeof val === "string" ? val.replace(/\D/g, "") : Math.floor(val).toString();
  return num.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function parseNumber(val: string) {
  return val.replace(/\D/g, "");
}

export function formatMemberNumber(num: string | number) {
  if (!num) return "-";
  const n = String(num).replace(/[^0-9]/g, ''); // Ambil angka saja
  return `KPPA-${n.padStart(2, '0')}`;
}
