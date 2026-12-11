/**
 * Add-only evaluation seed. It NEVER deletes existing data.
 * Creates the Seed List accounts/providers/flights/hotels/itineraries/blog/
 * interactions/reports/notifications/audit data with EVAL_DATE as D.
 *
 * Confirmed Stripe bookings are NOT created here (they need the real sk_test key);
 * see seed-evaluation-bookings.mjs.
 *
 * Usage:
 *   EVAL_DATE=2026-12-12 EVAL_PASSWORD='...' node scripts/seed-evaluation.mjs
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { MongoClient, ObjectId } from 'mongodb';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

const uri = process.env.MONGODB_URI;
const EVAL_DATE = process.env.EVAL_DATE ?? '2026-12-12';
const PASSWORD = process.env.EVAL_PASSWORD;
if (!uri) throw new Error('MONGODB_URI is missing in backend/.env');
if (!PASSWORD) throw new Error('Set EVAL_PASSWORD (the password for all U*/M* eval accounts)');
if (!/^\d{4}-\d{2}-\d{2}$/.test(EVAL_DATE)) throw new Error('EVAL_DATE must be YYYY-MM-DD');

const D = new Date(`${EVAL_DATE}T00:00:00Z`);
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (n) => {
  const x = new Date(D);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
};
const utcLocal = (date, hhmm, offsetHours) => {
  const [h, m] = hhmm.split(':').map(Number);
  const x = new Date(`${date}T00:00:00Z`);
  x.setUTCHours(h - offsetHours, m, 0, 0);
  return x;
};
const now = new Date();
const tag = EVAL_DATE;
const IMG = {
  cairo: '/uploads/75e4be0d-df1b-41e7-af10-603bd54a61dd.jpg',
  paris: '/uploads/4fb82563-743f-476e-a1f6-fd93a6b09b69.jpg',
  dubai: '/uploads/607008cb-0b2a-43d8-a335-49fb38eb547b.jpg',
  london: '/uploads/21a78011-a2ac-4eda-8907-c4067972ff31.jpg',
  newyork: '/uploads/b6eb42d7-c40c-466d-9a27-48596dab5250.jpg',
  tokyo: '/uploads/36daa8a8-ccab-4870-a8a2-1669807f1c82.jpg',
  lobby: '/uploads/6feaa716-cb09-4551-9358-cac28035d08f.jpg',
  room: '/uploads/e690f1c4-1fb2-4eee-aed5-e794a712d4e8.jpg',
  pool: '/uploads/1bd842f6-80e5-4bad-8671-fd0611f8fb98.jpg',
  travel: '/uploads/1bae7143-6bcb-464d-9b06-93fc4b2397b8.jpg',
  beach: '/uploads/8760d87b-5154-466a-beeb-9bfc798d8253.jpg',
  rome: '/uploads/d2db3a1f-f975-417b-b3e7-e91e315c7e89.jpg',
};

const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
const db = client.db();
const col = (name) => db.collection(name);
const byKey = (collection, evalKey) => col(collection).findOne({ evalKey });
const summary = {};

async function ensure(collection, evalKey, doc) {
  const existing = await byKey(collection, evalKey);
  if (existing) return existing;
  const result = await col(collection).insertOne({ ...doc, evalKey, evalSeed: tag });
  return { ...doc, _id: result.insertedId };
}

try {
  // ---------- reference data (add-only; Luxor already added) ----------
  const refs = [
    ['cities', { cityId: 'luxor' }, { cityId: 'luxor', name: 'Luxor', countryCode: 'EG' }],
    ['airports', { iataCode: 'LXR' }, { iataCode: 'LXR', name: 'Luxor International Airport', cityId: 'luxor', countryCode: 'EG', timeZone: 'Africa/Cairo' }],
    ['attractions', { attractionId: 'att-9' }, { attractionId: 'att-9', name: 'Luxor Temple', cityId: 'luxor' }],
  ];
  for (const [c, filter, doc] of refs) {
    if (!(await col(c).findOne(filter))) await col(c).insertOne({ ...doc, evalSeed: tag });
  }

  // ---------- accounts ----------
  const hash = bcrypt.hashSync(PASSWORD, 10);
  const userDefs = [
    ['u1', 'Eval Traveler One', 'user', 'active'],
    ['u2', 'Eval Traveler Two', 'user', 'active'],
    ['u3', 'Eval Suspended', 'user', 'suspended'],
    ['u4', 'Eval Locked', 'user', 'active'],
    ['u5', 'Eval Disposable', 'user', 'active'],
    ['u6', 'Eval Suspend Target', 'user', 'active'],
    ['u7', 'Eval Reset Target', 'user', 'active'],
    ['m1', 'Eval Airline Moderator 1', 'airline_moderator', 'active'],
    ['m2', 'Eval Airline Moderator 2', 'airline_moderator', 'active'],
    ['m3', 'Eval Hotel Moderator 1', 'hotel_moderator', 'active'],
    ['m4', 'Eval Hotel Moderator 2', 'hotel_moderator', 'active'],
    ['m5', 'Eval Airline Moderator 5', 'airline_moderator', 'active'],
  ];
  const users = {};
  for (const [key, name, role, status] of userDefs) {
    const email = `eval.${key}@tripelle.test`;
    const existingUser = await col('users').findOne({ email });
    users[key] = existingUser ?? (await ensure('users', `user:${key}`, {
      name,
      email,
      passwordHash: hash,
      role,
      status,
      preferredCurrency: 'EGP',
      consentAcceptedAt: now,
      assignedProviderId: null,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockUntil: null,
      refreshTokenHash: null,
      lastActivityAt: null,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    }));
  }

  // ---------- airlines ----------
  const airlineDefs = [
    ['AL1', 'Horus Air', 'HA', { extraBagPrice: 200, maxExtraBags: 2 }],
    ['AL2', 'Skyline Airways', 'SK', { extraBagPrice: 180, maxExtraBags: 2 }],
    ['AL4', 'Atlas Wings', 'AT', { extraBagPrice: 150, maxExtraBags: 1 }],
  ];
  const airlines = {};
  for (const [key, name, code, extra] of airlineDefs) {
    airlines[key] = await ensure('airlines', `airline:${key}`, {
      name,
      code,
      isActive: true,
      logoUrl: IMG.lobby,
      cancellationTiers: [
        { daysBeforeDeparture: 7, refundPercent: 100 },
        { daysBeforeDeparture: 3, refundPercent: 50 },
        { daysBeforeDeparture: 1, refundPercent: 20 },
      ],
      ...extra,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
  }
  await col('users').updateOne({ _id: users.m1._id }, { $set: { assignedProviderId: airlines.AL1._id } });
  await col('users').updateOne({ _id: users.m2._id }, { $set: { assignedProviderId: airlines.AL2._id } });
  await col('users').updateOne({ _id: users.m5._id }, { $set: { assignedProviderId: airlines.AL4._id } });

  // ---------- flights ----------
  const flightDefs = [
    ['F1', 'AL1', 'HA101', 'CAI', 'LXR', addDays(5), '09:00', '10:00', 2, 2, 'Scheduled', 20, 1000, 10, 2000],
    ['F2', 'AL1', 'HA102', 'LXR', 'CAI', addDays(9), '11:00', '12:00', 2, 2, 'Scheduled', 20, 1000, 10, 2000],
    ['F3', 'AL1', 'HA103', 'CAI', 'DXB', addDays(6), '08:00', '12:00', 2, 4, 'Scheduled', 1, 1000, 0, 2000],
    ['F4', 'AL1', 'HA104', 'CAI', 'DXB', addDays(5), '18:00', '22:00', 2, 4, 'Scheduled', 10, 1000, 10, 2000],
    ['F5', 'AL1', 'HA105', 'CAI', 'DXB', addDays(7), '07:00', '11:00', 2, 4, 'Scheduled', 10, 1000, 10, 2000],
    ['F6', 'AL1', 'HA106', 'CAI', 'DXB', addDays(-5), '09:00', '13:00', 2, 4, 'Departed', 10, 1000, 10, 2000],
    ['F7', 'AL1', 'HA107', 'CAI', 'LHR', addDays(10), '10:00', '14:00', 2, 0, 'Scheduled', 20, 1000, 10, 2000],
    ['F8', 'AL2', 'SK201', 'DXB', 'CAI', addDays(6), '09:00', '13:00', 4, 2, 'Scheduled', 20, 1000, 10, 2000],
    ['F9', 'AL4', 'AT401', 'CAI', 'DXB', addDays(5), '15:00', '19:00', 2, 4, 'Scheduled', 20, 1000, 10, 2000],
    ['F10', 'AL2', 'SK202', 'DXB', 'CAI', addDays(5), '10:00', '14:00', 4, 2, 'Scheduled', 20, 1000, 10, 2000],
    ['F11', 'AL2', 'SK203', 'CAI', 'DXB', addDays(8), '12:00', '16:00', 2, 4, 'Scheduled', 20, 1000, 10, 2000],
  ];
  const flights = {};
  for (const [key, airlineKey, number, from, to, date, dep, arr, depOff, arrOff, status, ecoSeats, ecoPrice, bizSeats, bizPrice] of flightDefs) {
    const airline = airlines[airlineKey];
    const flight = await ensure('flights', `flight:${key}`, {
      airline: airline._id,
      flightNumber: number,
      departureAirport: from,
      arrivalAirport: to,
      departureTime: utcLocal(date, dep, depOff),
      arrivalTime: utcLocal(date, arr, arrOff),
      departureLocalDate: date,
      status,
      cancellationPending: false,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
    flights[key] = flight;
    const cabins = [
      ['Economy', ecoSeats, ecoPrice, 1, 23],
      ['Business', bizSeats, bizPrice, 2, 32],
    ];
    for (const [cabinClass, totalSeats, price, freeBags, maxBagWeightKg] of cabins) {
      if (totalSeats < 1) continue;
      await ensure('cabins', `cabin:${key}:${cabinClass}`, {
        flight: flight._id,
        cabinClass,
        totalSeats,
        bookedSeats: 0,
        heldSeats: 0,
        price,
        freeBags,
        maxBagWeightKg,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      });
    }
  }

  // ---------- hotels + rooms ----------
  const hotelDefs = [
    ['H1', 'Nile Palace Hotel', 'cairo', 'EG', 5, [IMG.cairo, IMG.lobby, IMG.room], 'A five-star Cairo hotel a short walk from the Nile.'],
    ['H2', 'Cairo Budget Inn', 'cairo', 'EG', 3, [IMG.lobby, IMG.room], 'A simple, friendly base for exploring Cairo.'],
    ['H4', 'Luxor Resort', 'luxor', 'EG', 4, [IMG.rome, IMG.pool, IMG.room], 'A relaxed resort near the Luxor temples.'],
  ];
  const hotels = {};
  for (const [key, name, cityId, countryCode, starClass, photos, description] of hotelDefs) {
    hotels[key] = await ensure('hotels', `hotel:${key}`, {
      name,
      address: cityId === 'cairo' ? 'Corniche El Nil, Cairo' : 'Nile Corniche, Luxor',
      cityId,
      countryCode,
      description,
      photos,
      starClass,
      amenities: ['Free WiFi', 'Breakfast', 'Pool', 'Airport shuttle'],
      checkInTime: '14:00',
      checkOutTime: '12:00',
      cancellationTiers: [
        { daysBefore: 7, refundPercent: 100 },
        { daysBefore: 3, refundPercent: 50 },
        { daysBefore: 1, refundPercent: 20 },
      ],
      ratingAvg: 0,
      ratingCount: 0,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
  }
  await col('users').updateOne({ _id: users.m3._id }, { $set: { assignedProviderId: hotels.H1._id } });
  await col('users').updateOne({ _id: users.m4._id }, { $set: { assignedProviderId: hotels.H2._id } });

  const roomDefs = [
    ['H1', 'R1', '101', 'Deluxe King', 1, 2, 1000, addDays(1), addDays(30), null],
    ['H1', 'R2', '102', 'Deluxe Twin', 2, 2, 1500, addDays(1), addDays(30), null],
    ['H1', 'R3', '103', 'Standard Double', 1, 2, 1200, addDays(1), addDays(30), null],
    ['H1', 'R4', '104', 'Garden Room', 1, 2, 1100, addDays(1), addDays(30), null],
    ['H1', 'R5', '105', 'Pool Room', 1, 2, 1300, addDays(1), addDays(30), { start: addDays(5), end: addDays(8) }],
    ['H1', 'R6', '106', 'Executive Suite', 2, 2, 2000, addDays(1), addDays(30), null],
    ['H1', 'R7', '107', 'Historic Suite', 2, 2, 2000, addDays(1), addDays(30), null],
    ['H1', 'R8', '108', 'Economy Double', 1, 2, 900, addDays(1), addDays(30), null],
    ['H2', 'H2R1', '201', 'Budget Double', 1, 2, 800, addDays(5), addDays(8), null],
    ['H2', 'H2R2', '202', 'Budget Twin', 2, 2, 800, addDays(5), addDays(8), null],
    ['H4', 'H4R1', '301', 'Luxor Double', 1, 2, 1200, addDays(7), addDays(9), null],
    ['H4', 'H4R2', '302', 'Nile View Twin', 2, 2, 1500, addDays(7), addDays(9), null],
  ];
  for (const [hotelKey, key, roomNumber, type, beds, maxOccupancy, pricePerNight, start, end, blocked] of roomDefs) {
    await ensure('rooms', `room:${key}`, {
      hotelId: hotels[hotelKey]._id,
      roomNumber,
      type,
      beds,
      maxOccupancy,
      pricePerNight,
      isActive: true,
      availabilityRanges: [{ _id: new ObjectId(), start, end }],
      blockedRanges: blocked ? [{ _id: new ObjectId(), start: blocked.start, end: blocked.end }] : [],
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
  }

  // ---------- itineraries + plan items ----------
  const itineraryDefs = [
    { key: 'I1', owner: 'u1', title: 'Eval I1 - Egypt in 4 days', visibility: 'private', start: addDays(5), cities: ['cairo', 'cairo', 'luxor', 'luxor'] },
    { key: 'I2', owner: 'u1', title: 'Nile Discovery: 5 days in Egypt', visibility: 'public', start: addDays(5), cities: ['cairo', 'cairo', 'luxor', 'luxor', 'cairo'] },
    { key: 'I3', owner: 'u1', title: 'Eval 60-day Egypt itinerary', visibility: 'public', start: addDays(10), cities: Array.from({ length: 60 }, (_, i) => (i % 2 ? 'luxor' : 'cairo')) },
    { key: 'I4', owner: 'u1', title: 'Eval Budget Egypt', visibility: 'private', start: addDays(5), cities: ['cairo'] },
    { key: 'I5', owner: 'u1', title: 'Eval Mixed Currency', visibility: 'private', start: addDays(5), cities: ['cairo'] },
    { key: 'I6', owner: 'u5', title: 'Eval U5 Public Itinerary', visibility: 'public', start: addDays(6), cities: ['cairo', 'luxor'] },
    { key: 'I7', owner: 'u2', title: 'Eval U2 Public Itinerary', visibility: 'public', start: addDays(6), cities: ['cairo', 'luxor'] },
  ];
  const itineraries = {};
  for (const def of itineraryDefs) {
    const owner = users[def.owner];
    const days = def.cities.map((cityId, i) => ({
      _id: new ObjectId(),
      cityId,
      notes: i === 0 ? 'Arrival and settling in' : i === def.cities.length - 1 ? 'Last day and departure' : 'Explore the city',
    }));
    const doc = await ensure('itineraries', `itinerary:${def.key}`, {
      ownerId: owner._id,
      title: def.title,
      countries: ['EG'],
      startDate: new Date(`${def.start}T00:00:00Z`),
      visibility: def.visibility,
      days,
      isHidden: false,
      clonedFrom: null,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
    itineraries[def.key] = { ...doc, days };
    // activities for I1/I2 and a light activity for each day
    for (let i = 0; i < days.length; i += 1) {
      const day = days[i];
      const activity = {
        itineraryId: doc._id,
        dayId: day._id,
        name: day.cityId === 'luxor' ? 'Luxor Temple visit' : 'Nile walk and museum',
        description: day.cityId === 'luxor' ? 'Explore the temples and the corniche.' : 'A relaxed first day by the river.',
        time: '10:00',
        cost: def.key === 'I4' ? 700 : def.key === 'I5' ? 50 : 25,
        currency: def.key === 'I5' ? 'USD' : 'EGP',
        images: [day.cityId === 'luxor' ? IMG.rome : IMG.cairo],
        createdAt: now,
        updatedAt: now,
        __v: 0,
      };
      await ensure('activities', `activity:${def.key}:${i}`, activity);
    }
  }
  // I3c clone by U2
  const base = itineraries.I3;
  const cloneDays = base.days.map((d) => ({ _id: new ObjectId(), cityId: d.cityId, notes: d.notes }));
  const clone = await ensure('itineraries', 'itinerary:I3c', {
    ownerId: users.u2._id,
    title: 'Eval I3c - cloned 60-day Egypt',
    countries: ['EG'],
    startDate: base.startDate,
    visibility: 'private',
    days: cloneDays,
    isHidden: false,
    clonedFrom: { itineraryId: base._id, authorId: users.u1._id, authorName: users.u1.name },
    createdAt: now,
    updatedAt: now,
    __v: 0,
  });
  itineraries.I3c = { ...clone, days: cloneDays };

  // copy I3 activities into the clone
  const baseActivities = await col('activities').find({ itineraryId: base._id }).toArray();
  const dayIndex = new Map(base.days.map((d, i) => [String(d._id), i]));
  for (const [index, activity] of baseActivities.entries()) {
    const i = dayIndex.get(String(activity.dayId));
    if (i === undefined) continue;
    const { _id, evalKey, evalSeed, createdAt, updatedAt, ...rest } = activity;
    await ensure('activities', `activity:I3c:${index}`, {
      ...rest,
      itineraryId: clone._id,
      dayId: cloneDays[i]._id,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
  }

  // budget/transport for I2, I4, I5
  const budgetPlan = {
    I2: { budgets: [['food', 500, 'EGP'], ['accommodation', 2000, 'EGP'], ['local_transport', 300, 'EGP']], transport: [['flight', 'cairo', 'luxor', 1000, 'EGP']] },
    I4: { budgets: [['food', 500, 'EGP'], ['accommodation', 2000, 'EGP'], ['local_transport', 300, 'EGP']], transport: [['bus', 'cairo', 'luxor', 1000, 'EGP']] },
    I5: { budgets: [['food', 1000, 'EGP']], transport: [] },
  };
  for (const [key, plan] of Object.entries(budgetPlan)) {
    const it = itineraries[key];
    let index = 0;
    for (const [category, amount, currency] of plan.budgets) {
      await ensure('budget_entries', `budget:${key}:${index++}`, {
        itineraryId: it._id,
        dayId: it.days[0]._id,
        category,
        amount,
        currency,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      });
    }
    for (const [mode, from, to, amount, currency] of plan.transport) {
      await ensure('transport_costs', `transport:${key}:${from}:${to}`, {
        itineraryId: it._id,
        dayId: it.days[Math.min(1, it.days.length - 1)]._id,
        mode,
        fromCityId: from,
        toCityId: to,
        amount,
        currency,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      });
    }
  }

  // ---------- blog ----------
  const postDefs = [
    ['P1', 'u1', 'Eval P1 - draft', 'draft', ['egypt', 'nile'], [IMG.cairo], 'A draft about the Nile.'],
    ['P2', 'u1', 'Eval P2 - Nile notes', 'published', ['egypt', 'nile'], [IMG.cairo, IMG.travel], 'Notes from a Nile journey.'],
    ['P3', 'u2', 'Eval P3 - Skyline', 'published', ['dubai', 'travel'], [IMG.dubai], 'A short Dubai story.'],
    ['P15', 'u5', 'Eval P15 - Disposable post', 'published', ['travel'], [IMG.beach], 'A post from the disposable account.'],
  ];
  for (let i = 0; i < 11; i += 1) {
    const key = `P${4 + i}`;
    const author = ['u1', 'u2', 'u5', 'u6', 'u7'][i % 5];
    postDefs.push([key, author, `Eval Luxor story ${i + 1}`, 'published', ['luxor', 'egypt'], [IMG.rome, IMG.cairo], `A Luxor story number ${i + 1}. Luxor is full of history and light.`]);
  }
  const posts = {};
  for (const [key, author, title, status, tags, images, body] of postDefs) {
    const publishedAt = status === 'published' ? new Date(`${addDays(-10 - Number(key.slice(1)))}T09:00:00Z`) : null;
    posts[key] = await ensure('posts', `post:${key}`, {
      authorId: users[author]._id,
      title,
      body,
      tags,
      images,
      status,
      publishedAt,
      itineraryId: null,
      likeCount: 0,
      commentCount: 0,
      isHidden: false,
      createdAt: publishedAt ?? now,
      updatedAt: publishedAt ?? now,
      __v: 0,
    });
  }

  const c1 = await ensure('comments', 'comment:C1', { postId: posts.P2._id, authorId: users.u2._id, text: 'Lovely Nile notes!', isHidden: false, createdAt: now, updatedAt: now, __v: 0 });
  const c2 = await ensure('comments', 'comment:C2', { postId: posts.P2._id, authorId: users.u5._id, text: 'A comment that will be reported.', isHidden: false, createdAt: now, updatedAt: now, __v: 0 });
  await ensure('comments', 'comment:C3', { postId: posts.P6._id, authorId: users.u1._id, text: 'A comment for direct moderation, not reported.', isHidden: false, createdAt: now, updatedAt: now, __v: 0 });

  // L1 and score sets for P4-P14
  await ensure('likes', 'like:P2:u2', { postId: posts.P2._id, userId: users.u2._id, createdAt: now, updatedAt: now, __v: 0 });
  const scores = [1, 2, 3, 4, 5, 6, 7, 8, 9, 4, 4];
  const commentScores = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 0];
  const likeUsers = ['u1', 'u2', 'u5', 'u6', 'u7'];
  for (let i = 0; i < 11; i += 1) {
    const key = `P${4 + i}`;
    const post = posts[key];
    for (let j = 0; j < scores[i]; j += 1) {
      const u = likeUsers[j % likeUsers.length];
      await ensure('likes', `like:${key}:${u}`, { postId: post._id, userId: users[u]._id, createdAt: now, updatedAt: now, __v: 0 });
    }
    for (let j = 0; j < commentScores[i]; j += 1) {
      const u = likeUsers[(j + 1) % likeUsers.length];
      await ensure('comments', `comment:${key}:${j}`, { postId: post._id, authorId: users[u]._id, text: `Comment ${j + 1} on ${key}.`, isHidden: false, createdAt: now, updatedAt: now, __v: 0 });
    }
    await col('posts').updateOne({ _id: post._id }, { $set: { likeCount: scores[i], commentCount: commentScores[i] } });
  }
  await col('posts').updateOne({ _id: posts.P2._id }, { $set: { likeCount: 1, commentCount: 2 } });

  // ---------- reports ----------
  await ensure('reports', 'report:REP1', { reporterId: users.u2._id, targetType: 'post', targetId: posts.P5._id, reason: 'Inappropriate content', status: 'open', resolution: null, resolvedBy: null, resolvedAt: null, createdAt: now, updatedAt: now, __v: 0 });
  await ensure('reports', 'report:REP2', { reporterId: users.u5._id, targetType: 'comment', targetId: c2._id, reason: 'Abusive comment', status: 'open', resolution: null, resolvedBy: null, resolvedAt: null, createdAt: now, updatedAt: now, __v: 0 });
  await ensure('reports', 'report:REP4', { reporterId: users.u1._id, targetType: 'itinerary', targetId: itineraries.I7._id, reason: 'Reported public itinerary', status: 'open', resolution: null, resolvedBy: null, resolvedAt: null, createdAt: now, updatedAt: now, __v: 0 });

  // ---------- notifications NOT1 ----------
  const notificationDefs = [
    ['NOT1A', 'BOOKING_CONFIRMED', 'Your evaluation booking is confirmed.'],
    ['NOT1B', 'BOOKING_CANCELLED', 'Your evaluation booking was cancelled and a refund is being processed.'],
    ['NOT1C', 'FLIGHT_SCHEDULE_CHANGED', 'The departure time of your evaluation flight changed.'],
  ];
  for (const [key, type, message] of notificationDefs) {
    await ensure('notifications', `notification:${key}`, { userId: users.u1._id, type, message, data: { evalSeed: tag }, isRead: false, readAt: null, createdAt: now, updatedAt: now, __v: 0 });
  }

  // ---------- audit log LOG1 ----------
  const admin = await col('users').findOne({ role: 'admin' });
  if (admin) {
    const auditDefs = [
      ['LOG1A', 'SUSPEND_ACCOUNT', 'user', 'Eval Suspended', { reason: 'evaluation seed' }],
      ['LOG1B', 'REACTIVATE_ACCOUNT', 'user', 'Eval Traveler Two', { reason: 'evaluation seed' }],
      ['LOG1C', 'DEACTIVATE_PROVIDER', 'provider', 'Eval Provider', { reason: 'evaluation seed' }],
    ];
    for (const [key, action, targetType, targetLabel, details] of auditDefs) {
      await ensure('auditlogs', `audit:${key}`, {
        adminId: admin._id,
        adminEmail: admin.email,
        action,
        targetType,
        targetId: String(new ObjectId()),
        targetLabel,
        details,
        createdAt: now,
      });
    }
  }

  // ---------- media fixtures ----------
  const fixtures = join(process.cwd(), '..', 'eval-fixtures');
  mkdirSync(fixtures, { recursive: true });
  const uploads = join(process.cwd(), 'uploads');
  for (let i = 1; i <= 6; i += 1) {
    copyFileSync(join(uploads, '75e4be0d-df1b-41e7-af10-603bd54a61dd.jpg'), join(fixtures, `image-${i}.jpg`));
  }
  copyFileSync(join(uploads, '75e4be0d-df1b-41e7-af10-603bd54a61dd.jpg'), join(fixtures, 'valid.jpg'));
  copyFileSync(join(uploads, '6feaa716-cb09-4551-9358-cac28035d08f.jpg'), join(fixtures, 'airline-logo.jpg'));
  writeFileSync(join(fixtures, 'valid.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=', 'base64'));
  writeFileSync(join(fixtures, 'doc.pdf'), Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'));
  const big = Buffer.concat([Buffer.from(readFileSync(join(fixtures, 'valid.jpg'))), Buffer.alloc(6 * 1024 * 1024)]);
  writeFileSync(join(fixtures, 'big.jpg'), big);

  // ---------- credentials (local, gitignored) ----------
  const lines = ['Evaluation accounts', `Admin: ${admin?.email ?? '(seeded admin email)'} / (seeded admin password)`, `All U*/M* password: ${PASSWORD}`, ''];
  for (const [key, name, role, status] of userDefs) lines.push(`${key.toUpperCase()} | ${name} | eval.${key}@tripelle.test | ${role} | ${status}`);
  writeFileSync(join(process.cwd(), 'eval-credentials.local.txt'), lines.join('\n'), 'utf8');

  console.log('Evaluation seed complete (add-only).');
  console.log('Date D:', EVAL_DATE);
  console.log('Users:', Object.keys(users).length, '| airlines:', Object.keys(airlines).length, '| flights:', Object.keys(flights).length, '| hotels:', Object.keys(hotels).length, '| itineraries:', Object.keys(itineraries).length, '| posts:', Object.keys(posts).length);
  console.log('Fixtures:', fixtures);
  console.log('Credentials: backend/eval-credentials.local.txt');
} finally {
  await client.close();
}
