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
      const dateFrom = new Date(`${year}-01-01`);
      const dateTo = new Date(`${year + 1}-01-01`);

      const [
        totalIuran,
        totalSimpananWajib,
        totalSimpananSukarela,
        totalCicilan,
        totalPengeluaran,
        activeLoans,
        totalMembers,
        newMembers,
      ] = await Promise.all([
        prisma.dues.aggregate({ where: { periodYear: year }, _sum: { amount: true } }),
        prisma.saving.aggregate({ where: { savingType: "WAJIB", paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { amount: true } }),
        prisma.saving.aggregate({ where: { savingType: "SUKARELA", paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { amount: true } }),
        prisma.loanInstallment.aggregate({ where: { paymentDate: { gte: dateFrom, lt: dateTo } }, _sum: { totalAmount: true } }),
        prisma.expense.aggregate({ where: { expenseDate: { gte: dateFrom, lt: dateTo } }, _sum: { amount: true } }),
        prisma.loan.count({ where: { status: "ACTIVE" } }),
        prisma.member.count({ where: { status: "ACTIVE" } }),
        prisma.member.count({ where: { createdAt: { gte: dateFrom, lt: dateTo } } }),
      ]);

      const totalPemasukan =
        (totalIuran._sum.amount ?? 0) +
        (totalSimpananWajib._sum.amount ?? 0) +
        (totalSimpananSukarela._sum.amount ?? 0) +
        (totalCicilan._sum.totalAmount ?? 0);

      return successResponse({
        year,
        pemasukan: {
          iuranWajib: totalIuran._sum.amount ?? 0,
          simpananWajib: totalSimpananWajib._sum.amount ?? 0,
          simpananSukarela: totalSimpananSukarela._sum.amount ?? 0,
          cicilanPinjaman: totalCicilan._sum.totalAmount ?? 0,
          total: totalPemasukan,
        },
        pengeluaran: {
          opex: totalPengeluaran._sum.amount ?? 0,
          total: totalPengeluaran._sum.amount ?? 0,
        },
        saldo: totalPemasukan - (totalPengeluaran._sum.amount ?? 0),
        pinjaman: { aktif: activeLoans },
        anggota: { aktif: totalMembers, baru: newMembers },
      });
    }

    if (type === "rekap-iuran") {
      // ---- Rekap iuran per anggota per bulan ----
      const members = await prisma.member.findMany({
        where: { status: "ACTIVE" },
        select: { id: true, memberNumber: true, name: true },
        orderBy: { memberNumber: "asc" },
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
        orderBy: { memberId: "asc" },
      });

      const memberIds = [...new Set(savings.map((s) => s.memberId))];
      const members = await prisma.member.findMany({
        where: { id: { in: memberIds } },
        select: { id: true, memberNumber: true, name: true },
      });

      const memberMap = Object.fromEntries(members.map((m) => [m.id, m]));
      const grouped: Record<string, { wajib: number; sukarela: number }> = {};
      savings.forEach((s) => {
        if (!grouped[s.memberId]) grouped[s.memberId] = { wajib: 0, sukarela: 0 };
        if (s.savingType === "WAJIB") grouped[s.memberId].wajib = s._sum.amount ?? 0;
        else grouped[s.memberId].sukarela = s._sum.amount ?? 0;
      });

      const result = Object.entries(grouped).map(([id, val]) => ({
        ...memberMap[id],
        simpananWajib: val.wajib,
        simpananSukarela: val.sukarela,
        total: val.wajib + val.sukarela,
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
