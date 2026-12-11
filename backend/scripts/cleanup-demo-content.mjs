/**
 * One-off content cleanup for the demo:
 * - replace missing/duplicate story images with the committed demo photos
 * - delete only duplicate/test stories (keeps real stories)
 * - deactivate leftover test hotels (does not delete providers)
 *
 * Safe to re-run. Does not touch bookings, accounts or the new demo content.
 *
 * Usage: node scripts/cleanup-demo-content.mjs
 */
import 'dotenv/config';
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is missing in backend/.env');
  process.exit(1);
}

const IMG = {
  cairo: '/uploads/75e4be0d-df1b-41e7-af10-603bd54a61dd.jpg',
  paris: '/uploads/4fb82563-743f-476e-a1f6-fd93a6b09b69.jpg',
  dubai: '/uploads/607008cb-0b2a-43d8-a335-49fb38eb547b.jpg',
  london: '/uploads/21a78011-a2ac-4eda-8907-c4067972ff31.jpg',
  newyork: '/uploads/b6eb42d7-c40c-466d-9a27-48596dab5250.jpg',
  tokyo: '/uploads/36daa8a8-ccab-4870-a8a2-1669807f1c82.jpg',
  hotelRoom: '/uploads/e690f1c4-1fb2-4eee-aed5-e794a712d4e8.jpg',
  hotelLobby: '/uploads/6feaa716-cb09-4551-9358-cac28035d08f.jpg',
  hotelPool: '/uploads/1bd842f6-80e5-4bad-8671-fd0611f8fb98.jpg',
  travel: '/uploads/1bae7143-6bcb-464d-9b06-93fc4b2397b8.jpg',
  beach: '/uploads/8760d87b-5154-466a-beeb-9bfc798d8253.jpg',
  rome: '/uploads/d2db3a1f-f975-417b-b3e7-e91e315c7e89.jpg',
};

const KEEP_DUPLICATE_3_DAYS_CAIRO = '6afe59e8072756128d1b312e'; // has 2 images + a comment
const KEEP_PYRAMIDS_GUIDE = '6af9fea73ad59bbb34ab7c4d'; // has a like and a comment

const DELETE_TEST_TITLES = [
  'Publish test',
  'Draft test',
  'My secret draft',
  'Pyramids guide 2',
  'GEN-09 disposable post',
  'Post with itinerary',
];

const TEST_HOTELS = [
  'TEST Hilton - member 6',
  'Nile View Hotel',
  'Nile View Hotel & Spa',
  'Hilton New York',
  'ACC-13 Test Hotel',
  'ACC-13 Evidence Hotel',
  'Postman Test Hotel',
  'TEST-REVIEW Nile Hotel',
];

function imageFor(title = '') {
  const t = title.toLowerCase();
  if (t.includes('cairo') || t.includes('pyramid') || t.includes('giza') || t.includes('egypt')) return IMG.cairo;
  if (t.includes('paris')) return IMG.paris;
  if (t.includes('dubai')) return IMG.dubai;
  if (t.includes('london')) return IMG.london;
  if (t.includes('tokyo')) return IMG.tokyo;
  if (t.includes('new york') || t.includes('york')) return IMG.newyork;
  return IMG.travel;
}

const VALID_IMAGES = new Set(Object.values(IMG));

async function main() {
  const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const db = client.db();
  const posts = db.collection('posts');
  const comments = db.collection('comments');
  const likes = db.collection('likes');

  const deletedTitles = [];
  const deleteIds = [];

  // 1. explicit test posts
  const explicit = await posts
    .find({ title: { $in: DELETE_TEST_TITLES } })
    .project({ _id: 1, title: 1 })
    .toArray();
  for (const p of explicit) {
    deleteIds.push(p._id);
    deletedTitles.push(p.title);
  }

  // 2. duplicate "3 days in Cairo" posts (keep one)
  const cairoDupes = await posts
    .find({ title: '3 days in Cairo' })
    .project({ _id: 1 })
    .toArray();
  for (const p of cairoDupes) {
    if (p._id.toString() !== KEEP_DUPLICATE_3_DAYS_CAIRO) {
      deleteIds.push(p._id);
      deletedTitles.push('3 days in Cairo (duplicate)');
    }
  }

  // 3. duplicate "Pyramids of Giza guide" (keep the one with activity)
  const pyramidDupes = await posts
    .find({ title: 'Pyramids of Giza guide' })
    .project({ _id: 1 })
    .toArray();
  for (const p of pyramidDupes) {
    if (p._id.toString() !== KEEP_PYRAMIDS_GUIDE) {
      deleteIds.push(p._id);
      deletedTitles.push('Pyramids of Giza guide (duplicate)');
    }
  }

  if (deleteIds.length) {
    await Promise.all([
      posts.deleteMany({ _id: { $in: deleteIds } }),
      comments.deleteMany({ postId: { $in: deleteIds } }),
      likes.deleteMany({ postId: { $in: deleteIds } }),
    ]);
  }

  // 4. replace missing/duplicate image references on the remaining posts
  const remaining = await posts.find({}).project({ _id: 1, title: 1, images: 1 }).toArray();
  let imagesFixed = 0;
  for (const post of remaining) {
    const current = post.images ?? [];
    const valid = current.filter((url) => VALID_IMAGES.has(url));
    const fallback = imageFor(post.title);
    const next = valid.length ? valid.slice(0, 5) : [fallback];
    if (JSON.stringify(next) !== JSON.stringify(current)) {
      await posts.updateOne({ _id: post._id }, { $set: { images: next, updatedAt: new Date() } });
      imagesFixed += 1;
    }
  }

  // 5. keep post counters correct after deletions
  const allPosts = await posts.find({}).project({ _id: 1 }).toArray();
  for (const p of allPosts) {
    const [commentCount, likeCount] = await Promise.all([
      comments.countDocuments({ postId: p._id, isHidden: { $ne: true } }),
      likes.countDocuments({ postId: p._id }),
    ]);
    await posts.updateOne({ _id: p._id }, { $set: { commentCount, likeCount } });
  }

  // 6. deactivate leftover test hotels (do not delete providers)
  const hotelResult = await db
    .collection('hotels')
    .updateMany({ name: { $in: TEST_HOTELS } }, { $set: { isActive: false, updatedAt: new Date() } });

  console.log('Deleted posts:', deleteIds.length, deletedTitles.length ? '' : '(none)');
  for (const title of deletedTitles) console.log('  -', title);
  console.log('Posts with image references fixed:', imagesFixed);
  console.log('Test hotels deactivated:', hotelResult.modifiedCount);
  await client.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
