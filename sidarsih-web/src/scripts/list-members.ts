import 'dotenv/config';
import { prisma } from '../lib/prisma';

async function main() {
    console.log('DB URL:', process.env.DATABASE_URL);
    const count = await prisma.member.count();
    console.log('Total Members in DB:', count);
    const members = await prisma.member.findMany({
        select: { name: true, phone: true }
    });
    console.log(JSON.stringify(members, null, 2));
}
main();
