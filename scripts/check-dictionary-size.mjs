import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
const db=new PrismaClient();
try{
  const [size]=await db.$queryRaw`SELECT pg_total_relation_size('"DictionaryEntry"')::bigint AS bytes`;
  console.log(JSON.stringify({entries:await db.dictionaryEntry.count(),bytes:Number(size.bytes)}));
}finally{await db.$disconnect()}
