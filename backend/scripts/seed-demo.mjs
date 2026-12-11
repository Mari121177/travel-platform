/**
 * Add-only demo data for the deployed site.
 *
 * It only INSERTS records that do not exist yet (matched by name/title/number),
 * so it never deletes or overwrites anyone's data. Running it twice is safe.
 *
 * Usage:  node scripts/seed-demo.mjs
 * Needs MONGODB_URI in backend/.env (the same Atlas database the app uses).
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { MongoClient, ObjectId } from 'mongodb';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is missing in backend/.env');
  process.exit(1);
}

// Images downloaded into backend/uploads (committed to the repo so Render serves them).
const IMG = {
  cairo: '/uploads/75e4be0d-df1b-41e7-af10-603bd54a61dd.jpg',
  paris: '/uploads/4fb82563-743f-476e-a1f6-fd93a6b09b69.jpg',
  dubai: '/uploads/607008cb-0b2a-43d8-a335-49fb38eb547b.jpg',
  london: '/uploads/21a78011-a2ac-4eda-8907-c4067972ff31.jpg',
  newyork: '/uploads/b6eb42d7-c40c-466d-9a27-48596dab5250.jpg',
  tokyo: '/uploads/36daa8a8-ccab-4870-a8a2-1669807f1c82.jpg',
  hotelLobby: '/uploads/6feaa716-cb09-4551-9358-cac28035d08f.jpg',
  hotelRoom: '/uploads/e690f1c4-1fb2-4eee-aed5-e794a712d4e8.jpg',
  hotelPool: '/uploads/1bd842f6-80e5-4bad-8671-fd0611f8fb98.jpg',
  travel: '/uploads/1bae7143-6bcb-464d-9b06-93fc4b2397b8.jpg',
  beach: '/uploads/8760d87b-5154-466a-beeb-9bfc798d8253.jpg',
  rome: '/uploads/d2db3a1f-f975-417b-b3e7-e91e315c7e89.jpg',
};

const now = new Date();
const addDays = (date, days) => {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
};
const iso = (date) => date.toISOString().slice(0, 10);
const atUtc = (date, hhmm) => new Date(`${date}T${hhmm}:00Z`);

const AVAILABILITY_START = iso(now);
const AVAILABILITY_END = iso(addDays(now, 180));

const HOTELS = [
  {
    name: 'Nile Serenity Cairo',
    cityId: 'cairo',
    countryCode: 'EG',
    address: '12 Corniche El Nil, Cairo',
    description:
      'A calm riverside hotel a short walk from the Nile promenade, with a rooftop pool, Egyptian breakfast and rooms that face the water. Ideal for a first trip to Cairo.',
    photos: [IMG.cairo, IMG.hotelLobby, IMG.hotelRoom],
    starClass: 5,
    amenities: ['Free WiFi', 'Rooftop pool', 'Breakfast', 'Airport shuttle', 'Spa', '24h front desk'],
    star: 5,
    rooms: [
      { roomNumber: '101', type: 'Standard King', beds: 1, maxOccupancy: 2, pricePerNight: 140 },
      { roomNumber: '201', type: 'Deluxe Twin', beds: 2, maxOccupancy: 3, pricePerNight: 190 },
      { roomNumber: '301', type: 'Nile Suite', beds: 2, maxOccupancy: 5, pricePerNight: 310 },
    ],
  },
  {
    name: 'Maison Lumière Paris',
    cityId: 'paris',
    countryCode: 'FR',
    address: '24 Rue de Rivoli, Paris',
    description:
      'A boutique hotel in the heart of Paris with classic Parisian balconies, fresh pastries every morning and the Louvre within walking distance.',
    photos: [IMG.paris, IMG.hotelLobby, IMG.hotelRoom],
    starClass: 4,
    amenities: ['Free WiFi', 'Breakfast', 'Concierge', 'Bar', 'City view', 'Luggage storage'],
    rooms: [
      { roomNumber: '12', type: 'Classic Double', beds: 1, maxOccupancy: 2, pricePerNight: 210 },
      { roomNumber: '24', type: 'Superior Twin', beds: 2, maxOccupancy: 3, pricePerNight: 280 },
      { roomNumber: '31', type: 'Family Suite', beds: 2, maxOccupancy: 4, pricePerNight: 420 },
    ],
  },
  {
    name: 'Marina Skyline Dubai',
    cityId: 'dubai',
    countryCode: 'AE',
    address: 'Marina Walk, Dubai Marina, Dubai',
    description:
      'Modern rooms with floor-to-ceiling windows over the marina. A pool, gym and late breakfast make it easy to enjoy Dubai at any hour.',
    photos: [IMG.dubai, IMG.hotelPool, IMG.hotelRoom],
    starClass: 5,
    amenities: ['Free WiFi', 'Infinity pool', 'Gym', 'Breakfast', 'Parking', 'Sea view'],
    rooms: [
      { roomNumber: '1102', type: 'Marina King', beds: 1, maxOccupancy: 2, pricePerNight: 230 },
      { roomNumber: '1204', type: 'Twin Marina', beds: 2, maxOccupancy: 3, pricePerNight: 300 },
      { roomNumber: '1501', type: 'Skyline Suite', beds: 2, maxOccupancy: 5, pricePerNight: 520 },
    ],
  },
  {
    name: 'The Camden House London',
    cityId: 'london',
    countryCode: 'GB',
    address: '18 Camden Road, London',
    description:
      'A warm townhouse hotel near Camden Market, with a small garden, a honesty bar and quick links to the centre by tube.',
    photos: [IMG.london, IMG.hotelLobby, IMG.hotelRoom],
    starClass: 4,
    amenities: ['Free WiFi', 'Breakfast', 'Garden', 'Bar', 'Tube nearby', 'Pet friendly'],
    rooms: [
      { roomNumber: '3', type: 'Cozy Double', beds: 1, maxOccupancy: 2, pricePerNight: 160 },
      { roomNumber: '7', type: 'Garden Twin', beds: 2, maxOccupancy: 3, pricePerNight: 220 },
      { roomNumber: '9', type: 'Family Room', beds: 2, maxOccupancy: 4, pricePerNight: 290 },
    ],
  },
  {
    name: 'Central Park Suites New York',
    cityId: 'new_york',
    countryCode: 'US',
    address: '77 Central Park South, New York',
    description:
      'A polished Midtown stay with park views, a fitness centre and easy access to the subway, Broadway and the city museums.',
    photos: [IMG.newyork, IMG.hotelRoom, IMG.hotelPool],
    starClass: 5,
    amenities: ['Free WiFi', 'Gym', 'Breakfast', 'Park view', 'Concierge', 'Business centre'],
    rooms: [
      { roomNumber: '801', type: 'Park King', beds: 1, maxOccupancy: 2, pricePerNight: 280 },
      { roomNumber: '904', type: 'Deluxe Twin', beds: 2, maxOccupancy: 3, pricePerNight: 360 },
      { roomNumber: '1202', type: 'Central Suite', beds: 2, maxOccupancy: 5, pricePerNight: 610 },
    ],
  },
  {
    name: 'Sakura Boutique Tokyo',
    cityId: 'tokyo',
    countryCode: 'JP',
    address: '2-8 Shibuya, Tokyo',
    description:
      'A quiet, design-led hotel in Shibuya with compact but thoughtful rooms, a tea corner and a rooftop view of the city lights.',
    photos: [IMG.tokyo, IMG.hotelRoom, IMG.hotelLobby],
    starClass: 4,
    amenities: ['Free WiFi', 'Breakfast', 'Tea corner', 'Rooftop', 'Laundry', 'Luggage storage'],
    rooms: [
      { roomNumber: '402', type: 'Compact Double', beds: 1, maxOccupancy: 2, pricePerNight: 150 },
      { roomNumber: '505', type: 'Twin Room', beds: 2, maxOccupancy: 3, pricePerNight: 210 },
      { roomNumber: '701', type: 'Sakura Suite', beds: 2, maxOccupancy: 4, pricePerNight: 340 },
    ],
  },
];

const CABIN_TEMPLATES = [
  { cabinClass: 'Economy', totalSeats: 140, multiplier: 1, freeBags: 1, maxBagWeightKg: 23 },
  { cabinClass: 'Premium Economy', totalSeats: 32, multiplier: 1.6, freeBags: 2, maxBagWeightKg: 23 },
  { cabinClass: 'Business', totalSeats: 20, multiplier: 2.8, freeBags: 2, maxBagWeightKg: 32 },
  { cabinClass: 'First', totalSeats: 8, multiplier: 4.2, freeBags: 3, maxBagWeightKg: 32 },
];

const FLIGHTS = [
  { flightNumber: 'VY101', from: 'CAI', to: 'DXB', date: '2027-01-15', dep: '08:00', arr: '12:00', basePrice: 260 },
  { flightNumber: 'VY102', from: 'DXB', to: 'CAI', date: '2027-01-22', dep: '09:00', arr: '13:00', basePrice: 270 },
  { flightNumber: 'VY103', from: 'CAI', to: 'CDG', date: '2027-01-20', dep: '07:30', arr: '12:30', basePrice: 340 },
  { flightNumber: 'VY104', from: 'CDG', to: 'CAI', date: '2027-01-27', dep: '13:00', arr: '18:00', basePrice: 350 },
  { flightNumber: 'VY105', from: 'LHR', to: 'JFK', date: '2027-02-05', dep: '10:00', arr: '18:30', basePrice: 520 },
  { flightNumber: 'VY106', from: 'JFK', to: 'LHR', date: '2027-02-12', dep: '19:30', arr: '07:30', arrDayOffset: 1, basePrice: 540 },
  { flightNumber: 'VY107', from: 'CAI', to: 'LHR', date: '2027-02-18', dep: '06:00', arr: '11:00', basePrice: 410 },
  { flightNumber: 'VY108', from: 'LHR', to: 'CAI', date: '2027-02-25', dep: '12:00', arr: '18:00', basePrice: 420 },
  { flightNumber: 'VY109', from: 'FRA', to: 'CAI', date: '2027-03-04', dep: '09:00', arr: '14:00', basePrice: 330 },
  { flightNumber: 'VY110', from: 'CAI', to: 'FRA', date: '2027-03-11', dep: '15:00', arr: '20:00', basePrice: 340 },
  { flightNumber: 'VY111', from: 'DXB', to: 'LHR', date: '2027-03-18', dep: '04:00', arr: '12:00', basePrice: 450 },
  { flightNumber: 'VY112', from: 'LHR', to: 'DXB', date: '2027-03-25', dep: '14:00', arr: '23:00', basePrice: 460 },
];

const POSTS = [
  {
    title: 'A weekend in Cairo: pyramids, food and the Nile',
    tags: ['cairo', 'egypt', 'culture'],
    images: [IMG.cairo, IMG.travel],
    publishedAt: '2026-10-05',
    body:
      'Cairo rewards an early start. We began at the Giza plateau just after sunrise, when the air is still cool and the pyramids glow in the first light.\n\nFor lunch we crossed the river to Zamalek and ate koshari at a tiny counter that has been serving the same recipe for decades. In the evening we walked the Corniche, watched the feluccas turn on the Nile and ended with mint tea on a rooftop.\n\nTwo days is enough to fall in love with the city, but give yourself three if you can: the Egyptian Museum and Islamic Cairo deserve a slow morning each.',
  },
  {
    title: 'Paris in autumn: a slow travel guide',
    tags: ['paris', 'france', 'autumn'],
    images: [IMG.paris],
    publishedAt: '2026-10-20',
    body:
      'Autumn is the kindest season in Paris. The queues are shorter, the light is softer and the parks turn gold without the summer crowds.\n\nOur plan was simple: one arrondissement a day. We started with the Louvre and the Tuileries, spent the next morning in Le Marais and finished with a long walk along the Seine at sunset.\n\nBook one good dinner, keep the rest spontaneous, and always leave room for a bakery stop between museums.',
  },
  {
    title: 'Dubai beyond the skyscrapers',
    tags: ['dubai', 'uae', 'beach'],
    images: [IMG.dubai, IMG.beach],
    publishedAt: '2026-11-02',
    body:
      'It is easy to see Dubai only through its skyline, but the city is at its best near the water. We spent a morning at Kite Beach, ate lunch in Al Fahidi and took an abra across the creek for a few dirhams.\n\nThe desert trip was worth the early start: dunes at sunrise, a quiet breakfast and a swim before the heat arrived.\n\nLeave one evening free for the marina. The lights are the show, and the walk is free.',
  },
  {
    title: '48 hours in London on a budget',
    tags: ['london', 'uk', 'budget'],
    images: [IMG.london],
    publishedAt: '2026-11-18',
    body:
      'London can be expensive, but the best things are still free. We started at the British Museum, walked through Covent Garden and crossed the river for the South Bank sunset.\n\nFor food, skip the tourist strips and look for market stalls: Borough Market for lunch, and a small pub dinner away from the main road.\n\nA travelcard pays for itself after a few trips, and the buses are the cheapest sightseeing you will find.',
  },
  {
    title: "A first-timer's guide to Tokyo",
    tags: ['tokyo', 'japan', 'food'],
    images: [IMG.tokyo, IMG.travel],
    publishedAt: '2026-12-01',
    body:
      'Tokyo is large, but it works best in small neighbourhoods. We based ourselves in Shibuya and spent each day in one area: Asakusa and the old temple streets, then Ginza, then a long evening in Shinjuku.\n\nConvenience stores are genuinely good for breakfast, and the train system becomes intuitive after the first day.\n\nCarry cash for small shops, learn a few words, and do not over-plan. The city rewards wandering.',
  },
];

const ITINERARIES = [
  {
    title: 'Egypt & Dubai: a 6-day escape',
    countries: ['EG', 'AE'],
    startDate: '2027-03-01',
    days: [
      {
        cityId: 'cairo',
        notes: 'Arrival and the Nile',
        activities: [
          { name: 'Nile dinner cruise', description: 'Evening boat with dinner and music.', time: '19:00', cost: 45, currency: 'USD' },
          { name: 'Khan el-Khalili walk', description: 'Old bazaar lanes and mint tea.', time: '16:00', cost: 10, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 140, currency: 'USD' },
          { category: 'food', amount: 55, currency: 'USD' },
          { category: 'local_transport', amount: 15, currency: 'USD' },
        ],
      },
      {
        cityId: 'cairo',
        notes: 'Pyramids day',
        activities: [
          { name: 'Giza pyramids and Sphinx', description: 'Guided morning at the plateau.', time: '08:00', cost: 35, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 140, currency: 'USD' },
          { category: 'food', amount: 45, currency: 'USD' },
          { category: 'activities', amount: 20, currency: 'USD' },
        ],
      },
      {
        cityId: 'cairo',
        notes: 'Museums and markets',
        activities: [
          { name: 'Egyptian Museum', description: 'Highlights tour.', time: '10:00', cost: 25, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 140, currency: 'USD' },
          { category: 'food', amount: 50, currency: 'USD' },
        ],
      },
      {
        cityId: 'dubai',
        notes: 'Fly to Dubai',
        activities: [
          { name: 'Dubai Marina walk', description: 'Evening walk by the water.', time: '19:30', cost: 0, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 230, currency: 'USD' },
          { category: 'food', amount: 70, currency: 'USD' },
          { category: 'local_transport', amount: 25, currency: 'USD' },
        ],
        transport: { mode: 'flight', from: 'cairo', to: 'dubai', amount: 260, currency: 'USD' },
      },
      {
        cityId: 'dubai',
        notes: 'Beach and old town',
        activities: [
          { name: 'Kite Beach morning', description: 'Swim and beach walk.', time: '09:00', cost: 0, currency: 'USD' },
          { name: 'Al Fahidi and abra ride', description: 'Old Dubai and creek crossing.', time: '16:00', cost: 8, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 230, currency: 'USD' },
          { category: 'food', amount: 65, currency: 'USD' },
        ],
      },
      {
        cityId: 'dubai',
        notes: 'Desert sunrise and departure',
        activities: [
          { name: 'Desert sunrise safari', description: 'Dunes, breakfast and a camel ride.', time: '05:00', cost: 75, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 230, currency: 'USD' },
          { category: 'food', amount: 45, currency: 'USD' },
        ],
      },
    ],
  },
  {
    title: 'Paris & London city break',
    countries: ['FR', 'GB'],
    startDate: '2027-04-10',
    days: [
      {
        cityId: 'paris',
        notes: 'Arrival in Paris',
        activities: [{ name: 'Seine sunset walk', description: 'Walk from Notre-Dame to the Louvre.', time: '18:00', cost: 0, currency: 'EUR' }],
        budgets: [
          { category: 'accommodation', amount: 210, currency: 'EUR' },
          { category: 'food', amount: 60, currency: 'EUR' },
          { category: 'local_transport', amount: 12, currency: 'EUR' },
        ],
      },
      {
        cityId: 'paris',
        notes: 'Museums and Marais',
        activities: [{ name: 'Louvre morning', description: 'Highlights and the Tuileries.', time: '09:00', cost: 22, currency: 'EUR' }],
        budgets: [
          { category: 'accommodation', amount: 210, currency: 'EUR' },
          { category: 'food', amount: 55, currency: 'EUR' },
        ],
      },
      {
        cityId: 'paris',
        notes: 'Montmartre and departure',
        activities: [{ name: 'Montmartre walk', description: 'Sacre-Coeur and the small streets.', time: '10:00', cost: 0, currency: 'EUR' }],
        budgets: [
          { category: 'accommodation', amount: 210, currency: 'EUR' },
          { category: 'food', amount: 50, currency: 'EUR' },
        ],
      },
      {
        cityId: 'london',
        notes: 'Eurostar to London',
        activities: [{ name: 'South Bank evening', description: 'Tate Modern and the river.', time: '18:00', cost: 0, currency: 'GBP' }],
        budgets: [
          { category: 'accommodation', amount: 160, currency: 'GBP' },
          { category: 'food', amount: 55, currency: 'GBP' },
          { category: 'local_transport', amount: 15, currency: 'GBP' },
        ],
        transport: { mode: 'train', from: 'paris', to: 'london', amount: 95, currency: 'EUR' },
      },
      {
        cityId: 'london',
        notes: 'Museums and markets',
        activities: [{ name: 'British Museum', description: 'Free morning visit.', time: '10:00', cost: 0, currency: 'GBP' }],
        budgets: [
          { category: 'accommodation', amount: 160, currency: 'GBP' },
          { category: 'food', amount: 50, currency: 'GBP' },
        ],
      },
      {
        cityId: 'london',
        notes: 'Last day',
        activities: [{ name: 'Borough Market lunch', description: 'Market stalls and a walk along the Thames.', time: '12:00', cost: 18, currency: 'GBP' }],
        budgets: [
          { category: 'accommodation', amount: 160, currency: 'GBP' },
          { category: 'food', amount: 45, currency: 'GBP' },
        ],
      },
    ],
  },
  {
    title: 'Tokyo in 4 days',
    countries: ['JP'],
    startDate: '2027-05-05',
    days: [
      {
        cityId: 'tokyo',
        notes: 'Shibuya and Shinjuku',
        activities: [
          { name: 'Shibuya crossing and streets', description: 'First walk around the city.', time: '15:00', cost: 0, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 150, currency: 'USD' },
          { category: 'food', amount: 45, currency: 'USD' },
          { category: 'local_transport', amount: 12, currency: 'USD' },
        ],
      },
      {
        cityId: 'tokyo',
        notes: 'Asakusa and old Tokyo',
        activities: [
          { name: 'Senso-ji temple', description: 'Temple and Nakamise street.', time: '09:00', cost: 0, currency: 'USD' },
          { name: 'Sumida river walk', description: 'Quiet walk and city views.', time: '16:00', cost: 0, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 150, currency: 'USD' },
          { category: 'food', amount: 40, currency: 'USD' },
        ],
      },
      {
        cityId: 'tokyo',
        notes: 'Food and design',
        activities: [
          { name: 'Tsukiji food walk', description: 'Breakfast and market tasting.', time: '08:30', cost: 30, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 150, currency: 'USD' },
          { category: 'food', amount: 55, currency: 'USD' },
        ],
      },
      {
        cityId: 'tokyo',
        notes: 'Last morning',
        activities: [
          { name: 'Meiji Shrine', description: 'Quiet morning in the park.', time: '09:00', cost: 0, currency: 'USD' },
        ],
        budgets: [
          { category: 'accommodation', amount: 150, currency: 'USD' },
          { category: 'food', amount: 35, currency: 'USD' },
        ],
      },
    ],
  },
];

const REVIEW_COMMENTS = [
  'Wonderful stay. The staff were kind and the location made everything easy.',
  'Great value for the area. Breakfast was fresh and the room was spotless.',
  'Lovely views and a very comfortable bed. We would stay again.',
  'Perfect base for exploring the city. Quiet at night and close to transport.',
  'The room was spacious and check-in was quick. Highly recommended.',
  'Beautiful hotel and helpful team. The pool was a highlight.',
];

async function main() {
  const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const db = client.db();
  const summary = { hotels: 0, rooms: 0, flights: 0, cabins: 0, posts: 0, comments: 0, likes: 0, itineraries: 0, reviews: 0 };

  // ---------- demo user ----------
  let demo = await db.collection('users').findOne({ email: 'demo@voyara.com' });
  if (!demo) {
    const doc = {
      name: 'Tripelle Explorer',
      email: 'demo@voyara.com',
      passwordHash: bcrypt.hashSync('Demo1234', 10),
      role: 'user',
      status: 'active',
      phone: '+20 100 000 0000',
      preferredCurrency: 'USD',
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
    };
    const result = await db.collection('users').insertOne(doc);
    demo = { ...doc, _id: result.insertedId };
    console.log('Created demo user demo@voyara.com / Demo1234');
  }

  const others = await db
    .collection('users')
    .find({ _id: { $ne: demo._id }, status: 'active' })
    .project({ _id: 1, name: 1 })
    .limit(8)
    .toArray();
  const people = others.length ? others : [{ _id: demo._id, name: demo.name }];
  const personAt = (i) => people[i % people.length];

  // ---------- hotels + rooms ----------
  const hotelIds = [];
  for (const def of HOTELS) {
    let hotel = await db.collection('hotels').findOne({ name: def.name });
    if (!hotel) {
      const doc = {
        name: def.name,
        address: def.address,
        cityId: def.cityId,
        countryCode: def.countryCode,
        description: def.description,
        photos: def.photos,
        starClass: def.starClass,
        amenities: def.amenities,
        checkInTime: '14:00',
        checkOutTime: '12:00',
        cancellationTiers: [
          { daysBefore: 14, refundPercent: 100 },
          { daysBefore: 7, refundPercent: 75 },
          { daysBefore: 2, refundPercent: 40 },
          { daysBefore: 0, refundPercent: 0 },
        ],
        ratingAvg: 0,
        ratingCount: 0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      };
      const result = await db.collection('hotels').insertOne(doc);
      hotel = { ...doc, _id: result.insertedId };
      summary.hotels += 1;
    }
    hotelIds.push(hotel);

    for (const room of def.rooms) {
      const exists = await db
        .collection('rooms')
        .findOne({ hotelId: hotel._id, roomNumber: room.roomNumber });
      if (exists) continue;
      await db.collection('rooms').insertOne({
        hotelId: hotel._id,
        roomNumber: room.roomNumber,
        type: room.type,
        beds: room.beds,
        maxOccupancy: room.maxOccupancy,
        pricePerNight: room.pricePerNight,
        isActive: true,
        availabilityRanges: [{ start: AVAILABILITY_START, end: AVAILABILITY_END }],
        blockedRanges: [],
        createdAt: now,
        updatedAt: now,
        __v: 0,
      });
      summary.rooms += 1;
    }
  }

  // ---------- reviews for the demo hotels ----------
  for (const [index, hotel] of hotelIds.entries()) {
    for (let i = 0; i < 3; i += 1) {
      const comment = REVIEW_COMMENTS[(index + i) % REVIEW_COMMENTS.length];
      const exists = await db.collection('reviews').findOne({ hotelId: hotel._id, comment });
      if (exists) continue;
      await db.collection('reviews').insertOne({
        bookingId: new ObjectId(),
        userId: personAt(index + i)._id,
        hotelId: hotel._id,
        rating: i === 1 ? 4 : 5,
        comment,
        isHidden: false,
        reply: i === 0 ? 'Thank you for staying with us — we hope to welcome you again soon!' : null,
        repliedAt: i === 0 ? now : null,
        createdAt: addDays(now, -10 - index * 3 - i),
        updatedAt: now,
        __v: 0,
      });
      summary.reviews += 1;
    }
    const agg = await db
      .collection('reviews')
      .aggregate([
        { $match: { hotelId: hotel._id, isHidden: { $ne: true } } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ])
      .toArray();
    if (agg[0]) {
      await db.collection('hotels').updateOne(
        { _id: hotel._id },
        {
          $set: {
            ratingAvg: Math.round(agg[0].avg * 10) / 10,
            ratingCount: agg[0].count,
            updatedAt: now,
          },
        },
      );
    }
  }

  // ---------- airline + flights + cabins ----------
  let airline = await db.collection('airlines').findOne({ code: 'VY' });
  if (!airline) {
    const doc = {
      name: 'Tripelle Air',
      code: 'VY',
      isActive: true,
      extraBagPrice: 45,
      maxExtraBags: 3,
      cancellationTiers: [
        { daysBeforeDeparture: 14, refundPercent: 100 },
        { daysBeforeDeparture: 7, refundPercent: 75 },
        { daysBeforeDeparture: 2, refundPercent: 40 },
        { daysBeforeDeparture: 0, refundPercent: 0 },
      ],
      createdAt: now,
      updatedAt: now,
      __v: 0,
    };
    const result = await db.collection('airlines').insertOne(doc);
    airline = { ...doc, _id: result.insertedId };
    console.log('Created airline Tripelle Air (VY)');
  }

  for (const def of FLIGHTS) {
    let flight = await db.collection('flights').findOne({
      airline: airline._id,
      flightNumber: def.flightNumber,
      departureLocalDate: def.date,
    });
    if (!flight) {
      const arrDate = def.arrDayOffset ? iso(addDays(new Date(`${def.date}T00:00:00Z`), def.arrDayOffset)) : def.date;
      const doc = {
        airline: airline._id,
        flightNumber: def.flightNumber,
        departureAirport: def.from,
        arrivalAirport: def.to,
        departureTime: atUtc(def.date, def.dep),
        arrivalTime: atUtc(arrDate, def.arr),
        departureLocalDate: def.date,
        status: 'Scheduled',
        cancellationPending: false,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      };
      const result = await db.collection('flights').insertOne(doc);
      flight = { ...doc, _id: result.insertedId };
      summary.flights += 1;
    }
    for (const cabin of CABIN_TEMPLATES) {
      const exists = await db
        .collection('cabins')
        .findOne({ flight: flight._id, cabinClass: cabin.cabinClass });
      if (exists) continue;
      await db.collection('cabins').insertOne({
        flight: flight._id,
        cabinClass: cabin.cabinClass,
        totalSeats: cabin.totalSeats,
        bookedSeats: 0,
        heldSeats: 0,
        price: Math.round(def.basePrice * cabin.multiplier),
        freeBags: cabin.freeBags,
        maxBagWeightKg: cabin.maxBagWeightKg,
        createdAt: now,
        updatedAt: now,
        __v: 0,
      });
      summary.cabins += 1;
    }
  }

  // ---------- blog posts + comments + likes ----------
  const postIds = [];
  for (const [index, def] of POSTS.entries()) {
    let post = await db.collection('posts').findOne({ title: def.title });
    if (!post) {
      const publishedAt = new Date(`${def.publishedAt}T09:00:00Z`);
      const doc = {
        authorId: demo._id,
        title: def.title,
        body: def.body,
        tags: def.tags,
        images: def.images,
        status: 'published',
        publishedAt,
        itineraryId: null,
        likeCount: 0,
        commentCount: 0,
        isHidden: false,
        createdAt: publishedAt,
        updatedAt: publishedAt,
        __v: 0,
      };
      const result = await db.collection('posts').insertOne(doc);
      post = { ...doc, _id: result.insertedId };
      summary.posts += 1;
    }
    postIds.push(post);

    const comments = [
      'Saving this for my next trip — thank you for the detail!',
      'Beautiful photos. Which month would you recommend?',
      'I did a similar route last year and loved it.',
    ];
    for (let i = 0; i < 2; i += 1) {
      const text = comments[(index + i) % comments.length];
      const exists = await db.collection('comments').findOne({ postId: post._id, text });
      if (exists) continue;
      await db.collection('comments').insertOne({
        postId: post._id,
        authorId: personAt(index + i)._id,
        text,
        isHidden: false,
        createdAt: addDays(now, -5 - i),
        updatedAt: addDays(now, -5 - i),
        __v: 0,
      });
      summary.comments += 1;
    }

    for (let i = 0; i < Math.min(4, people.length); i += 1) {
      const userId = personAt(index + i)._id;
      const exists = await db.collection('likes').findOne({ postId: post._id, userId });
      if (exists) continue;
      await db.collection('likes').insertOne({
        postId: post._id,
        userId,
        createdAt: addDays(now, -3 - i),
        updatedAt: addDays(now, -3 - i),
        __v: 0,
      });
      summary.likes += 1;
    }

    const [commentCount, likeCount] = await Promise.all([
      db.collection('comments').countDocuments({ postId: post._id, isHidden: { $ne: true } }),
      db.collection('likes').countDocuments({ postId: post._id }),
    ]);
    await db.collection('posts').updateOne(
      { _id: post._id },
      { $set: { commentCount, likeCount, updatedAt: now } },
    );
  }

  // ---------- public itineraries ----------
  for (const def of ITINERARIES) {
    const exists = await db.collection('itineraries').findOne({ title: def.title });
    if (exists) continue;

    const days = def.days.map((day) => ({
      _id: new ObjectId(),
      cityId: day.cityId,
      notes: day.notes,
    }));
    const startDate = new Date(`${def.startDate}T00:00:00Z`);
    const doc = {
      ownerId: demo._id,
      title: def.title,
      countries: def.countries,
      startDate,
      visibility: 'public',
      days,
      isHidden: false,
      clonedFrom: null,
      createdAt: now,
      updatedAt: now,
      __v: 0,
    };
    const result = await db.collection('itineraries').insertOne(doc);
    const itineraryId = result.insertedId;
    summary.itineraries += 1;

    for (let i = 0; i < def.days.length; i += 1) {
      const dayDef = def.days[i];
      const dayId = days[i]._id;
      const cityImage = IMG[dayDef.cityId] ?? IMG.travel;

      for (let j = 0; j < dayDef.activities.length; j += 1) {
        const activity = dayDef.activities[j];
        await db.collection('activities').insertOne({
          itineraryId,
          dayId,
          name: activity.name,
          description: activity.description,
          time: activity.time,
          cost: activity.cost,
          currency: activity.currency,
          images: j === 0 ? [cityImage] : [],
          createdAt: now,
          updatedAt: now,
          __v: 0,
        });
      }

      for (const budget of dayDef.budgets) {
        await db.collection('budget_entries').insertOne({
          itineraryId,
          dayId,
          category: budget.category,
          amount: budget.amount,
          currency: budget.currency,
          createdAt: now,
          updatedAt: now,
          __v: 0,
        });
      }

      if (dayDef.transport) {
        const t = dayDef.transport;
        await db.collection('transport_costs').insertOne({
          itineraryId,
          dayId,
          mode: t.mode,
          fromCityId: t.from,
          toCityId: t.to,
          amount: t.amount,
          currency: t.currency,
          createdAt: now,
          updatedAt: now,
          __v: 0,
        });
      }
    }
  }

  console.log('\nDemo seed complete (add-only).');
  console.log(JSON.stringify(summary, null, 2));
  console.log('\nDemo login: demo@voyara.com / Demo1234');
  await client.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
