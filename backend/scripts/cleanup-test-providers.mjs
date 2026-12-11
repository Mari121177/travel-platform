/**
 * Removes the two remaining test providers and all their dependent records:
 *   - Airline "Hijack" (NT) + its flights/bookings/payments/refunds/notifications
 *   - Hotel "TEST Hilton - member 6" + bookings/payments/refunds/room-nights/reviews/rooms
 * Then unassigns the two test moderators and makes the demo Nile hotels ready.
 *
 * Run scripts/backup-db.mjs BEFORE this. Add-only elsewhere: it never touches the
 * demo hotels/flights/posts except the Nile View availability/photos.
 *
 * Usage: node scripts/cleanup-test-providers.mjs
 */
import 'dotenv/config';
import { MongoClient, ObjectId } from 'mongodb';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is missing in backend/.env');
  process.exit(1);
}

const IMG = {
  cairo: '/uploads/75e4be0d-df1b-41e7-af10-603bd54a61dd.jpg',
  hotelLobby: '/uploads/6feaa716-cb09-4551-9358-cac28035d08f.jpg',
  hotelRoom: '/uploads/e690f1c4-1fb2-4eee-aed5-e794a712d4e8.jpg',
  hotelPool: '/uploads/1bd842f6-80e5-4bad-8671-fd0611f8fb98.jpg',
};

const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
};
const AVAILABILITY = { start: iso(today), end: iso(addDays(today, 180)) };

const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
const db = client.db();

try {
  const airline = await db.collection('airlines').findOne({ $or: [{ name: /hijack/i }, { code: 'NT' }] });
  const hotel = await db.collection('hotels').findOne({ name: /TEST Hilton/i });

  const flightIds = airline
    ? (await db.collection('flights').find({ airline: airline._id }).project({ _id: 1 }).toArray()).map((f) => f._id)
    : [];
  const flightBookingIds = airline
    ? (await db
        .collection('flight_bookings')
        .find({ $or: [{ airlineId: airline._id }, { flightId: { $in: flightIds } }, { returnFlightId: { $in: flightIds } }] })
        .project({ _id: 1 })
        .toArray()).map((b) => b._id)
    : [];
  const hotelBookingIds = hotel
    ? (await db.collection('hotelbookings').find({ hotelId: hotel._id }).project({ _id: 1 }).toArray()).map((b) => b._id)
    : [];
  const bookingIds = [...flightBookingIds, ...hotelBookingIds];

  const payments = await db.collection('payments').find({ bookingId: { $in: bookingIds } }).project({ _id: 1, policyAcceptanceId: 1 }).toArray();
  const paymentIds = payments.map((p) => p._id);
  const policyIds = payments.map((p) => p.policyAcceptanceId).filter(Boolean);

  const reviewIds = hotel
    ? (await db.collection('reviews').find({ hotelId: hotel._id }).project({ _id: 1 }).toArray()).map((r) => r._id)
    : [];

  const providerIds = [airline?._id, hotel?._id].filter(Boolean);
  const providerIdStrings = providerIds.map(String);
  const bookingIdStrings = bookingIds.map(String);

  const summary = {};

  // --- dependent records first ---
  const delNotifications = await db.collection('notifications').deleteMany({
    $or: [
      { 'data.bookingId': { $in: bookingIdStrings } },
      { 'data.providerId': { $in: providerIdStrings } },
    ],
  });
  summary.notifications = delNotifications.deletedCount;

  const delRefunds = await db.collection('refunds').deleteMany({ bookingId: { $in: bookingIds } });
  summary.refunds = delRefunds.deletedCount;

  const delPayments = await db.collection('payments').deleteMany({ _id: { $in: paymentIds } });
  summary.payments = delPayments.deletedCount;

  if (policyIds.length) {
    const delPolicies = await db.collection('policy_acceptances').deleteMany({ _id: { $in: policyIds } });
    summary.policyAcceptances = delPolicies.deletedCount;
  }

  const delFavorites = await db.collection('favorites').deleteMany({
    targetId: { $in: [...providerIdStrings, ...bookingIdStrings] },
  });
  summary.favorites = delFavorites.deletedCount;

  const delReports = await db
    .collection('reports')
    .deleteMany({ targetType: 'review', targetId: { $in: reviewIds } });
  summary.reportsOnDeletedReviews = delReports.deletedCount;

  const delReviews = await db.collection('reviews').deleteMany({ hotelId: hotel?._id });
  summary.reviews = delReviews.deletedCount;

  const delRoomNights = await db.collection('roomnights').deleteMany({ hotelId: hotel?._id });
  summary.roomNights = delRoomNights.deletedCount;

  const delHotelBookings = await db.collection('hotelbookings').deleteMany({ hotelId: hotel?._id });
  summary.hotelBookings = delHotelBookings.deletedCount;

  const delRooms = await db.collection('rooms').deleteMany({ hotelId: hotel?._id });
  summary.rooms = delRooms.deletedCount;

  if (hotel) {
    const delHotel = await db.collection('hotels').deleteOne({ _id: hotel._id });
    summary.hotels = delHotel.deletedCount;
  }

  const delFlightBookings = await db.collection('flight_bookings').deleteMany({ _id: { $in: flightBookingIds } });
  summary.flightBookings = delFlightBookings.deletedCount;

  const delCabins = await db.collection('cabins').deleteMany({ flight: { $in: flightIds } });
  summary.cabins = delCabins.deletedCount;

  const delFlights = await db.collection('flights').deleteMany({ _id: { $in: flightIds } });
  summary.flights = delFlights.deletedCount;

  if (airline) {
    const delAirline = await db.collection('airlines').deleteOne({ _id: airline._id });
    summary.airlines = delAirline.deletedCount;
  }

  // --- unassign the two test moderators (keep their accounts) ---
  const unassigned = await db
    .collection('users')
    .updateMany({ assignedProviderId: { $in: providerIds } }, { $set: { assignedProviderId: null, updatedAt: new Date() } });
  summary.unassignedModerators = unassigned.modifiedCount;

  // --- make the demo Nile hotels ready ---
  const nileView = await db.collection('hotels').findOne({ name: 'Nile View Hotel & Spa' });
  if (nileView) {
    await db.collection('hotels').updateOne(
      { _id: nileView._id },
      {
        $set: {
          isActive: true,
          photos: [IMG.cairo, IMG.hotelLobby, IMG.hotelRoom],
          updatedAt: new Date(),
        },
      },
    );

    const roomDefs = [
      { roomNumber: '101', type: 'Deluxe King', beds: 1, maxOccupancy: 2, pricePerNight: 1100 },
      { roomNumber: '102', type: 'Deluxe Twin', beds: 2, maxOccupancy: 3, pricePerNight: 1200 },
      { roomNumber: '201', type: 'Nile Suite', beds: 2, maxOccupancy: 4, pricePerNight: 1800 },
      { roomNumber: 'R101', type: 'Standard Double', beds: 1, maxOccupancy: 2, pricePerNight: 900 },
    ];
    for (const def of roomDefs) {
      await db.collection('rooms').updateOne(
        { hotelId: nileView._id, roomNumber: def.roomNumber },
        {
          $set: {
            ...def,
            hotelId: nileView._id,
            isActive: true,
            availabilityRanges: [AVAILABILITY],
            updatedAt: new Date(),
          },
          $setOnInsert: { createdAt: new Date(), __v: 0 },
        },
        { upsert: true },
      );
    }
  }

  const nileSerenity = await db.collection('hotels').findOne({ name: 'Nile Serenity Cairo' });
  if (nileSerenity) {
    await db.collection('hotels').updateOne(
      { _id: nileSerenity._id },
      { $set: { isActive: true, photos: [IMG.cairo, IMG.hotelLobby, IMG.hotelRoom], updatedAt: new Date() } },
    );
    await db.collection('rooms').updateMany(
      { hotelId: nileSerenity._id },
      { $set: { isActive: true, availabilityRanges: [AVAILABILITY], updatedAt: new Date() } },
    );
  }

  const auditRefs = await db.collection('auditlogs').countDocuments({
    $or: [{ targetId: { $in: providerIdStrings } }, { 'details.providerId': { $in: providerIdStrings } }],
  });
  summary.auditLogsKept = auditRefs;

  console.log(JSON.stringify(summary, null, 2));
  console.log('\nUnassigned moderators:', (await db.collection('users').find({ assignedProviderId: null, email: { $in: ['malk@example.com', 'maya.modc@example.com'] } }).project({ email: 1 }).toArray()).map((u) => u.email));
} finally {
  await client.close();
}
