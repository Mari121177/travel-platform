/**
 * Adds extra demo flights under Tripelle Air so public search looks busy.
 * Add-only: never touches the Seed List flights (Horus/Skyline/Atlas) or any
 * existing bookings. Dates/routes are chosen to avoid the Seed List dates.
 *
 * Usage: node scripts/seed-extra-flights.mjs
 */
import 'dotenv/config';
import { MongoClient, ObjectId } from 'mongodb';

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is missing');

const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
const db = client.db();
const now = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
};
const utcLocal = (date, hhmm, offset) => {
  const [h, m] = hhmm.split(':').map(Number);
  const x = new Date(`${date}T00:00:00Z`);
  x.setUTCHours(h - offset, m, 0, 0);
  return x;
};

const START = '2026-12-14';
const END = '2026-12-24';
const dates = [];
for (let d = START; d <= END; d = addDays(new Date(`${d}T00:00:00Z`), 1)) dates.push(d);

const ROUTES = [
  { from: 'CAI', to: 'DXB', depOff: 2, arrOff: 4, numbers: ['VY201', 'VY202'], times: ['08:00', '16:00'], base: 1800, exclude: ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'] },
  { from: 'DXB', to: 'CAI', depOff: 4, arrOff: 2, numbers: ['VY211', 'VY212'], times: ['09:00', '17:00'], base: 1900, exclude: ['2026-12-17', '2026-12-18'] },
  { from: 'CAI', to: 'CDG', depOff: 2, arrOff: 1, numbers: ['VY221'], times: ['07:00'], base: 2600, exclude: [] },
  { from: 'CDG', to: 'CAI', depOff: 1, arrOff: 2, numbers: ['VY222'], times: ['13:00'], base: 2700, exclude: [] },
  { from: 'CAI', to: 'LHR', depOff: 2, arrOff: 0, numbers: ['VY231'], times: ['10:00'], base: 3100, exclude: ['2026-12-22'] },
  { from: 'LHR', to: 'CAI', depOff: 0, arrOff: 2, numbers: ['VY232'], times: ['12:00'], base: 3200, exclude: [] },
  { from: 'CAI', to: 'LXR', depOff: 2, arrOff: 2, numbers: ['VY241'], times: ['08:00'], base: 1200, exclude: ['2026-12-17', '2026-12-21'] },
  { from: 'LXR', to: 'CAI', depOff: 2, arrOff: 2, numbers: ['VY242'], times: ['11:00'], base: 1250, exclude: ['2026-12-17', '2026-12-21'] },
];

try {
  const airline = await db.collection('airlines').findOne({ code: 'VY' });
  if (!airline) throw new Error('Tripelle Air (VY) not found');

  const duration = { 'CAI-DXB': 240, 'DXB-CAI': 240, 'CAI-CDG': 300, 'CDG-CAI': 300, 'CAI-LHR': 300, 'LHR-CAI': 300, 'CAI-LXR': 60, 'LXR-CAI': 60 };
  let flights = 0;
  let cabins = 0;

  for (const route of ROUTES) {
    const key = `${route.from}-${route.to}`;
    const mins = duration[key] ?? 180;
    for (const date of dates) {
      if (route.exclude.includes(date)) continue;
      for (let i = 0; i < route.times.length; i += 1) {
        const number = route.numbers[i];
        const dep = route.times[i];
        const [dh, dm] = dep.split(':').map(Number);
        const total = dh * 60 + dm + mins;
        const arr = `${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
        const exists = await db.collection('flights').findOne({
          airline: airline._id,
          flightNumber: number,
          departureLocalDate: date,
        });
        if (exists) continue;
        const flight = await db.collection('flights').insertOne({
          airline: airline._id,
          flightNumber: number,
          departureAirport: route.from,
          arrivalAirport: route.to,
          departureTime: utcLocal(date, dep, route.depOff),
          arrivalTime: utcLocal(date, arr, route.arrOff),
          departureLocalDate: date,
          status: 'Scheduled',
          cancellationPending: false,
          demoExtra: true,
          createdAt: now,
          updatedAt: now,
          __v: 0,
        });
        flights += 1;
        for (const cabin of [
          { cabinClass: 'Economy', totalSeats: 120, price: route.base, freeBags: 1, maxBagWeightKg: 23 },
          { cabinClass: 'Business', totalSeats: 16, price: Math.round(route.base * 2.2), freeBags: 2, maxBagWeightKg: 32 },
        ]) {
          await db.collection('cabins').insertOne({
            flight: flight.insertedId,
            cabinClass: cabin.cabinClass,
            totalSeats: cabin.totalSeats,
            bookedSeats: 0,
            heldSeats: 0,
            price: cabin.price,
            freeBags: cabin.freeBags,
            maxBagWeightKg: cabin.maxBagWeightKg,
            createdAt: now,
            updatedAt: now,
            __v: 0,
          });
          cabins += 1;
        }
      }
    }
  }
  console.log(`Added ${flights} demo flights and ${cabins} cabins under Tripelle Air.`);
} finally {
  await client.close();
}
