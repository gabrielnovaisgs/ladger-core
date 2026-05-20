import { PrismaClient } from '@prisma-generated/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '@env';


export const prisma = new PrismaClient({
    adapter: new PrismaPg({ 
        connectionString: env.DATABASE_URL 
    })
});