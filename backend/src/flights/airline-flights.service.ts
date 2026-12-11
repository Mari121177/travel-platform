import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { AirlinesService } from '../airlines/airlines.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { Airport, AirportDocument } from '../reference-data/schemas/airport.schema';
import { Cabin, CabinDocument } from './cabin.schema';
import { ListAirlineFlightsQueryDto } from './dto/list-airline-flights-query.dto';
import { CabinClass, FlightStatus } from './enums/flight.enums';
import { Flight, FlightDocument } from './flight.schema';
import { utcToLocal } from './utils/time.util';

/** GEN-05: every list is paginated with page size 10. */
const PAGE_SIZE = 10;
const CABIN_ORDER = Object.values(CabinClass);

interface LeanFlight {
  _id: Types.ObjectId;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: Date;
  arrivalTime: Date;
  status: FlightStatus;
  cancelReason?: string;
  cancelledAt?: Date;
}

interface LeanCabin {
  _id: Types.ObjectId;
  flight: Types.ObjectId;
  cabinClass: CabinClass;
  totalSeats: number;
  bookedSeats: number;
  heldSeats: number;
  price: number;
  freeBags: number;
  maxBagWeightKg: number;
}

/**
 * Read-only views for the airline moderator's own flights (FLT-30 and the
 * flight management pages). The public flight details do not include the
 * cabin ids or the booked/held seat counts that editing needs.
 */
@Injectable()
export class AirlineFlightsService {
  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<FlightDocument>,
    @InjectModel(Cabin.name) private readonly cabins: Model<CabinDocument>,
    @InjectModel(Airport.name) private readonly airports: Model<AirportDocument>,
    private readonly airlines: AirlinesService,
  ) {}

  async list(airlineId: string, query: ListAirlineFlightsQueryDto, user: AuthUser) {
    await this.assertOwnAirline(airlineId, user);
    const page = query.page ?? 1;
    const now = new Date();
    const filter: Record<string, any> = {
      airline: new Types.ObjectId(airlineId),
      ...this.statusFilter(query.status, now),
    };

    const [items, total, scheduled, departed, cancelled] = await Promise.all([
      this.flights
        .find(filter)
        .sort({ departureTime: query.order === 'asc' ? 1 : -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean<LeanFlight[]>(),
      this.flights.countDocuments(filter),
      this.countStatus(airlineId, FlightStatus.SCHEDULED, now),
      this.countStatus(airlineId, FlightStatus.DEPARTED, now),
      this.countStatus(airlineId, FlightStatus.CANCELLED, now),
    ]);

    return {
      items: await this.toViews(items, now),
      page,
      limit: PAGE_SIZE,
      total,
      totalPages: Math.ceil(total / PAGE_SIZE),
      counts: { Scheduled: scheduled, Departed: departed, Cancelled: cancelled },
    };
  }

  async get(airlineId: string, flightId: string, user: AuthUser) {
    await this.assertOwnAirline(airlineId, user);
    if (!isValidObjectId(flightId)) throw new BadRequestException('Invalid flight id');
    const flight = await this.flights
      .findOne({ _id: flightId, airline: new Types.ObjectId(airlineId) })
      .lean<LeanFlight>();
    if (!flight) throw new NotFoundException('Flight not found');
    const [view] = await this.toViews([flight], new Date());
    return view;
  }

  // ---------------- helpers ----------------
  private async assertOwnAirline(airlineId: string, user: AuthUser) {
    const airline = await this.airlines.findOne(airlineId); // 400 / 404 when invalid
    this.airlines.assertManages(airline, user); // 403 for another airline
  }

  /**
   * A Scheduled flight whose departure has passed counts as Departed even if the
   * background job has not updated it yet (FLT-30).
   */
  private statusFilter(status: FlightStatus | undefined, now: Date): Record<string, any> {
    switch (status) {
      case FlightStatus.SCHEDULED:
        return { status: FlightStatus.SCHEDULED, departureTime: { $gt: now } };
      case FlightStatus.DEPARTED:
        return {
          $or: [
            { status: FlightStatus.DEPARTED },
            { status: FlightStatus.SCHEDULED, departureTime: { $lte: now } },
          ],
        };
      case FlightStatus.CANCELLED:
        return { status: FlightStatus.CANCELLED };
      default:
        return {};
    }
  }

  private countStatus(airlineId: string, status: FlightStatus, now: Date) {
    return this.flights.countDocuments({
      airline: new Types.ObjectId(airlineId),
      ...this.statusFilter(status, now),
    });
  }

  private async toViews(flights: LeanFlight[], now: Date) {
    if (flights.length === 0) return [];
    const codes = [...new Set(flights.flatMap((f) => [f.departureAirport, f.arrivalAirport]))];
    const [airportList, cabinList] = await Promise.all([
      this.airports.find({ iataCode: { $in: codes } }).lean(),
      this.cabins.find({ flight: { $in: flights.map((f) => f._id) } }).lean<LeanCabin[]>(),
    ]);
    const zones = new Map(airportList.map((a) => [a.iataCode, a.timeZone] as const));

    const cabinsByFlight = new Map<string, LeanCabin[]>();
    for (const cabin of cabinList) {
      const key = cabin.flight.toString();
      cabinsByFlight.set(key, [...(cabinsByFlight.get(key) ?? []), cabin]);
    }

    const local = (date: Date, code: string) => {
      const zone = zones.get(code);
      return zone ? utcToLocal(date, zone) : date.toISOString().slice(0, 16);
    };

    return flights.map((f) => {
      const cabins = (cabinsByFlight.get(f._id.toString()) ?? []).sort(
        (a, b) => CABIN_ORDER.indexOf(a.cabinClass) - CABIN_ORDER.indexOf(b.cabinClass),
      );
      const status =
        f.status === FlightStatus.SCHEDULED && f.departureTime <= now
          ? FlightStatus.DEPARTED
          : f.status;
      return {
        _id: f._id.toString(),
        flightNumber: f.flightNumber,
        departureAirport: f.departureAirport,
        arrivalAirport: f.arrivalAirport,
        departureTime: f.departureTime,
        arrivalTime: f.arrivalTime,
        departureLocal: local(f.departureTime, f.departureAirport),
        arrivalLocal: local(f.arrivalTime, f.arrivalAirport),
        departureTimeZone: zones.get(f.departureAirport),
        arrivalTimeZone: zones.get(f.arrivalAirport),
        status,
        cancelReason: f.cancelReason,
        cancelledAt: f.cancelledAt,
        seatsTaken: cabins.reduce((sum, c) => sum + c.bookedSeats + c.heldSeats, 0),
        cabins: cabins.map((c) => ({
          _id: c._id.toString(),
          cabinClass: c.cabinClass,
          totalSeats: c.totalSeats,
          bookedSeats: c.bookedSeats,
          heldSeats: c.heldSeats,
          availableSeats: c.totalSeats - c.bookedSeats - c.heldSeats,
          price: c.price,
          freeBags: c.freeBags,
          maxBagWeightKg: c.maxBagWeightKg,
        })),
      };
    });
  }
}
