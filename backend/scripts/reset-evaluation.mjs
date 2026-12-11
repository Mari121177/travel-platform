/**
 * Removes ONLY the evaluation seed (documents tagged with evalSeed = EVAL_DATE).
 * The demo/real data and the Luxor reference rows stay untouched.
 *
 * Usage: EVAL_DATE=2026-12-12 node scripts/reset-evaluation.mjs
 */
import 'dotenv/config';
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
const EVAL_DATE = process.env.EVAL_DATE ?? '2026-12-12';
if (!uri) throw new Error('MONGODB_URI is missing');

const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
try {
  const db = client.db();
  const collectionNames = (await db.listCollections().toArray()).map((c) => c.name);
  const summary = {};
  for (const name of collectionNames) {
    const result = await db.collection(name).deleteMany({ evalSeed: EVAL_DATE });
    if (result.deletedCount) summary[name] = result.deletedCount;
  }
  console.log('Evaluation reset complete for', EVAL_DATE);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await client.close();
}
