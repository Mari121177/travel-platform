/**
 * Re-applies the time-sensitive Seed List rows right before the slot:
 *   U4 lock (15 min), U2 inactive session (30 min), HOLD-F5 (10-min hold),
 *   FB7 expired flight booking, HB3 expired hotel reservation.
 *
 * Run this ~5-10 minutes before the evaluation, after the evaluator has logged
 * in as U2 (so backdating lastActivityAt expires that session).
 *
 * Usage: EVAL_DATE=2026-12-12 node scripts/reapply-evaluation-timers.mjs
 */
import 'dotenv/config';
import { MongoClient, ObjectId } from 'mongodb';

const uri = process.env.MONGODB_URI;
const EVAL_DATE = process.env.EVAL_DATE ?? '2026-12-12';
if (!uri) throw new Error('MONGODB_URI is missing');
const D = new Date(`${EVAL_DATE}T00:00:00Z`);
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (n) => {
  const x = new Date(D);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
};
const now = new Date();

const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
const db = client.db();
const tag = EVAL_DATE;
const col = (n) => db.collection(n);

async function ensure(collection, key, doc) {
  const existing = await col(collection).findOne({ evalKey: key });
  if (existing) return existing;
  const result = await col(collection).insertOne({ ...doc, evalKey: key, evalSeed: tag });
  return { ...doc, _id: result.insertedId };
}

try {
  const u2 = await col('users').findOne({ email: 'eval.u2@tripelle.test' });
  const u4 = await col('users').findOne({ email: 'eval.u4@tripelle.test' });
  if (!u2 || !u4) throw new Error('Run seed-evaluation.mjs first');

  // U4: 5 failed attempts, locked for 15 minutes
  await col('users').updateOne(
    { _id: u4._id },
    { $set: { failedLoginAttempts: 5, lockUntil: new Date(Date.now() + 15 * 60 * 1000) } },
  );

  // S1: U2's last authenticated request > 30 minutes ago (expires the session)
  await col('users').updateOne(
    { _id: u2._id },
    { $set: { lastActivityAt: new Date(Date.now() - 31 * 60 * 1000) } },
  );

  // HOLD-F5: PendingPayment hold for 10 minutes on F5
  const f5 = await col('flights').findOne({ evalKey: 'flight:F5' });
  const f5Airline = f5 ? await col('airlines').findOne({ _id: f5.airline }) : null;
  if (f5) {
    const cabin = await col('cabins').findOne({ flight: f5._id, cabinClass: 'Economy' });
    const existing = await col('flight_bookings').findOne({ evalKey: 'booking:HOLD-F5' });
    let needFreshHold = true;
    if (existing) {
      const stillHeld =
        existing.status === 'PendingPayment' &&
        existing.holdExpiresAt &&
        new Date(existing.holdExpiresAt).getTime() > Date.now();
      if (stillHeld) {
        // Refresh the 10-minute window; the seat is already held.
        await col('flight_bookings').updateOne(
          { _id: existing._id },
          { $set: { holdExpiresAt: new Date(Date.now() + 10 * 60 * 1000), updatedAt: new Date() } },
        );
        needFreshHold = false;
      } else {
        // The previous hold is expired or gone; make sure its seat is released,
        // then remove it so a fresh hold can be created.
        if (existing.status === 'PendingPayment' && cabin && cabin.heldSeats > 0) {
          await col('cabins').updateOne({ _id: cabin._id }, { $inc: { heldSeats: -1 } });
        }
        await col('flight_bookings').deleteOne({ _id: existing._id });
      }
    }
    if (needFreshHold) {
      await col('flight_bookings').insertOne({
        userId: u2._id,
        flightId: f5._id,
        returnFlightId: null,
        airlineId: f5.airline,
        flightNumber: f5.flightNumber,
        airlineName: f5Airline?.name ?? 'Horus Air',
        origin: f5.departureAirport,
        destination: f5.arrivalAirport,
        departureTime: f5.departureTime,
        arrivalTime: f5.arrivalTime,
        cabinClass: 'Economy',
        passengers: [{
          fullName: 'Eval Traveler Two',
          dateOfBirth: '1990-01-01',
          passportNumber: 'E2E2E2',
          type: 'adult',
          extraBags: [],
        }],
        baseFare: cabin?.price ?? 1000,
        baggageFee: 0,
        totalPrice: cabin?.price ?? 1000,
        status: 'PendingPayment',
        holdExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        policiesAcceptedAt: null,
        paymentId: null,
        refundId: null,
        cancelledAt: null,
        refundPercent: null,
        refundAmount: null,
        evalKey: 'booking:HOLD-F5',
        evalSeed: tag,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      });
      if (cabin) {
        await col('cabins').updateOne({ _id: cabin._id }, { $inc: { heldSeats: 1 } });
      }
    }
  }

  // FB7: expired flight hold on F3, seats released
  const f3 = await col('flights').findOne({ evalKey: 'flight:F3' });
  if (f3) {
    await ensure('flight_bookings', 'booking:FB7', {
      userId: u2._id,
      flightId: f3._id,
      returnFlightId: null,
      airlineId: f3.airline,
      flightNumber: f3.flightNumber,
      airlineName: 'Horus Air',
      origin: f3.departureAirport,
      destination: f3.arrivalAirport,
      departureTime: f3.departureTime,
      arrivalTime: f3.arrivalTime,
      cabinClass: 'Economy',
      passengers: [{
        fullName: 'Eval Traveler Two',
        dateOfBirth: '1990-01-01',
        passportNumber: 'E2E2E2',
        type: 'adult',
        extraBags: [],
      }],
      baseFare: 1000,
      baggageFee: 0,
      totalPrice: 1000,
      status: 'Expired',
      holdExpiresAt: new Date(Date.now() - 11 * 60 * 1000),
      policiesAcceptedAt: null,
      paymentId: null,
      refundId: null,
      cancelledAt: null,
      refundPercent: null,
      refundAmount: null,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
  }

  // HB3: expired hotel reservation on H1, rooms released
  const h1 = await col('hotels').findOne({ evalKey: 'hotel:H1' });
  const r1 = h1 ? await col('rooms').findOne({ hotelId: h1._id, roomNumber: '101' }) : null;
  if (h1 && r1) {
    await ensure('hotelbookings', 'booking:HB3', {
      reference: null,
      userId: u2._id,
      hotelId: h1._id,
      hotelName: h1.name,
      checkIn: addDays(5),
      checkOut: addDays(6),
      nights: 1,
      rooms: [{
        roomId: r1._id,
        roomNumber: r1.roomNumber,
        roomType: r1.type,
        pricePerNight: r1.pricePerNight,
        adults: 1,
        childrenAges: [],
      }],
      totalPrice: r1.pricePerNight,
      status: 'Expired',
      holdExpiresAt: new Date(Date.now() - 11 * 60 * 1000),
      cancellationTiers: h1.cancellationTiers,
      checkInTime: h1.checkInTime,
      checkOutTime: h1.checkOutTime,
      policiesAcceptedAt: null,
      paymentId: null,
      refundId: null,
      cancelledAt: null,
      refundPercent: null,
      refundAmount: null,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
  }

  console.log('Re-applied timers:');
  console.log('- U4 locked for 15 minutes');
  console.log('- U2 lastActivityAt backdated 31 minutes');
  console.log('- HOLD-F5 pending hold for 10 minutes');
  console.log('- FB7 expired flight booking and HB3 expired hotel reservation');
} finally {
  await client.close();
}
