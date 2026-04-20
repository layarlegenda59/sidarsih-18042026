// ============================================================
// MODULE: Laporan (Aggregated Financial Reports)
// GET /api/laporan/ringkasan      → ringkasan keuangan (by year)
// GET /api/laporan/rekap-iuran    → rekap iuran per anggota per bulan
// GET /api/laporan/rekap-simpanan → rekap simpanan per anggota
// GET /api/laporan/rekap-pinjaman → rekap pinjaman aktif & lunas
// ============================================================
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { successResponse, serverError } from "@/lib/response";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const year = parseInt(searchParams.get("year") ?? String(new Date().getFullYear()));
    const type = searchParams.get("type") ?? "ringkasan"; // ringkasan | rekap-iuran | rekap-simpanan | rekap-pinjaman

    if (type === "ringkasan") {
      // ---- Ringkasan keuangan tahunan ----
      // Logika: Dana Simpanan (SW+SS+Cicilan) untuk Pinjaman Anggota
      //          Dana Operasional (Iuran Wajib) untuk Pengeluaran lainnya
      const dateFrom = new Date(`${year}-01-01`);
      const dateTo = new Date(`${year + 1}-01-01`);

      const [
        totalIuran,
        totalSimpananWajib,
        totalSimpananSukarela,
        totalCicilan,
        totalCicilanPokok,
        totalCicilanJasa,
        totalPengeluaranOpex,
        totalPemasukanOpex, // NEW: dari Expense tipe DEBIT
        disbursedLoans,     // Shifted down
        activeLoans,        // Shifted down
        totalMembers,       // Shifted down
        newMembers,         // Shifted down
      ] = await Promise.all([
        prisma.dues.aggregate({ where: { periodYear: year }, _sum: { amount: true } }),
        prisma.saving.aggregate({ where: { savingType: "WAJIB", paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { amount: true } }),
        prisma.saving.aggregate({ where: { savingType: "SUKARELA", paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { amount: true } }),
        prisma.loanInstallment.aggregate({ where: { paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { totalAmount: true } }),
        prisma.loanInstallment.aggregate({ where: { paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { principalAmount: true } }),
        prisma.loanInstallment.aggregate({ where: { paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { interestAmount: true } }),
        // Pengeluaran operasional (semua pengeluaran masuk Dana Operasional)
        prisma.expense.aggregate({ where: { expenseDate: { gte: dateFrom, lt: dateTo }, type: "CREDIT", category: { not: "Pinjaman Anggota" } }, _sum: { amount: true } }),
        // Pemasukan operasional tambahan (Arus Kas DEBIT yang tidak terduplikasi ke Iuran/Simpanan/Cicilan)
        prisma.expense.aggregate({ 
          where: { 
            expenseDate: { gte: dateFrom, lt: dateTo }, 
            type: "DEBIT", 
            category: { 
              notIn: [
                "Partisipasi Anggota", 
                "Iuran Partisipasi Acara", 
                "Iuran Wajib", 
                "Simpanan Wajib", 
                "Simpanan Sukarela", 
                "Cicilan Pinjaman"
              ] 
            } 
          }, 
          _sum: { amount: true } 
        }),
        prisma.loan.aggregate({ where: { disbursementDate: { gte: dateFrom, lt: dateTo } }, _sum: { principalAmount: true } }),
        prisma.loan.count({ where: { status: "ACTIVE" } }),
        prisma.member.count({ where: { status: "ACTIVE" } }),
        prisma.member.count({ where: { createdAt: { gte: dateFrom, lt: dateTo } } }),
      ]);

      const iuranWajib = totalIuran._sum.amount ?? 0;
      const simpananWajib = totalSimpananWajib._sum.amount ?? 0;
      const simpananSukarela = totalSimpananSukarela._sum.amount ?? 0;
      const cicilanPokok = totalCicilanPokok._sum.principalAmount ?? 0;

      // Filter kategori penarikan simpanan di Arus Kas (CREDIT)
      const withdrawalCategories = ["Penarikan Simpanan", "Pengembalian Simpanan", "Tarik Tunai Simpanan"];
      
      const [dataSimpananKeluarLainnya, realPengeluaranOpex] = await Promise.all([
        prisma.expense.aggregate({ 
          where: { 
            expenseDate: { gte: dateFrom, lt: dateTo }, 
            type: "CREDIT", 
            category: { in: withdrawalCategories } 
          }, 
          _sum: { amount: true } 
        }),
        prisma.expense.aggregate({ 
          where: { 
            expenseDate: { gte: dateFrom, lt: dateTo }, 
            type: "CREDIT", 
            category: { notIn: ["Pinjaman Anggota", ...withdrawalCategories] } 
          }, 
          _sum: { amount: true } 
        })
      ]);

      const tarikSimpanan = dataSimpananKeluarLainnya._sum.amount ?? 0;
      const pengeluaranOpex = realPengeluaranOpex._sum.amount ?? 0;
      const pemasukanOpexLainnya = totalPemasukanOpex._sum.amount ?? 0;
      const pinjamanCair = disbursedLoans._sum.principalAmount ?? 0;

      // --- LOGIKA SIDARSIH (Dana Mandiri 0% Jasa) ---
      
      // 1. Dana Pinjaman (Sumber: Simpanan Wajib & Sukarela)
      const danaSimpananMasuk = simpananWajib + simpananSukarela + cicilanPokok;
      const danaSimpananKeluar = pinjamanCair + tarikSimpanan;
      const saldoDanaSimpanan = danaSimpananMasuk - danaSimpananKeluar;

      // 2. Dana Operasional (Sumber: Iuran Wajib & Partisipasi)
      const danaOperasionalMasuk = iuranWajib + pemasukanOpexLainnya;
      const danaOperasionalKeluar = pengeluaranOpex;
      const saldoDanaOperasional = danaOperasionalMasuk - danaOperasionalKeluar;

      const [
        allTimeIuran,
        allTimeSimpananWajib,
        allTimeSimpananSukarela,
        allTimeCicilanPokok,
        allTimePengeluaranOpex,
        allTimePemasukanOpex,
        allTimeDisbursedLoans,
      ] = await Promise.all([
        prisma.dues.aggregate({ _sum: { amount: true } }),
        prisma.saving.aggregate({ where: { savingType: "WAJIB" }, _sum: { amount: true } }),
        prisma.saving.aggregate({ where: { savingType: "SUKARELA" }, _sum: { amount: true } }),
        prisma.loanInstallment.aggregate({ _sum: { principalAmount: true } }),
        // Semua pengeluaran (Kredit) kecuali pinjaman
        prisma.expense.aggregate({ where: { type: "CREDIT", category: { not: "Pinjaman Anggota" } }, _sum: { amount: true } }),
        // Semua pemasukan (Debit) kecuali yang sudah tercatat di iuran/partisipasi
        prisma.expense.aggregate({ where: { type: "DEBIT", category: { notIn: ["Partisipasi Anggota", "Iuran Partisipasi Acara", "Iuran Wajib", "Simpanan Wajib", "Simpanan Sukarela", "Cicilan Pinjaman"] } }, _sum: { amount: true } }),
        prisma.loan.aggregate({ _sum: { principalAmount: true } }),
      ]);

      const cumulativeDanaSimpananMasuk = (allTimeSimpananWajib._sum.amount ?? 0) + (allTimeSimpananSukarela._sum.amount ?? 0) + (allTimeCicilanPokok._sum.principalAmount ?? 0);
      const cumulativeDanaSimpananKeluar = (allTimeDisbursedLoans._sum.principalAmount ?? 0) + 0; // Tambah tarik simpanan all-time jika ada
      const cumulativeDanaOperasionalMasuk = (allTimeIuran._sum.amount ?? 0) + (allTimePemasukanOpex._sum.amount ?? 0);
      const cumulativeDanaOperasionalKeluar = (allTimePengeluaranOpex._sum.amount ?? 0);

      const allTimeTotalSaldo = (cumulativeDanaSimpananMasuk - cumulativeDanaSimpananKeluar) + (cumulativeDanaOperasionalMasuk - cumulativeDanaOperasionalKeluar);

      return successResponse({
        year,
        danaSimpanan: {
          masuk: {
            simpananWajib,
            simpananSukarela,
            cicilanPokok,
            total: danaSimpananMasuk,
          },
          keluar: {
            pinjamanCair,
            tarikSimpanan,
            total: danaSimpananKeluar,
          },
          saldo: saldoDanaSimpanan,
        },
        danaOperasional: {
          masuk: {
            iuranWajib,
            pemasukanOpexLainnya,
            total: danaOperasionalMasuk,
          },
          keluar: {
            pengeluaranOpex,
            total: danaOperasionalKeluar,
          },
          saldo: saldoDanaOperasional,
        },
        totalSaldo: saldoDanaSimpanan + saldoDanaOperasional,
        allTimeTotalSaldo, // <--- CUMULATIVE BALANCE AS OF NOW
        pinjaman: { aktif: activeLoans },
        anggota: { aktif: totalMembers, baru: newMembers },
      });
    }

    if (type === "rekap-iuran") {
      // ---- Rekap iuran per anggota per bulan ----
      const members = await prisma.member.findMany({
        where: { status: "ACTIVE" },
        select: { id: true, memberNumber: true, name: true },
      });

      // Sort by memberNumber numerically (extract number from KPPA-XX)
      members.sort((a, b) => {
        const numA = parseInt(a.memberNumber.replace(/\D/g, '')) || 0;
        const numB = parseInt(b.memberNumber.replace(/\D/g, '')) || 0;
        return numA - numB;
      });

      const dues = await prisma.dues.findMany({
        where: { periodYear: year },
        select: { memberId: true, periodMonth: true, amount: true },
      });

      const duesMap: Record<string, Record<number, number>> = {};
      dues.forEach((d) => {
        if (!duesMap[d.memberId]) duesMap[d.memberId] = {};
        duesMap[d.memberId][d.periodMonth] = (duesMap[d.memberId][d.periodMonth] ?? 0) + d.amount;
      });

      const result = members.map((m) => ({
        memberNumber: m.memberNumber,
        name: m.name,
        bulan: Array.from({ length: 12 }, (_, i) => ({
          bulan: i + 1,
          jumlah: duesMap[m.id]?.[i + 1] ?? 0,
        })),
        total: Object.values(duesMap[m.id] ?? {}).reduce((s, v) => s + v, 0),
      }));

      return successResponse({ year, data: result });
    }

    if (type === "rekap-simpanan") {
      // ---- Rekap simpanan per anggota ----
      const savings = await prisma.saving.groupBy({
        by: ["memberId", "savingType"],
        _sum: { amount: true },
      });

      const memberIds = [...new Set(savings.map((s) => s.memberId))];
      const members = await prisma.member.findMany({
        where: { id: { in: memberIds } },
        select: { id: true, memberNumber: true, name: true },
      });

      // Sort by memberNumber numerically (extract number from KPPA-XX)
      members.sort((a, b) => {
        const numA = parseInt(a.memberNumber.replace(/\D/g, '')) || 0;
        const numB = parseInt(b.memberNumber.replace(/\D/g, '')) || 0;
        return numA - numB;
      });

      const memberMap = Object.fromEntries(members.map((m) => [m.id, m]));
      const grouped: Record<string, { wajib: number; sukarela: number }> = {};
      savings.forEach((s) => {
        if (!grouped[s.memberId]) grouped[s.memberId] = { wajib: 0, sukarela: 0 };
        if (s.savingType === "WAJIB") grouped[s.memberId].wajib = s._sum.amount ?? 0;
        else grouped[s.memberId].sukarela = s._sum.amount ?? 0;
      });

      const result = members.map((m) => ({
        ...m,
        simpananWajib: grouped[m.id]?.wajib ?? 0,
        simpananSukarela: grouped[m.id]?.sukarela ?? 0,
        total: (grouped[m.id]?.wajib ?? 0) + (grouped[m.id]?.sukarela ?? 0),
      }));

      return successResponse({ data: result });
    }

    if (type === "rekap-pinjaman") {
      // ---- Rekap pinjaman aktif & lunas ----
      const loans = await prisma.loan.findMany({
        include: {
          member: { select: { memberNumber: true, name: true } },
          installments: { select: { principalAmount: true, interestAmount: true } },
        },
        orderBy: { disbursementDate: "desc" },
      });

      const result = loans.map((l) => {
        const totalPaid = l.installments.reduce((s, i) => s + i.principalAmount, 0);
        const totalInterestPaid = l.installments.reduce((s, i) => s + i.interestAmount, 0);
        return {
          id: l.id,
          member: l.member,
          disbursementDate: l.disbursementDate,
          principalAmount: l.principalAmount,
          tenorMonths: l.tenorMonths,
          status: l.status,
          totalPaid,
          totalInterestPaid,
          remainingPrincipal: l.principalAmount - totalPaid,
          installmentCount: l.installments.length,
        };
      });

      return successResponse({ data: result });
    }

    return successResponse(null, "type tidak dikenal. Gunakan: ringkasan | rekap-iuran | rekap-simpanan | rekap-pinjaman");
  } catch (err) {
    return serverError(err);
  }
}
