import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Response } from 'express';
import { Model, Types } from 'mongoose';
import PDFDocument from 'pdfkit';
import { utcToLocal } from '../flights/utils/time.util';
import {
  Airport,
  AirportDocument,
} from '../reference-data/schemas/airport.schema';
import { FlightBookingStatus } from './enums/flight-booking-status.enum';
import {
  FlightBooking,
  FlightBookingDocument,
} from './schemas/flight-booking.schema';

@Injectable()
export class ETicketService {
  constructor(
    @InjectModel(FlightBooking.name)
    private readonly bookingModel: Model<FlightBookingDocument>,
    @InjectModel(Airport.name)
    private readonly airportModel: Model<AirportDocument>,
  ) {}

  /** GEN-06: "2026-12-20 12:30 (local time, Asia/Dubai)". Falls back to UTC if the zone is unknown. */
  private formatTime(date: Date | null | undefined, zone?: string): string {
    if (!date) return '-';
    if (!zone) return `${date.toISOString()} (UTC)`;
    try {
      return `${utcToLocal(date, zone).replace('T', ' ')} (local time, ${zone})`;
    } catch {
      return `${date.toISOString()} (UTC)`;
    }
  }

  /** FLT-23: streams the e-ticket PDF. Owner only, Confirmed bookings only. Nothing is saved on disk. */
  async stream(userId: string, bookingId: string, res: Response) {
    if (!Types.ObjectId.isValid(bookingId)) {
      throw new NotFoundException('Booking not found');
    }
    const b = await this.bookingModel.findOne({
      _id: new Types.ObjectId(bookingId),
      userId: new Types.ObjectId(userId),
    });
    if (!b) throw new NotFoundException('Booking not found');
    if (b.status !== FlightBookingStatus.Confirmed) {
      throw new ConflictException(
        'The e-ticket is available only for Confirmed bookings',
      );
    }

    const codes = [b.origin, b.destination].filter((c): c is string => !!c);
    const airports = codes.length
      ? await this.airportModel.find({ iataCode: { $in: codes } }).lean()
      : [];
    const zones = new Map<string, string>(
      airports.map((a) => [a.iataCode, a.timeZone] as [string, string]),
    );

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="e-ticket-${b.reference}.pdf"`,
    );
    doc.pipe(res);

    doc.fontSize(22).text('E-Ticket', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(`Booking reference: ${b.reference}`);
    doc.text(`Status: ${b.status}`);
    doc.moveDown();

    doc.fontSize(12);
    doc.text(`Airline: ${b.airlineName ?? '-'}`);
    doc.text(`Flight: ${b.flightNumber ?? '-'}`);
    doc.text(`From: ${b.origin ?? '-'}   To: ${b.destination ?? '-'}`);
    doc.text(
      `Departure: ${this.formatTime(b.departureTime, b.origin ? zones.get(b.origin) : undefined)}`,
    );
    doc.text(
      `Arrival: ${this.formatTime(b.arrivalTime, b.destination ? zones.get(b.destination) : undefined)}`,
    );
    doc.text(`Cabin: ${b.cabinClass}`);
    doc.moveDown();

    doc.fontSize(14).text('Passengers');
    doc.fontSize(12);
    b.passengers.forEach((p, i) => {
      const masked = `***${p.passportNumber.slice(-3)}`;
      doc.text(
        `${i + 1}. ${p.fullName} | ID ${masked} | extra bags: ${p.extraBags.length}`,
      );
    });
    doc.moveDown();

    doc.text(`Baggage fee: ${b.baggageFee}`);
    doc.fontSize(14).text(`Total paid: ${b.totalPrice}`);

    doc.end();
  }
}