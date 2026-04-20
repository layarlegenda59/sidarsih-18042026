import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function test() {
    try {
        const count = await prisma.member.count();
        console.log('Total members:', count);
    } catch (e) {
        console.error('DB Test Failed:', e);
    } finally {
        await prisma.$disconnect();
    }
}
test();
