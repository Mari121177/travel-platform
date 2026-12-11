/**
 * Creates the Seed List bookings with REAL Stripe test payments through the
 * deployed API, plus the review set and review report. Add-only: it never
 * deletes existing data and skips bookings already tagged.
 *
 * Requires the deployed backend (Stripe configured) and EVAL_PASSWORD.
 * Usage: EVAL_DATE=2026-12-12 EVAL_PASSWORD='...' node scripts/seed-evaluation-bookings.mjs
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { MongoClient, ObjectId } from 'mongodb';

const BASE = process.env.API_BASE ?? 'https://travel-platform-api-3kpq.onrender.com/api';
const uri = process.env.MONGODB_URI;
const EVAL_DATE = process.env.EVAL_DATE ?? '2026-12-12';
const PASSWORD = process.env.EVAL_PASSWORD;
if (!uri) throw new Error('MONGODB_URI is missing');
if (!PASSWORD) throw new Error('Set EVAL_PASSWORD');

const D = new Date(`${EVAL_DATE}T00:00:00Z`);
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (n) => {
  const x = new Date(D);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
};
const tag = EVAL_DATE;
const now = new Date();

const dbClient = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
const db = dbClient.db();
const col = (n) => db.collection(n);

function client() {
  let cookies = [];
  async function request(path, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookies.length) headers.Cookie = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookies = res.headers.getSetCookie?.() ?? [];
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const eq = pair.indexOf('=');
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      cookies = cookies.filter((c) => c.name !== name).concat({ name, value });
    }
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = text; }
    if (!res.ok) {
      throw new Error(`${method} ${path} -> ${res.status}: ${String(text).slice(0, 240)}`);
    }
    return json;
  }
  return { request };
}

async function login(email) {
  const c = client();
  await c.request('/auth/login', { method: 'POST', body: { email, password: PASSWORD } });
  return c;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitStatus(api, path, wanted, tries = 12) {
  for (let i = 0; i < tries; i += 1) {
    const data = await api.request(path);
    if (data?.status === wanted) return data;
    await sleep(1500);
  }
  const last = await api.request(path);
  throw new Error(`Timed out waiting for ${wanted} at ${path}; last=${last?.status}`);
}

async function tagFlightBooking(bookingId, key) {
  const b = await col('flight_bookings').findOne({ _id: new ObjectId(bookingId) });
  if (!b) return;
  await col('flight_bookings').updateOne({ _id: b._id }, { $set: { evalKey: key, evalSeed: tag } });
  const pays = await col('payments').find({ bookingId: b._id }).toArray();
  for (const p of pays) {
    await col('payments').updateOne({ _id: p._id }, { $set: { evalKey: `${key}:payment`, evalSeed: tag } });
    if (p.policyAcceptanceId) {
      await col('policy_acceptances').updateOne(
        { _id: p.policyAcceptanceId },
        { $set: { evalKey: `${key}:policy`, evalSeed: tag } },
      );
    }
  }
  await col('refunds').updateMany({ bookingId: b._id }, { $set: { evalKey: `${key}:refund`, evalSeed: tag } });
  await col('notifications').updateMany(
    { 'data.bookingId': String(b._id) },
    { $set: { evalKey: `${key}:notifications`, evalSeed: tag } },
  );
}

async function tagHotelBooking(bookingId, key) {
  const b = await col('hotelbookings').findOne({ _id: new ObjectId(bookingId) });
  if (!b) return;
  await col('hotelbookings').updateOne({ _id: b._id }, { $set: { evalKey: key, evalSeed: tag } });
  const pays = await col('payments').find({ bookingId: b._id }).toArray();
  for (const p of pays) {
    await col('payments').updateOne({ _id: p._id }, { $set: { evalKey: `${key}:payment`, evalSeed: tag } });
    if (p.policyAcceptanceId) {
      await col('policy_acceptances').updateOne(
        { _id: p.policyAcceptanceId },
        { $set: { evalKey: `${key}:policy`, evalSeed: tag } },
      );
    }
  }
  await col('roomnights').updateMany({ bookingId: b._id }, { $set: { evalKey: `${key}:night`, evalSeed: tag } });
  await col('refunds').updateMany({ bookingId: b._id }, { $set: { evalKey: `${key}:refund`, evalSeed: tag } });
  await col('notifications').updateMany(
    { 'data.bookingId': String(b._id) },
    { $set: { evalKey: `${key}:notifications`, evalSeed: tag } },
  );
}

async function flightBooking({ key, email, flightKey, passengers = 1, cancel = false, pastOnF6 = false }) {
  if (await col('flight_bookings').findOne({ evalKey: key })) {
    console.log('skip', key);
    return;
  }
  const flight = await col('flights').findOne({ evalKey: `flight:${flightKey}` });
  if (!flight) throw new Error(`Missing flight ${flightKey}`);
  const api = await login(email);
  const people = Array.from({ length: passengers }, (_, i) => ({
    fullName: `Eval Passenger ${i + 1}`,
    dateOfBirth: '1990-01-01',
    passportNumber: `EV${String(i + 1).padStart(5, '0')}`,
    type: 'adult',
    extraBags: [],
  }));
  const hold = await api.request('/flight-bookings/hold', {
    method: 'POST',
    body: { flightId: String(flight._id), cabinClass: 'Economy', passengers: people },
  });
  const bookingId = hold.bookingId ?? hold._id;
  await tagFlightBooking(bookingId, key);
  await api.request(`/bookings/flight/${bookingId}/accept-policies`, {
    method: 'POST',
    body: { accepted: true },
  });
  const pay = await api.request('/payments', {
    method: 'POST',
    body: { bookingType: 'flight', bookingId },
  });
  const paymentId = pay.payment?.id ?? pay.payment?._id;
  const confirm = await api.request(`/payments/${paymentId}/confirm-test`, {
    method: 'POST',
    body: { paymentMethod: 'pm_card_visa' },
  });
  if (String(confirm.stripeStatus) !== 'succeeded') {
    throw new Error(`${key} confirm status ${confirm.stripeStatus}`);
  }
  await waitStatus(api, `/flight-bookings/${bookingId}`, 'Confirmed');
  if (cancel) {
    await api.request(`/flight-bookings/${bookingId}/cancel`, { method: 'POST' });
    await sleep(1500);
  }
  if (pastOnF6) {
    const f6 = await col('flights').findOne({ evalKey: 'flight:F6' });
    await col('flight_bookings').updateOne(
      { _id: new ObjectId(bookingId) },
      {
        $set: {
          flightId: f6._id,
          returnFlightId: null,
          flightNumber: f6.flightNumber,
          origin: f6.departureAirport,
          destination: f6.arrivalAirport,
          departureTime: f6.departureTime,
          arrivalTime: f6.arrivalTime,
          status: 'Confirmed',
          updatedAt: now,
        },
      },
    );
  }
  await tagFlightBooking(bookingId, key);
  console.log('flight booking', key, bookingId, cancel ? '(cancelled)' : '');
}

async function hotelBooking({ key, email, roomNumber, checkIn, checkOut, adults = 1, childrenAges = [], cancel = false, makePast = false }) {
  if (await col('hotelbookings').findOne({ evalKey: key })) {
    console.log('skip', key);
    return;
  }
  const hotel = await col('hotels').findOne({ evalKey: 'hotel:H1' });
  if (!hotel) throw new Error('Missing H1');
  const room = await col('rooms').findOne({ hotelId: hotel._id, roomNumber });
  if (!room) throw new Error(`Missing room ${roomNumber}`);
  const api = await login(email);
  const booking = await api.request('/hotel-bookings', {
    method: 'POST',
    body: {
      hotelId: String(hotel._id),
      checkIn,
      checkOut,
      rooms: [{ roomId: String(room._id), adults, childrenAges }],
    },
  });
  const bookingId = booking._id ?? booking.bookingId;
  await tagHotelBooking(bookingId, key);
  await api.request(`/bookings/hotel/${bookingId}/accept-policies`, {
    method: 'POST',
    body: { accepted: true },
  });
  const pay = await api.request('/payments', {
    method: 'POST',
    body: { bookingType: 'hotel', bookingId },
  });
  const paymentId = pay.payment?.id ?? pay.payment?._id;
  const confirm = await api.request(`/payments/${paymentId}/confirm-test`, {
    method: 'POST',
    body: { paymentMethod: 'pm_card_visa' },
  });
  if (String(confirm.stripeStatus) !== 'succeeded') {
    throw new Error(`${key} confirm status ${confirm.stripeStatus}`);
  }
  await waitStatus(api, `/hotel-bookings/${bookingId}`, 'Confirmed');
  if (cancel) {
    await api.request(`/hotel-bookings/${bookingId}/cancel`, { method: 'POST' });
    await sleep(1500);
  }
  if (makePast) {
    await col('hotelbookings').updateOne(
      { _id: new ObjectId(bookingId) },
      { $set: { checkIn: addDays(-22), checkOut: addDays(-20), updatedAt: now } },
    );
    await col('roomnights').deleteMany({ bookingId: new ObjectId(bookingId) });
  }
  await tagHotelBooking(bookingId, key);
  console.log('hotel booking', key, bookingId, cancel ? '(cancelled)' : '');
}

try {
  // Extra travelers for the 11-review set
  const hash = bcrypt.hashSync(PASSWORD, 10);
  for (let i = 8; i <= 12; i += 1) {
    const email = `eval.u${i}@tripelle.test`;
    if (!(await col('users').findOne({ email }))) {
      await col('users').insertOne({
        name: `Eval Traveler ${i}`,
        email,
        passwordHash: hash,
        role: 'user',
        status: 'active',
        preferredCurrency: 'EGP',
        consentAcceptedAt: now,
        assignedProviderId: null,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockUntil: null,
        refreshTokenHash: null,
        lastActivityAt: null,
        evalKey: `user:u${i}`,
        evalSeed: tag,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      });
    }
  }

  // ---- flight bookings ----
  await flightBooking({ key: 'booking:FB1', email: 'eval.u1@tripelle.test', flightKey: 'F4' });
  await flightBooking({ key: 'booking:FB3', email: 'eval.u2@tripelle.test', flightKey: 'F4' });
  await flightBooking({ key: 'booking:FB4', email: 'eval.u6@tripelle.test', flightKey: 'F9' });
  await flightBooking({ key: 'booking:FB5', email: 'eval.u2@tripelle.test', flightKey: 'F5' });
  await flightBooking({ key: 'booking:FB2', email: 'eval.u1@tripelle.test', flightKey: 'F5', cancel: true });
  await flightBooking({ key: 'booking:FB6', email: 'eval.u1@tripelle.test', flightKey: 'F7', pastOnF6: true });

  // ---- hotel bookings ----
  await hotelBooking({ key: 'booking:HB2', email: 'eval.u1@tripelle.test', roomNumber: '101', checkIn: addDays(20), checkOut: addDays(22) });
  await hotelBooking({ key: 'booking:HB4', email: 'eval.u2@tripelle.test', roomNumber: '108', checkIn: addDays(5), checkOut: addDays(6) });
  await hotelBooking({ key: 'booking:HB5', email: 'eval.u2@tripelle.test', roomNumber: '104', checkIn: addDays(6), checkOut: addDays(7) });
  await hotelBooking({ key: 'booking:HB6', email: 'eval.u1@tripelle.test', roomNumber: '106', checkIn: addDays(8), checkOut: addDays(9), cancel: true });
  await hotelBooking({ key: 'booking:HB1', email: 'eval.u1@tripelle.test', roomNumber: '107', checkIn: addDays(10), checkOut: addDays(12), makePast: true });

  // ---- RV1: 11 completed stays + reviews on H1 ----
  const reviewers = [
    ['u1', '101', '2027-01-05', '2027-01-06'],
    ['u2', '102', '2027-01-05', '2027-01-06'],
    ['u5', '103', '2027-01-05', '2027-01-06'],
    ['u6', '104', '2027-01-05', '2027-01-06'],
    ['u7', '106', '2027-01-05', '2027-01-06'],
    ['u8', '107', '2027-01-05', '2027-01-06'],
    ['u9', '108', '2027-01-05', '2027-01-06'],
    ['u10', '101', '2027-01-07', '2027-01-08'],
    ['u11', '102', '2027-01-07', '2027-01-08'],
    ['u12', '103', '2027-01-07', '2027-01-08'],
    ['u5', '106', '2027-01-07', '2027-01-08'],
  ];
  const reviewIds = [];
  for (let i = 0; i < reviewers.length; i += 1) {
    const [u, room, ci, co] = reviewers[i];
    const key = `booking:RV1-${i + 1}`;
    await hotelBooking({ key, email: `eval.${u}@tripelle.test`, roomNumber: room, checkIn: ci, checkOut: co, makePast: true });
    const b = await col('hotelbookings').findOne({ evalKey: key });
    if (!b) continue;
    const existingReview = await col('reviews').findOne({ bookingId: b._id });
    if (existingReview) {
      reviewIds.push(existingReview._id);
      continue;
    }
    const api = await login(`eval.${u}@tripelle.test`);
    const review = await api.request(`/hotel-bookings/${b._id}/review`, {
      method: 'POST',
      body: { rating: i % 3 === 0 ? 4 : 5, comment: `Eval review ${i + 1}: a comfortable stay with great service.` },
    });
    await col('reviews').updateOne({ _id: new ObjectId(review._id ?? review._id) }, { $set: { evalKey: `${key}:review`, evalSeed: tag } });
    reviewIds.push(new ObjectId(review._id ?? review._id));
  }

  // REP3: U1 reports U5's review
  const u5Review = await col('reviews').findOne({ evalKey: 'booking:RV1-3:review' });
  if (u5Review && !(await col('reports').findOne({ evalKey: 'report:REP3' }))) {
    const api = await login('eval.u1@tripelle.test');
    const report = await api.request('/reports', {
      method: 'POST',
      body: { targetType: 'review', targetId: String(u5Review._id), reason: 'Eval report on a review' },
    });
    await col('reports').updateOne({ _id: new ObjectId(report._id ?? report.id) }, { $set: { evalKey: 'report:REP3', evalSeed: tag } });
  }

  console.log('Evaluation bookings/reviews complete.');
  console.log('Flight bookings:', await col('flight_bookings').countDocuments({ evalSeed: tag }));
  console.log('Hotel bookings:', await col('hotelbookings').countDocuments({ evalSeed: tag }));
  console.log('H1 reviews:', await col('reviews').countDocuments({ hotelId: (await col('hotels').findOne({ evalKey: 'hotel:H1' }))._id }));
  console.log('Open reports:', await col('reports').countDocuments({ status: 'open' }));
} finally {
  await dbClient.close();
}
