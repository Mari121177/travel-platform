import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { BadRequestException, Injectable } from '@nestjs/common';
import type { AdminFlightBookingFilter } from '../flight-bookings/ports/admin-flight-bookings.types';
import { FlightBookingsService } from '../flight-bookings/flight-bookings.service';
import type { AdminHotelBookingFilter } from '../hotel-bookings/ports/admin-bookings.types';
import { HotelBookingsService } from '../hotel-bookings/hotel-bookings.service';
import {
  AdminBookingType,
  ListAdminBookingsQueryDto,
} from './dto/list-bookings-query.dto';

const PAGE_SIZE = 10; // GEN-05

@Injectable()
export class AdminBookingsService {
  constructor(
    private readonly hotelBookings: HotelBookingsService,
    private readonly flightBookings: FlightBookingsService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  // ACC-17: flight + hotel bookings in one list, filterable by type, status
  // and createdAt range. Each side supplies its newest rows, then we merge and
  // page the combined list.
  async list(query: ListAdminBookingsQueryDto) {
    if (
      query.travelFrom &&
      query.travelTo &&
      query.travelFrom > query.travelTo
    ) {
      throw new BadRequestException('travelFrom must not be after travelTo');
    }
    const page = query.page ?? 1;
    const fetchLimit = page * PAGE_SIZE;

    const hotelWanted =
      query.type === AdminBookingType.All || query.type === AdminBookingType.Hotel;
    const flightWanted =
      query.type === AdminBookingType.All ||
      query.type === AdminBookingType.Flight;

    const [hotelPage, flightPage] = await Promise.all([
      hotelWanted
        ? this.hotelBookings.listAllForAdmin({
            status: query.status as AdminHotelBookingFilter['status'],
            from: query.from,
            to: query.to,
            travelFrom: query.travelFrom,
            travelTo: query.travelTo,
            page: 1,
            limit: fetchLimit,
          })
        : Promise.resolve({ data: [], total: 0, page: 1, limit: fetchLimit }),
      flightWanted
        ? this.flightBookings.listAllForAdmin({
            status: query.status as AdminFlightBookingFilter['status'],
            from: query.from,
            to: query.to,
            travelFrom: query.travelFrom,
            travelTo: query.travelTo,
            page: 1,
            limit: fetchLimit,
          })
        : Promise.resolve({ data: [], total: 0, page: 1, limit: fetchLimit }),
    ]);

    const merged = [...hotelPage.data, ...flightPage.data].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const total = hotelPage.total + flightPage.total;
    const start = (page - 1) * PAGE_SIZE;

    // show the user's name and email instead of a bare id
    const pageRows = merged.slice(start, start + PAGE_SIZE);
    const userIds = [...new Set(pageRows.map((r) => r.userId))].filter((id) =>
      Types.ObjectId.isValid(id),
    );
    const users = userIds.length
      ? await this.userModel
          .find({ _id: { $in: userIds } })
          .select('name email')
          .lean()
          .exec()
      : [];
    const byId = new Map(users.map((u) => [String(u._id), u]));
    const data = pageRows.map((row) => {
      const user = byId.get(row.userId);
      return {
        ...row,
        userName: user?.name ?? null,
        userEmail: user?.email ?? null,
      };
    });

    return {
      data,
      total,
      page,
      limit: PAGE_SIZE,
      totalPages: Math.ceil(total / PAGE_SIZE),
    };
  }
}
