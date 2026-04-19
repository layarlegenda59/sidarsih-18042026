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
        totalPengeluaranPinjaman,
        totalPengeluaranOpex,
        disbursedLoans,
        activeLoans,
        totalMembers,
        newMembers,
      ] = await Promise.all([
        prisma.dues.aggregate({ where: { periodYear: year }, _sum: { amount: true } }),
        prisma.saving.aggregate({ where: { savingType: "WAJIB", paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { amount: true } }),
        prisma.saving.aggregate({ where: { savingType: "SUKARELA", paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { amount: true } }),
        prisma.loanInstallment.aggregate({ where: { paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { totalAmount: true } }),
        prisma.loanInstallment.aggregate({ where: { paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { principalAmount: true } }),
        prisma.loanInstallment.aggregate({ where: { paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { interestAmount: true } }),
        // Pengeluaran kategori "Pinjaman Anggota" → masuk Dana Simpanan keluar
        prisma.expense.aggregate({ where: { expenseDate: { gte: dateFrom, lt: dateTo }, type: "CREDIT", category: "Pinjaman Anggota" }, _sum: { amount: true } }),
        // Pengeluaran selain "Pinjaman Anggota" → masuk Dana Operasional keluar
        prisma.expense.aggregate({ where: { expenseDate: { gte: dateFrom, lt: dateTo }, type: "CREDIT", NOT: { category: "Pinjaman Anggota" } }, _sum: { amount: true } }),
        prisma.loan.aggregate({ where: { disbursementDate: { gte: dateFrom, lt: dateTo } }, _sum: { principalAmount: true } }),
        prisma.loan.count({ where: { status: "ACTIVE" } }),
        prisma.member.count({ where: { status: "ACTIVE" } }),
        prisma.member.count({ where: { createdAt: { gte: dateFrom, lt: dateTo } } }),
      ]);

      const iuranWajib = totalIuran._sum.amount ?? 0;
      const simpananWajib = totalSimpananWajib._sum.amount ?? 0;
      const simpananSukarela = totalSimpananSukarela._sum.amount ?? 0;
      const cicilanPinjaman = totalCicilan._sum.totalAmount ?? 0;
      const cicilanPokok = totalCicilanPokok._sum.principalAmount ?? 0;
      const cicilanJasa = totalCicilanJasa._sum.interestAmount ?? 0;
      const pengeluaranPinjaman = totalPengeluaranPinjaman._sum.amount ?? 0;
      const pengeluaranOpex = totalPengeluaranOpex._sum.amount ?? 0;
      const pinjamanCair = disbursedLoans._sum.principalAmount ?? 0;

      // Dana Simpanan: sumber dana Pinjaman Anggota
      const danaSimpananMasuk = simpananWajib + simpananSukarela + cicilanPinjaman;
      const danaSimpananKeluar = pinjamanCair + pengeluaranPinjaman;
      const saldoDanaSimpanan = danaSimpananMasuk - danaSimpananKeluar;

      // Dana Operasional: sumber dana Pengeluaran dari Iuran Wajib
      const danaOperasionalMasuk = iuranWajib;
      const danaOperasionalKeluar = pengeluaranOpex;
      const saldoDanaOperasional = danaOperasionalMasuk - danaOperasionalKeluar;

      return successResponse({
        year,
        danaSimpanan: {
          masuk: {
            simpananWajib,
            simpananSukarela,
            cicilanPinjaman,
            cicilanPokok,
            cicilanJasa,
            total: danaSimpananMasuk,
          },
          keluar: {
            pinjamanCair,
            pengeluaranPinjaman,
            total: danaSimpananKeluar,
          },
          saldo: saldoDanaSimpanan,
        },
        danaOperasional: {
          masuk: {
            iuranWajib,
            total: danaOperasionalMasuk,
          },
          keluar: {
            pengeluaranOpex,
            total: danaOperasionalKeluar,
          },
          saldo: saldoDanaOperasional,
        },
        totalSaldo: saldoDanaSimpanan + saldoDanaOperasional,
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
