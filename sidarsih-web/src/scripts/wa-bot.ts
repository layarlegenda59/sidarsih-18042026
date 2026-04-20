import 'dotenv/config';
import { 
    makeWASocket, 
    useMultiFileAuthState, 
    DisconnectReason, 
    fetchLatestBaileysVersion
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import qrcodeTerminal from 'qrcode-terminal';
import pino from 'pino';
import { prisma } from '../lib/prisma';
import { jsPDF } from 'jspdf';

const logger = pino({ level: 'info' });

// Track active sessions (remoteJid -> lastInteractionTime)
const activeSessions = new Map<string, number>();
const SESSION_TIMEOUT = 10 * 60 * 1000; // 10 minutes in milliseconds

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('wa_auth_info');
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: true,
        logger,
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('SILAKAN SCAN QR CODE DI BAWAH INI UNTUK AKTIVASI WHATSAPP BOT:');
            qrcodeTerminal.generate(qr, { small: true });
        }

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Koneksi terputus karena ', lastDisconnect?.error, ', mencoba menyambung kembali: ', shouldReconnect);
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log('✅ WHATSAPP BOT SIDARSIH AKTIF!');
        }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;

        for (const msg of messages) {
            if (!msg.message || msg.key.fromMe) continue;

            const from = msg.key.remoteJid!;
            const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
            const pushName = msg.pushName || 'Anggota';
            const cmd = text.toLowerCase().trim();

            const now = Date.now();
            const lastActive = activeSessions.get(from) || 0;
            const isSessionActive = (now - lastActive) < SESSION_TIMEOUT;

            // Trigger only if starts with 'SIDARSIH' or if session is already active
            const isTriggered = cmd.startsWith('sidarsih');

            if (!isTriggered && !isSessionActive) {
                continue;
            }

            // Extract all possible identifiers for the sender
            const identifiers = new Set<string>();
            identifiers.add(from.split('@')[0]); // Primary ID (could be PN or LID)
            
            // Check for Alternate JID (often contains the real PN if primary is LID)
            const altJid = (msg.key as any).remoteJidAlt;
            if (altJid) {
                identifiers.add(altJid.split('@')[0]);
            }

            // Check for participant (if in a group or special chat)
            const participant = msg.key.participant;
            if (participant) {
                identifiers.add(participant.split('@')[0]);
            }

            try {
                // Build a smart search for any of these identifiers
                const searchNumbers = Array.from(identifiers).flatMap(id => {
                    const clean = id.replace(/^62/, '');
                    return [clean, '0' + clean, '62' + clean];
                });

                // Find Member
                const member = await prisma.member.findFirst({
                    where: { 
                        phone: { in: searchNumbers }
                    },
                    include: {
                        savings: true,
                        dues: { orderBy: { createdAt: 'desc' }, take: 12 },
                        loans: { where: { status: 'ACTIVE' }, include: { installments: true } }
                    }
                });

                if (!member) {
                    if (isTriggered) {
                        const myId = from.split('@')[0];
                        await sock.sendMessage(from, { 
                            text: `Halo ${pushName}! 👋\n\nSelamat datang di Layanan Mandiri *SIDARSIH*.\n\nNomor Anda belum terdaftar di sistem. Silakan hubungi Admin FKPPA untuk pendaftaran.\n\n_Admin: Mohon daftarkan nomor ${myId} jika nomor standar tidak terdeteksi._` 
                        });
                    }
                    continue;
                }

                // Update session time
                activeSessions.set(from, now);

                if (isTriggered || cmd === 'menu') {
                    const welcomeMsg = `Halo *${member.name}*! 👋\n\nLayanan Mandiri SIDARSIH diaktifkan. Berikut informasi Anda:\n\n1️⃣ Ketik *1* / *SALDO*\n2️⃣ Ketik *2* / *PINJAMAN*\n3️⃣ Ketik *3* / *IURAN*\n4️⃣ Ketik *4* / *BANTUAN*\n5️⃣ Ketik *5* / *LAPORAN* (PDF)\n\n_Sesi aktif selama 10 menit. Ketik *SIDARSIH* kapan saja untuk mengaktifkan kembali._`;
                    await sock.sendMessage(from, { text: welcomeMsg });
                } 
                
                else if (cmd.includes('saldo') || cmd === '1') {
                    const sw = member.savings.filter(s => s.savingType === 'WAJIB').reduce((sum, s) => sum + s.amount, 0);
                    const ss = member.savings.filter(s => s.savingType === 'SUKARELA').reduce((sum, s) => sum + s.amount, 0);
                    const total = sw + ss;

                    const saldoMsg = `💰 *RINGKASAN SALDO ANDA*\n\n👤 Nama: ${member.name}\n🆔 No: ${member.memberNumber}\n\n🔸 Simpanan Wajib: Rp ${sw.toLocaleString('id-ID')}\n🔸 Simpanan Sukarela: Rp ${ss.toLocaleString('id-ID')}\n\n*TOTAL SIMPANAN: Rp ${total.toLocaleString('id-ID')}*\n\n_Terima kasih atas kontribusi Anda._`;
                    await sock.sendMessage(from, { text: saldoMsg });
                }

                else if (cmd.includes('pinjaman') || cmd === '2') {
                    if (member.loans.length === 0) {
                        await sock.sendMessage(from, { text: `📉 Anda tidak memiliki pinjaman aktif.` });
                    } else {
                        let loanMsg = `📑 *STATUS PINJAMAN AKTIF*\n\n`;
                        member.loans.forEach((l, i) => {
                            const paid = l.installments.reduce((sum, inst) => sum + inst.principalAmount, 0);
                            const remaining = l.principalAmount - paid;
                            const progress = Math.round((paid / l.principalAmount) * 100);
                            
                            loanMsg += `*Pinjaman #${i+1}*\nTanggal: ${l.disbursementDate.toLocaleDateString('id-ID')}\nSisa: *Rp ${remaining.toLocaleString('id-ID')}*\nProgres: ${progress}%\n\n`;
                        });
                        await sock.sendMessage(from, { text: loanMsg });
                    }
                }

                else if (cmd.includes('iuran') || cmd === '3') {
                    const currentYear = new Date().getFullYear();
                    const yearDues = member.dues.filter(d => d.periodYear === currentYear).sort((a,b) => a.periodMonth - b.periodMonth);
                    
                    let iuranMsg = `📅 *LAPORAN IURAN TAHUN ${currentYear}*\n\n`;
                    if (yearDues.length === 0) {
                        iuranMsg += `Belum ada data iuran tercatat untuk tahun ${currentYear}.`;
                    } else {
                        const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
                        yearDues.forEach(d => {
                            iuranMsg += `✅ ${monthNames[d.periodMonth-1]}: Rp ${d.amount.toLocaleString('id-ID')}\n`;
                        });
                        const totalYear = yearDues.reduce((sum, d) => sum + d.amount, 0);
                        iuranMsg += `\n*TOTAL IURAN: Rp ${totalYear.toLocaleString('id-ID')}*\n`;
                        iuranMsg += `\n_Terima kasih atas kontribusi rutin Anda untuk kemajuan bersama._`;
                    }
                    await sock.sendMessage(from, { text: iuranMsg });
                }

                else if (cmd.includes('bantuan') || cmd === '4') {
                    const helpMsg = `🆘 *PENGURUS FKPPA*\n\n👤 *Bpk. Aan Rusdana* (Bendahara)\n📞 WA: +62 812-2423-5733\n\n👤 *Bpk. Romdhoni* (Ketua)\n📞 WA: +62 812-2230-8051`;
                    await sock.sendMessage(from, { text: helpMsg });
                }

                else if (cmd.includes('laporan') || cmd === '5') {
                    await sock.sendMessage(from, { text: `⏳ Sedang menggenerate laporan PDF Anda, mohon tunggu sebentar...` });
                    
                    try {
                        const doc = new jsPDF();
                        const currentYear = new Date().getFullYear();
                        
                        // Theme Colors
                        const primaryColor = [31, 41, 55]; // Dark Slate
                        const accentColor = [16, 185, 129]; // Emerald Green
                        const lightGray = [241, 245, 249];

                        // Header Background
                        doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
                        doc.rect(0, 0, 210, 35, 'F');
                        
                        // Brand Title
                        doc.setTextColor(255, 255, 255);
                        doc.setFontSize(18);
                        doc.setFont('helvetica', 'bold');
                        doc.text('SIDARSIH', 15, 18);
                        doc.setFontSize(10);
                        doc.setFont('helvetica', 'normal');
                        doc.text('Sistem Informasi Administrasi Sidarsih', 15, 25);
                        
                        // Report Header
                        doc.setFontSize(14);
                        doc.setFont('helvetica', 'bold');
                        doc.text('RINGKASAN TAHUNAN', 195, 18, { align: 'right' });
                        doc.setFontSize(10);
                        doc.setFont('helvetica', 'normal');
                        doc.text(`TAHUN BUKU ${currentYear}`, 195, 25, { align: 'right' });

                        // User Info Card
                        doc.setFillColor(255, 255, 255);
                        doc.setDrawColor(220, 220, 220);
                        doc.roundedRect(15, 40, 180, 25, 2, 2, 'FD');
                        
                        doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
                        doc.setFontSize(10);
                        doc.setFont('helvetica', 'bold');
                        doc.text(member.name.toUpperCase(), 20, 52);
                        doc.setFontSize(10);
                        doc.setFont('helvetica', 'normal');
                        doc.text(`No. Anggota: ${member.memberNumber}  |  Lokasi: ${member.rwLocation}  |  Tgl Cetak: ${new Date().toLocaleDateString('id-ID')}`, 20, 59);

                        // --- SECTION: SAVINGS ---
                        let yPos = 80;
                        doc.setDrawColor(accentColor[0], accentColor[1], accentColor[2]);
                        doc.setLineWidth(0.5);
                        doc.line(15, yPos, 35, yPos);
                        
                        doc.setFontSize(12);
                        doc.setFont('helvetica', 'bold');
                        doc.text('RINGKASAN SIMPANAN', 15, yPos + 6);
                        
                        const sw = member.savings.filter(s => s.savingType === 'WAJIB').reduce((sum, s) => sum + s.amount, 0);
                        const ss = member.savings.filter(s => s.savingType === 'SUKARELA').reduce((sum, s) => sum + s.amount, 0);
                        const totalSavings = sw + ss;

                        yPos += 12;
                        doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
                        doc.rect(15, yPos, 180, 24, 'F');
                        
                        doc.setFontSize(10);
                        doc.setFont('helvetica', 'normal');
                        doc.text('Simpanan Wajib', 22, yPos + 8);
                        doc.text('Simpanan Sukarela', 22, yPos + 16);
                        
                        doc.text(`Rp ${sw.toLocaleString('id-ID')}`, 188, yPos + 8, { align: 'right' });
                        doc.text(`Rp ${ss.toLocaleString('id-ID')}`, 188, yPos + 16, { align: 'right' });

                        // --- SECTION: LOANS ---
                        yPos += 35;
                        doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
                        doc.line(15, yPos, 35, yPos);
                        doc.setFontSize(12);
                        doc.setFont('helvetica', 'bold');
                        doc.text('STATUS PINJAMAN AKTIF', 15, yPos + 6);

                        yPos += 12;
                        if (member.loans.length === 0) {
                            doc.setFontSize(10);
                            doc.setFont('helvetica', 'italic');
                            doc.text('Tidak ada pinjaman aktif saat ini.', 15, yPos);
                        } else {
                            member.loans.forEach((l, idx) => {
                                const paid = l.installments.reduce((sum, inst) => sum + inst.principalAmount, 0);
                                const remaining = l.principalAmount - paid;
                                const maturityDate = new Date(l.disbursementDate);
                                maturityDate.setMonth(maturityDate.getMonth() + l.tenorMonths);

                                const blockY = yPos + (idx * 22);
                                doc.setFillColor(249, 250, 251);
                                doc.rect(15, blockY - 4, 180, 18, 'F');
                                
                                doc.setFontSize(10);
                                doc.setFont('helvetica', 'bold');
                                doc.text(`Pinjaman #${idx+1} (${l.disbursementDate.toLocaleDateString('id-ID')})`, 20, blockY + 2);
                                
                                doc.setFont('helvetica', 'normal');
                                doc.setFontSize(9);
                                doc.text(`Tenor: ${l.tenorMonths} Bln  |  Jatuh Tempo: ${maturityDate.toLocaleDateString('id-ID')}`, 20, blockY + 10);
                                
                                doc.setFont('helvetica', 'bold');
                                doc.setFontSize(11);
                                doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
                                doc.text(`Sisa: Rp ${remaining.toLocaleString('id-ID')}`, 190, blockY + 6, { align: 'right' });
                            });
                            yPos += (member.loans.length * 12);
                        }

                        // --- SECTION: DUES ---
                        yPos += 30;
                        doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
                        doc.line(15, yPos, 35, yPos);
                        doc.setFontSize(12);
                        doc.setFont('helvetica', 'bold');
                        doc.text('RIWAYAT IURAN TAHUNAN', 15, yPos + 6);

                        yPos += 12;
                        const yearDues = member.dues.filter(d => d.periodYear === currentYear);
                        doc.setFontSize(10);
                        doc.setFont('helvetica', 'normal');
                        doc.text(`Total Bulan Terbayar (${yearDues.length}/12)`, 15, yPos);
                        doc.setFont('helvetica', 'bold');
                        doc.text(`Total: Rp ${yearDues.reduce((s,d)=>s+d.amount,0).toLocaleString('id-ID')}`, 195, yPos, { align: 'right' });

                        doc.setFillColor(240, 240, 240);
                        doc.rect(15, yPos + 4, 180, 1.5, 'F');
                        doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
                        doc.rect(15, yPos + 4, (Math.min(yearDues.length, 12) / 12) * 180, 1.5, 'F');

                        // Footer Summary Box
                        yPos += 20;
                        doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
                        doc.rect(15, yPos, 180, 15, 'F');
                        doc.setTextColor(255, 255, 255);
                        doc.setFontSize(10);
                        doc.text('TOTAL SIMPANAN ANDA SAAT INI', 20, yPos + 9);
                        doc.setFontSize(13);
                        doc.setFont('helvetica', 'bold');
                        doc.text(`Rp ${totalSavings.toLocaleString('id-ID')}`, 190, yPos + 10, { align: 'right' });

                        // Legal Disclaimer
                        doc.setTextColor(150, 150, 150);
                        doc.setFontSize(8);
                        doc.setFont('helvetica', 'normal');
                        doc.text('Laporan ini diterbitkan secara digital oleh sistem SIDARSIH FKPPA.', 105, 285, { align: 'center' });
                        doc.text('Maju Bersama - Transparansi Tanpa Batas', 105, 290, { align: 'center' });

                        const pdfOutput = doc.output('arraybuffer');
                        const buffer = Buffer.from(pdfOutput);

                        await sock.sendMessage(from, { 
                            document: buffer, 
                            fileName: `LAPORAN_SIDARSIH_${member.name.replace(/\s+/g, '_')}_${currentYear}.pdf`,
                            mimetype: 'application/pdf',
                            caption: `✅ *Laporan SIDARSIH Berhasil Dibuat*\n\nBerikut ringkasan finansial Anda tahun ${currentYear}.`
                        });
                    } catch (pdfErr) {
                        console.error('PDF Generation Error:', pdfErr);
                        await sock.sendMessage(from, { text: `❌ Gagal menggenerate laporan PDF. Silakan hubungi admin.` });
                    }
                }
            } catch (err) {
                console.error('Error processing message:', err);
            }
        }
    });
}

startBot().catch(err => console.error('Bot failed:', err));
