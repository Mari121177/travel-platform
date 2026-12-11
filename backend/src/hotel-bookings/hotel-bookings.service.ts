import {
  BadRequestException,
  ConflictException,
  forwardRef,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { CreateHotelBookingDto } from './dto/create-hotel-booking.dto';
import {
  BookingGroup,
  ListBookingsQueryDto,
  ListReservationsQueryDto,
} from './dto/queries.dto';
import { diffDays, isValidDateString, nightsBetween, round2, todayString } from './date.util';
import {
  BookingStatus,
  HOLD_MINUTES,
  PAGE_SIZE,
  RoomNightStatus,
} from './hotel-booking.constants';
import { AccountStatus } from '../common/enums/account-status.enum';
import { HotelsService } from '../hotels/hotels.service';
import { NotificationType } from '../notifications/notification-type.enum';
import { NotificationsService } from '../notifications/notifications.service';
import { formatMoney } from '../payments/payments.constants';
import { User, UserDocument } from '../users/schemas/user.schema';
import type {
  AdminBookingStatus,
  AdminHotelBookingFilter,
  AdminHotelBookingItem,
  AdminHotelBookingPage,
} from './ports/admin-bookings.types';
import type { PayableBooking } from './ports/hotel-booking.port';
import type { PaymentsPort } from './ports/payments.port';
import { PAYMENTS_PORT } from './ports/payments.port';
import { HotelBooking, HotelBookingDocument } from './schemas/hotel-booking.schema';
import { RoomNight, RoomNightDocument } from './schemas/room-night.schema';

const oid = (id: string | Types.ObjectId) => new Types.ObjectId(String(id));
const isDuplicateKey = (e: unknown) => (e as { code?: number })?.code === 11000;

@Injectable()
export class HotelBookingsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HotelBookingsService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectModel(HotelBooking.name) private readonly bookingModel: Model<HotelBookingDocument>,
    @InjectModel(RoomNight.name) private readonly roomNightModel: Model<RoomNightDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectConnection() private readonly connection: Connection,
    // circular with HotelsService (it calls our helpers): forwardRef on both sides
    @Inject(forwardRef(() => HotelsService)) private readonly hotels: HotelsService,
    private readonly notifications: NotificationsService, // send() never throws
    // provided by payments (member 7); optional so we work before it is merged
    @Optional() @Inject(PAYMENTS_PORT) private readonly payments?: PaymentsPort,
  ) {}

  // ---- hold expiry job (HTL-18) ----
  onModuleInit() {
    this.timer = setInterval(() => {
      this.expireStaleHolds().catch((e) => this.logger.error('expireStaleHolds failed', e));
    }, 60_000);
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /**
   * PendingPayment past its hold -> Expired, rooms released.
   * Each booking is flipped with one conditional update, so when several backends run this
   * timer against the same database only the one that wins releases the rooms and calls payments.
   */
  async expireStaleHolds(): Promise<number> {
    const stale = await this.bookingModel
      .find({ status: BookingStatus.PendingPayment, holdExpiresAt: { $lt: new Date() } })
      .select('_id');
    let expired = 0;
    for (const { _id } of stale) {
      const won = await this.bookingModel.findOneAndUpdate(
        { _id, status: BookingStatus.PendingPayment, holdExpiresAt: { $lt: new Date() } },
        { $set: { status: BookingStatus.Expired } },
        { new: true },
      );
      if (!won) continue; // confirmed, cancelled or expired by someone else in the meantime
      expired++;
      await this.roomNightModel.deleteMany({ bookingId: _id, status: RoomNightStatus.Held });
      if (this.payments) {
        try {
          await this.payments.cancelForExpiredHold('hotel', String(_id));
        } catch (e) {
          this.logger.error(`cancelForExpiredHold failed for ${String(_id)}`, e);
        }
      }
    }
    return expired;
  }

  // ---- HTL-16 + HTL-18: create reservation and hold all rooms atomically ----
  async create(userId: string, dto: CreateHotelBookingDto) {
    const { checkIn, checkOut } = dto;
    this.assertStayDates(checkIn, checkOut);

    const guests = dto.rooms.map((r) => ({
      roomId: r.roomId.toLowerCase(), // ObjectId strings are compared in lowercase
      adults: r.adults,
      childrenAges: r.childrenAges ?? [],
    }));
    const roomIds = guests.map((g) => g.roomId);
    if (new Set(roomIds).size !== roomIds.length) {
      throw new BadRequestException('The same room cannot be selected twice');
    }
    if (guests.reduce((sum, g) => sum + g.adults, 0) < 1) {
      throw new BadRequestException('A reservation needs at least one adult');
    }

    const hotel = await this.hotels.findHotelById(dto.hotelId);
    if (!hotel) throw new NotFoundException('Hotel not found');
    // findHotelById already returns 404 for deactivated hotels; kept as a defensive check
    if (!hotel.isActive) throw new ConflictException('Hotel is not available for booking');

    const rooms = await this.hotels.findRoomsByIds(roomIds);
    const byId = new Map(rooms.map((r) => [String(r._id), r]));

    const nights = nightsBetween(checkIn, checkOut);
    const nightCount = nights.length;

    const bookedRooms = guests.map((g) => {
      const room = byId.get(g.roomId);
      if (!room) throw new NotFoundException(`Room ${g.roomId} not found`);
      if (String(room.hotelId) !== String(hotel._id)) {
        throw new BadRequestException('All rooms must belong to the same hotel');
      }
      const headcount = g.adults + g.childrenAges.length;
      if (headcount < 1) {
        throw new BadRequestException(`Room ${room.roomNumber} needs at least one guest`);
      }
      if (headcount > room.maxOccupancy) {
        throw new BadRequestException(
          `Room ${room.roomNumber} allows at most ${room.maxOccupancy} guests`,
        );
      }
      return {
        roomId: room._id,
        roomNumber: room.roomNumber,
        roomType: room.type,
        pricePerNight: room.pricePerNight,
        adults: g.adults,
        childrenAges: g.childrenAges,
      };
    });

    const totalPrice = round2(
      bookedRooms.reduce((sum, r) => sum + nightCount * r.pricePerNight, 0),
    );
    const now = new Date();
    const holdExpiresAt = new Date(now.getTime() + HOLD_MINUTES * 60_000);

    try {
      const booking = await this.connection.transaction(async (session) => {
        // free stale holds on these nights (TTL-free cleanup, keeps unique index usable)
        await this.roomNightModel.deleteMany(
          {
            roomId: { $in: bookedRooms.map((r) => r.roomId) },
            date: { $in: nights },
            status: RoomNightStatus.Held,
            holdExpiresAt: { $lte: now },
          },
          { session },
        );

        // all-or-nothing: first failing room rejects the whole request
        for (const r of bookedRooms) {
          const ok = await this.hotels.checkRoomAvailability(
            String(r.roomId),
            checkIn,
            checkOut, // stay dates; HotelsService converts to inclusive nights
            session,
          );
          if (!ok) {
            throw new ConflictException({
              message: `Room ${r.roomNumber} is not available for the requested stay`,
              roomId: String(r.roomId),
            });
          }
        }

        const [created] = await this.bookingModel.create(
          [
            {
              userId: oid(userId),
              hotelId: hotel._id,
              hotelName: hotel.name,
              checkIn,
              checkOut,
              nights: nightCount,
              rooms: bookedRooms,
              totalPrice,
              status: BookingStatus.PendingPayment,
              holdExpiresAt,
              cancellationTiers: (hotel.cancellationTiers ?? []).map((t) => ({
                daysBefore: t.daysBefore,
                refundPercent: t.refundPercent,
              })),
              checkInTime: hotel.checkInTime,
              checkOutTime: hotel.checkOutTime,
            },
          ],
          { session },
        );

        // unique (roomId, date) index is the real concurrency guard
        await this.roomNightModel.insertMany(
          bookedRooms.flatMap((r) =>
            nights.map((date) => ({
              roomId: r.roomId,
              hotelId: hotel._id,
              bookingId: created._id,
              date,
              status: RoomNightStatus.Held,
              holdExpiresAt,
            })),
          ),
          { session },
        );
        return created;
      });
      return this.toView(booking);
    } catch (e) {
      if (isDuplicateKey(e)) {
        throw new ConflictException('One of the rooms was just booked by someone else');
      }
      throw e;
    }
  }

  // ---- HTL-17: called by payments (member 7) after the Stripe webhook is verified ----
  /**
   * Atomic: one conditional update flips PendingPayment -> Confirmed, and inside the same
   * transaction every night must still be held. Two overlapping calls (webhook retry, two
   * backends) cannot both confirm, and a hold that expired meanwhile cannot be confirmed.
   * Throws 409 when it cannot confirm; payments then refunds the user in full.
   */
  async confirmBooking(bookingId: string, paymentId?: string) {
    if (!/^[a-f\d]{24}$/i.test(bookingId)) throw new NotFoundException('Reservation not found');
    const id = oid(bookingId);

    let confirmed: HotelBookingDocument | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const reference = `HB-${randomBytes(4).toString('hex').toUpperCase()}`;
      try {
        confirmed = await this.connection.transaction(async (session) => {
          const doc = await this.bookingModel.findOneAndUpdate(
            { _id: id, status: BookingStatus.PendingPayment, holdExpiresAt: { $gte: new Date() } },
            {
              $set: {
                status: BookingStatus.Confirmed,
                reference,
                holdExpiresAt: null,
                ...(paymentId ? { paymentId } : {}),
              },
            },
            { new: true, session },
          );
          if (!doc) return null;
          const nights = await this.roomNightModel.updateMany(
            { bookingId: doc._id, status: RoomNightStatus.Held },
            { $set: { status: RoomNightStatus.Confirmed, holdExpiresAt: null } },
            { session },
          );
          if (nights.modifiedCount !== doc.rooms.length * doc.nights) {
            // the held nights were released meanwhile: roll everything back
            throw new ConflictException('The rooms of this reservation are no longer held');
          }
          return doc;
        });
        break;
      } catch (e) {
        // duplicate reference (unique index): nothing was written, try a new one
        if (isDuplicateKey(e) && attempt < 4) continue;
        throw e;
      }
    }

    if (!confirmed) {
      const current = await this.bookingModel.findById(id);
      if (!current) throw new NotFoundException('Reservation not found');
      if (current.status === BookingStatus.Confirmed) return this.toView(current); // webhook retry
      if (current.status !== BookingStatus.PendingPayment) {
        throw new ConflictException(`Cannot confirm a ${current.status} reservation`);
      }
      throw new ConflictException('The hold on this reservation has expired');
    }

    // only the call that won the flip gets here, so the notification is sent once
    await this.notifications.send(
      confirmed.userId,
      NotificationType.BOOKING_CONFIRMED,
      `Your reservation ${confirmed.reference} at ${confirmed.hotelName} is confirmed (${confirmed.checkIn} to ${confirmed.checkOut}).`,
      { bookingType: 'hotel', bookingId: String(confirmed._id), reference: confirmed.reference },
    );
    return this.toView(confirmed);
  }

  /**
   * Public helper for payments when a payment fails before confirmation (not called today:
   * the timer above covers it). Atomic, like expireStaleHolds.
   */
  async expireBooking(bookingId: string) {
    const booking = await this.bookingModel.findOneAndUpdate(
      { _id: oid(bookingId), status: BookingStatus.PendingPayment },
      { $set: { status: BookingStatus.Expired } },
      { new: true },
    );
    if (!booking) return;
    await this.roomNightModel.deleteMany({ bookingId: booking._id, status: RoomNightStatus.Held });
  }

  /** PAY-02: payments stores policy acceptance on the reservation. */
  async markPoliciesAccepted(bookingId: string, userId: string) {
    const booking = await this.findOwned(userId, bookingId);
    if (
      booking.status !== BookingStatus.PendingPayment ||
      !booking.holdExpiresAt ||
      booking.holdExpiresAt < new Date()
    ) {
      throw new ConflictException('Policies can only be accepted while the reservation awaits payment');
    }
    booking.policiesAcceptedAt = new Date();
    await booking.save();
    return this.toView(booking);
  }

  /** For payments (member 7): everything needed to start/verify a payment. No ownership check. */
  async getPayableBooking(bookingId: string): Promise<PayableBooking> {
    const b = await this.bookingModel.findById(bookingId).lean();
    if (!b) throw new NotFoundException('Reservation not found');
    let hotelActive = true;
    try {
      await this.hotels.findHotelById(String(b.hotelId)); // 404 for deactivated/missing hotels
    } catch (e) {
      if (!(e instanceof NotFoundException)) throw e;
      hotelActive = false;
    }
    return {
      bookingId: String(b._id),
      type: 'hotel',
      reference: b.reference ?? null,
      hotelName: b.hotelName,
      userId: String(b.userId),
      status: b.status,
      totalPrice: b.totalPrice,
      holdExpiresAt: b.holdExpiresAt ?? null,
      hotelActive,
      policies: {
        cancellationTiers: (b.cancellationTiers ?? []).map((t) => ({
          daysBefore: t.daysBefore,
          refundPercent: t.refundPercent,
        })),
        checkInTime: b.checkInTime,
        checkOutTime: b.checkOutTime,
      },
      policiesAcceptedAt: b.policiesAcceptedAt ?? null,
    };
  }

  // ---- HTL-20 ----
  async list(userId: string, query: ListBookingsQueryDto) {
    const today = todayString();
    const filter: Record<string, unknown> = { userId: oid(userId) };
    switch (query.group) {
      case BookingGroup.Upcoming:
        filter.$or = [
          { status: BookingStatus.Confirmed, checkOut: { $gte: today } },
          { status: BookingStatus.PendingPayment, holdExpiresAt: { $gt: new Date() } },
        ];
        break;
      case BookingGroup.Past:
        filter.status = BookingStatus.Confirmed;
        filter.checkOut = { $lt: today };
        break;
      case BookingGroup.Cancelled:
        filter.status = BookingStatus.Cancelled;
        break;
      default:
        filter.status = { $ne: BookingStatus.Expired };
    }
    return this.paginate(filter, query.page ?? 1);
  }

  async getOne(userId: string, id: string) {
    return this.toView(await this.findOwned(userId, id));
  }

  // ---- HTL-21 ----
  async cancellationQuote(userId: string, id: string) {
    const booking = await this.findOwned(userId, id);
    this.assertCancellable(booking);
    return this.computeRefund(booking);
  }

  async cancel(userId: string, id: string) {
    const existing = await this.findOwned(userId, id);
    this.assertCancellable(existing);
    const refund = this.computeRefund(existing);

    // Atomic: only one request can flip Confirmed -> Cancelled, so the refund is created once.
    const booking = await this.connection.transaction(async (session) => {
      const doc = await this.bookingModel.findOneAndUpdate(
        { _id: existing._id, userId: existing.userId, status: BookingStatus.Confirmed },
        {
          $set: {
            status: BookingStatus.Cancelled,
            cancelledAt: new Date(),
            refundPercent: refund.refundPercent,
            refundAmount: refund.refundAmount,
          },
        },
        { new: true, session },
      );
      if (!doc) throw new ConflictException('This reservation is no longer Confirmed');
      await this.roomNightModel.deleteMany({ bookingId: doc._id }, { session });
      return doc;
    });

    // refund is created by payments AFTER our transaction committed; a Stripe hiccup must not
    // undo the cancellation (payments records the refund as Failed and can retry).
    let refundId: string | null = null;
    if (refund.refundAmount > 0 && this.payments) {
      try {
        const r = await this.payments.refund(
          'hotel',
          String(booking._id),
          refund.refundAmount,
          'UserCancellation',
        );
        refundId = typeof r === 'string' ? r : r.id;
        booking.refundId = refundId;
        await booking.save();
      } catch (e) {
        this.logger.error(`refund failed for ${String(booking._id)}`, e);
      }
    }
    const label = `Your reservation${booking.reference ? ` ${booking.reference}` : ''} at ${booking.hotelName}`;
    await this.notifications.send(
      booking.userId,
      NotificationType.BOOKING_CANCELLED,
      refund.refundAmount > 0
        ? `${label} was cancelled. A refund of ${formatMoney(refund.refundAmount)} is being processed.`
        : `${label} was cancelled. No refund applies under the hotel's policy.`,
      {
        bookingType: 'hotel',
        bookingId: String(booking._id),
        refundAmount: refund.refundAmount,
        refundPercent: refund.refundPercent,
      },
    );
    return { booking: this.toView(booking), refund: { ...refund, refundId } };
  }

  // ---- HTL-22: moderator view (the own-hotel check is in the controller) ----
  async listForHotel(hotelId: string, query: ListReservationsQueryDto) {
    const page = query.page ?? 1;
    const today = todayString();
    const filter: Record<string, unknown> = { hotelId: oid(hotelId) };
    if (query.status === 'Completed') {
      filter.status = BookingStatus.Confirmed;
      filter.checkOut = { $lt: today };
    } else if (query.status === BookingStatus.Confirmed) {
      // "Confirmed" in the UI means an upcoming stay; past stays show as Completed.
      filter.status = BookingStatus.Confirmed;
      filter.checkOut = { $gte: today };
    } else if (query.status) {
      filter.status = query.status;
    }

    const [rows, total] = await Promise.all([
      this.bookingModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .select('userId hotelName checkIn checkOut status reference totalPrice rooms')
        .lean(),
      this.bookingModel.countDocuments(filter),
    ]);

    // the guest's name and email; a deactivated user is shown as "Deleted user" (ACC-12)
    const userIds = [...new Set(rows.map((r) => String(r.userId)))];
    const users = userIds.length
      ? await this.userModel
          .find({ _id: { $in: userIds } })
          .select('name email status')
          .lean()
          .exec()
      : [];
    const guestById = new Map(users.map((u) => [String(u._id), u]));

    const data = rows.map((r) => {
      const g = guestById.get(String(r.userId));
      return {
        ...r,
        status: r.status === BookingStatus.Confirmed && r.checkOut < today ? 'Completed' : r.status,
        guest: {
          _id: r.userId,
          name: g && g.status !== AccountStatus.Deactivated ? g.name : 'Deleted user',
          email: g && g.status !== AccountStatus.Deactivated ? g.email : null,
        },
      };
    });
    return { data, total, page, limit: PAGE_SIZE };
  }

  // ---- helpers other modules call ----
  // Conventions: roomId/hotelId = 24-hex strings; start/end = "YYYY-MM-DD" NIGHTS, both inclusive
  // (last night of a stay = checkOut - 1 day). Every helper accepts an optional Mongo session.
  // "Taken" = Confirmed, or Pending Payment with an unexpired hold.

  private takenFilter() {
    return {
      $or: [
        { status: RoomNightStatus.Confirmed },
        { status: RoomNightStatus.Held, holdExpiresAt: { $gt: new Date() } },
      ],
    };
  }

  /** ACC-12 (Mariam): block account deactivation with upcoming Confirmed bookings. */
  async hasUpcomingConfirmedBookings(userId: string, session?: ClientSession): Promise<boolean> {
    return !!(await this.bookingModel
      .exists({
        userId: oid(userId),
        status: BookingStatus.Confirmed,
        checkOut: { $gte: todayString() },
      })
      .session(session ?? null));
  }

  /** HTL-06: Confirmed or unexpired Pending Payment overlaps the nights. */
  async hasOverlappingReservation(
    roomId: string,
    start: string,
    end: string,
    session?: ClientSession,
  ): Promise<boolean> {
    return !!(await this.roomNightModel
      .exists({ roomId: oid(roomId), date: { $gte: start, $lte: end }, ...this.takenFilter() })
      .session(session ?? null));
  }

  /** HTL-05: availability can't be removed on dates with Confirmed reservations. */
  async hasConfirmedReservations(
    roomId: string,
    start: string,
    end: string,
    session?: ClientSession,
  ): Promise<boolean> {
    return !!(await this.roomNightModel
      .exists({
        roomId: oid(roomId),
        date: { $gte: start, $lte: end },
        status: RoomNightStatus.Confirmed,
      })
      .session(session ?? null));
  }

  /**
   * HTL-06: deletion allowed only for rooms never reserved.
   * Counts Confirmed and Cancelled reservations and unexpired Pending Payment holds;
   * Expired holds (and Pending ones past their hold time) do NOT count.
   */
  async wasEverReserved(roomId: string, session?: ClientSession): Promise<boolean> {
    return !!(await this.bookingModel
      .exists({
        'rooms.roomId': oid(roomId),
        $or: [
          { status: { $in: [BookingStatus.Confirmed, BookingStatus.Cancelled] } },
          { status: BookingStatus.PendingPayment, holdExpiresAt: { $gt: new Date() } },
        ],
      })
      .session(session ?? null));
  }

  /** HTL-11/15 bulk: which of these rooms have ANY taken night in [start,end]. */
  async getTakenRoomIds(
    roomIds: string[],
    start: string,
    end: string,
    session?: ClientSession,
  ): Promise<string[]> {
    if (!roomIds.length) return [];
    // aggregate + $group instead of distinct(): distinct is not allowed inside transactions,
    // and HotelsService.checkRoomAvailability calls this with our transaction session.
    const rows = await this.roomNightModel
      .aggregate<{ _id: Types.ObjectId }>([
        {
          $match: {
            roomId: { $in: roomIds.map(oid) },
            date: { $gte: start, $lte: end },
            ...this.takenFilter(),
          },
        },
        { $group: { _id: '$roomId' } },
      ])
      .session(session ?? null);
    return rows.map((r) => String(r._id));
  }

  /** HTL-08: taken nights of ONE room + reservation reference. */
  async getBookedNights(roomId: string, start: string, end: string, session?: ClientSession) {
    return this.bookedNights({ roomId: oid(roomId) }, start, end, session);
  }

  /** Same shape for every room of a hotel in one query. */
  async getHotelBookedNights(hotelId: string, start: string, end: string, session?: ClientSession) {
    return this.bookedNights({ hotelId: oid(hotelId) }, start, end, session);
  }

  private async bookedNights(
    scope: Record<string, unknown>,
    start: string,
    end: string,
    session?: ClientSession,
  ) {
    const nights = await this.roomNightModel
      .find({ ...scope, date: { $gte: start, $lte: end }, ...this.takenFilter() })
      .sort({ date: 1 })
      .session(session ?? null)
      .lean();
    const bookings = await this.bookingModel
      .find({ _id: { $in: [...new Set(nights.map((n) => String(n.bookingId)))].map(oid) } })
      .select('reference')
      .session(session ?? null)
      .lean();
    const refs = new Map(bookings.map((b) => [String(b._id), b.reference ?? null]));
    return nights.map((n) => ({
      roomId: String(n.roomId),
      date: n.date,
      status: n.status === RoomNightStatus.Confirmed ? 'Confirmed' : 'PendingPayment',
      bookingId: String(n.bookingId),
      reference: refs.get(String(n.bookingId)) ?? null, // null while PendingPayment
    }));
  }

  // ---- for admin (Mariam): ACC-17 list, ACC-15 notification recipients ----

  /** ACC-17: all hotel reservations, newest first, filter by status and createdAt range, 10 per page. */
  async listAllForAdmin(filter: AdminHotelBookingFilter = {}): Promise<AdminHotelBookingPage> {
    const page = filter.page && filter.page >= 1 ? Math.floor(filter.page) : 1;
    const limit = Math.max(
      1,
      Math.floor(filter.limit ?? PAGE_SIZE),
    );
    const today = todayString();
    const query: Record<string, unknown> = {};

    if (filter.status !== undefined) {
      const allowed: string[] = [...Object.values(BookingStatus), 'Completed'];
      if (!allowed.includes(filter.status)) {
        throw new BadRequestException(`status must be one of: ${allowed.join(', ')}`);
      }
      if (filter.status === 'Completed') {
        query.status = BookingStatus.Confirmed;
        query.checkOut = { $lt: today };
      } else if (filter.status === BookingStatus.Confirmed) {
        query.status = BookingStatus.Confirmed;
        query.checkOut = { $gte: today }; // past stays are listed as Completed
      } else {
        query.status = filter.status;
      }
    }

    const createdAt: Record<string, Date> = {};
    if (filter.from) createdAt.$gte = this.parseBoundary(filter.from, 'from', false);
    if (filter.to) createdAt.$lte = this.parseBoundary(filter.to, 'to', true);
    if (createdAt.$gte && createdAt.$lte && createdAt.$gte > createdAt.$lte) {
      throw new BadRequestException('from must not be after to');
    }
    if (createdAt.$gte || createdAt.$lte) query.createdAt = createdAt;

    // ACC-17: travel-date filter (hotel check-in date).
    if (filter.travelFrom || filter.travelTo) {
      const checkIn: Record<string, string> = {};
      if (filter.travelFrom) checkIn.$gte = filter.travelFrom;
      if (filter.travelTo) checkIn.$lte = filter.travelTo;
      query.checkIn = checkIn;
    }

    const [rows, total] = await Promise.all([
      this.bookingModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('reference userId hotelId hotelName checkIn checkOut totalPrice status createdAt')
        .lean(),
      this.bookingModel.countDocuments(query),
    ]);

    const data: AdminHotelBookingItem[] = (
      rows as unknown as (HotelBooking & { _id: Types.ObjectId; createdAt: Date })[]
    ).map((b) => ({
      type: 'hotel',
      bookingId: String(b._id),
      reference: b.reference ?? null,
      userId: String(b.userId),
      hotelId: String(b.hotelId),
      hotelName: b.hotelName,
      checkIn: b.checkIn,
      checkOut: b.checkOut,
      totalPrice: b.totalPrice,
      status: (b.status === BookingStatus.Confirmed && b.checkOut < today
        ? 'Completed'
        : b.status) as AdminBookingStatus,
      createdAt: b.createdAt,
    }));
    return { data, total, page, limit };
  }

  // ACC-12: a user with an active Pending Payment hold cannot deactivate,
  // otherwise the payment could confirm after the account is deactivated.
  async hasActiveHold(userId: string, session?: ClientSession): Promise<boolean> {
    const found = await this.bookingModel
      .exists({
        userId: oid(userId),
        status: BookingStatus.PendingPayment,
        holdExpiresAt: { $gt: new Date() },
      })
      .session(session ?? null);
    return !!found;
  }

  /**
   * ACC-15: ids of users who hold Confirmed reservations at a hotel (to notify them when the
   * hotel is deactivated). By default only reservations that have not ended yet
   * (check-out today or later); pass onlyUpcoming = false to include finished stays too.
   */
  async getUserIdsWithConfirmedBookings(
    hotelId: string,
    onlyUpcoming = true,
    session?: ClientSession,
  ): Promise<string[]> {
    const match: Record<string, unknown> = {
      hotelId: oid(hotelId),
      status: BookingStatus.Confirmed,
    };
    if (onlyUpcoming) match.checkOut = { $gte: todayString() };
    const rows = await this.bookingModel
      .aggregate<{ _id: Types.ObjectId }>([{ $match: match }, { $group: { _id: '$userId' } }])
      .session(session ?? null);
    return rows.map((r) => String(r._id));
  }

  // ---- private ----
  /** "YYYY-MM-DD" -> start/end of that UTC day; otherwise any valid ISO date-time. */
  private parseBoundary(value: string, field: string, endOfDay: boolean): Date {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      if (!isValidDateString(value)) throw new BadRequestException(`${field} is not a valid date`);
      return new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
    }
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) throw new BadRequestException(`${field} is not a valid date`);
    return d;
  }

  private assertStayDates(checkIn: string, checkOut: string) {
    if (!isValidDateString(checkIn) || !isValidDateString(checkOut)) {
      throw new BadRequestException('Dates must be valid YYYY-MM-DD values');
    }
    if (checkOut <= checkIn) throw new BadRequestException('Check-out must be after check-in');
    if (checkIn < todayString()) throw new BadRequestException('Check-in cannot be in the past');
  }

  private assertCancellable(b: HotelBookingDocument) {
    if (b.status !== BookingStatus.Confirmed) {
      throw new ConflictException('Only Confirmed reservations can be cancelled');
    }
    if (b.checkIn <= todayString()) {
      throw new ConflictException('Reservations can only be cancelled before the check-in date');
    }
  }

  /** Same selection rule as FLT-09: tier with the highest threshold <= days remaining, else 0%. */
  private computeRefund(b: HotelBookingDocument) {
    const daysRemaining = diffDays(todayString(), b.checkIn);
    const tier = [...b.cancellationTiers]
      .filter((t) => t.daysBefore <= daysRemaining)
      .sort((a, c) => c.daysBefore - a.daysBefore)[0];
    const refundPercent = tier?.refundPercent ?? 0;
    return {
      daysRemaining,
      refundPercent,
      refundAmount: round2((b.totalPrice * refundPercent) / 100),
      totalPrice: b.totalPrice,
    };
  }

  private async findOwned(userId: string, id: string) {
    const booking = await this.bookingModel.findOne({ _id: oid(id), userId: oid(userId) });
    if (!booking) throw new NotFoundException('Reservation not found'); // 404 hides other users' bookings
    return booking;
  }

  private async paginate(filter: Record<string, unknown>, page: number, select?: string) {
    const q = this.bookingModel.find(filter).sort({ createdAt: -1 });
    if (select) q.select(select);
    const [docs, total] = await Promise.all([
      q.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE),
      this.bookingModel.countDocuments(filter),
    ]);
    return { data: docs.map((d) => this.toView(d)), total, page, limit: PAGE_SIZE };
  }

  /** "Completed" is derived: Confirmed and check-out date has passed (HTL-23). */
  private toView(b: HotelBookingDocument) {
    const o = b.toObject();
    const completed = o.status === BookingStatus.Confirmed && o.checkOut < todayString();
    return { ...o, status: completed ? 'Completed' : o.status };
  }
}