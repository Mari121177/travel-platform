/**
 * Full JSON backup of the current database (EJSON, so ObjectIds/Dates survive).
 * Writes one file per collection to backend/backups/<timestamp>/.
 *
 * Usage: node scripts/backup-db.mjs
 */
import 'dotenv/config';
import { EJSON } from 'bson';
import { mkdir, writeFile } from 'fs/promises';
import { MongoClient } from 'mongodb';
import { join } from 'path';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is missing in backend/.env');
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outDir = join(process.cwd(), 'backups', stamp);

const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
try {
  const db = client.db();
  await mkdir(outDir, { recursive: true });
  const collections = await db.listCollections().toArray();
  const manifest = { database: db.databaseName, createdAt: new Date(), collections: {} };

  for (const { name } of collections) {
    const docs = await db.collection(name).find({}).toArray();
    await writeFile(join(outDir, `${name}.json`), EJSON.stringify(docs, null, 2), 'utf8');
    manifest.collections[name] = docs.length;
    console.log(`${name}: ${docs.length} document(s)`);
  }

  await writeFile(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`\nBackup written to ${outDir}`);
} finally {
  await client.close();
}
