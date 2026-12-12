import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { Client } from 'pg'
export async function createLegacyFixture(client: Client) {
  await client.query(
    'CREATE TABLE _prisma_migrations (migration_name text,checksum text,finished_at timestamp,rolled_back_at timestamp)',
  )
  for (const name of readdirSync('prisma/migrations')
    .filter((n) => /^\d+_/.test(n) && n < '202612')
    .sort()) {
    const sql = readFileSync(
      'prisma/migrations/' + name + '/migration.sql',
      'utf8',
    )
    await client.query(sql)
    await client.query(
      'INSERT INTO _prisma_migrations VALUES ($1,$2,now(),NULL)',
      [name, createHash('sha256').update(sql).digest('hex')],
    )
  }
  await client.query(`INSERT INTO "User"(id,"userId",email,name,"imageUrl","updatedAt") VALUES ('internal','original','Old@example.test','Chef','',now());
      INSERT INTO "Subscription"(id,"userId","planType",status,"mpPreapprovalId","updatedAt") VALUES ('sub','original','PRO','ACTIVE','legacy',now());
      INSERT INTO "Store"(id,name,description,address,"citySlug","cityName",province,latitude,longitude,phone,"userId","updatedAt") VALUES ('printed','Casa','','','cordoba','Córdoba','',0,0,'','original',now());
      INSERT INTO "Product"(id,"storeId",name,price,description,category,"updatedAt") VALUES ('dish','printed','Sopa',2500,'','Comida',now())`)
}
