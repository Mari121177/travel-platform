import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Response } from 'express';
import { Model, Types } from 'mongoose';
import PDFDocument from 'pdfkit';
import { create as createQr } from 'qrcode';
import { utcToLocal } from '../flights/utils/time.util';
import { Flight, FlightDocument } from '../flights/flight.schema';
import { currencyDecimals, platformCurrency } from '../payments/payments.constants';
import {
  Airport,
  AirportDocument,
} from '../reference-data/schemas/airport.schema';
import { FlightBookingStatus } from './enums/flight-booking-status.enum';
import {
  FlightBooking,
  FlightBookingDocument,
} from './schemas/flight-booking.schema';

// Tripelle brand colours (same as the frontend palette)
const COLORS = {
  ink: '#371f76', // Meteorite: headings and main text
  brand: '#643b9f', // Royal Purple: accents
  muted: '#795695', // Butterfly Bush: labels
  light: '#c8a4d4', // Light Wisteria: labels on dark
  line: '#e6def5', // borders
  tint: '#f5f2fc', // soft backgrounds
};

const PAGE_W = 595.28; // A4 width in points
const MARGIN = 50;
const CONTENT_W = PAGE_W - MARGIN * 2;

// Small airliner seen from above, pointing right (same shape as the website)
const PLANE_PATH =
  'M32 0 C32 -3 28 -4 24 -4 L-26 -3.5 C-31 -3 -34 -1.2 -35 0 C-34 1.2 -31 3 -26 3.5 L24 4 C28 4 32 3 32 0 Z ' +
  'M6 -3 L-8 -30 L-14 -30 L-6 -3 Z M6 3 L-8 30 L-14 30 L-6 3 Z ' +
  'M-22 -2 L-29 -12 L-33 -12 L-29 -2 Z M-22 2 L-29 12 L-33 12 L-29 2 Z';

interface LocalTime {
  date: string; // 2026-12-20
  time: string; // 08:00
  zone: string; // Africa/Cairo, or UTC when the zone is unknown
}

interface Leg {
  title: string; // "OUTBOUND" or "RETURN"
  flightNumber: string;
  from: string;
  to: string;
  departure: Date | null;
  arrival: Date | null;
}

@Injectable()
export class ETicketService {
  constructor(
    @InjectModel(FlightBooking.name)
    private readonly bookingModel: Model<FlightBookingDocument>,
    @InjectModel(Airport.name)
    private readonly airportModel: Model<AirportDocument>,
    @InjectModel(Flight.name)
    private readonly flightModel: Model<FlightDocument>,
  ) {}

  /** GEN-06: airport local date and time. Falls back to UTC if the zone is unknown. */
  private localParts(date: Date, zone?: string): LocalTime {
    if (zone) {
      try {
        const local = utcToLocal(date, zone); // "2026-12-20T08:00"
        return { date: local.slice(0, 10), time: local.slice(11, 16), zone };
      } catch {
        // falls through to UTC
      }
    }
    const iso = date.toISOString();
    return { date: iso.slice(0, 10), time: iso.slice(11, 16), zone: 'UTC' };
  }

  /** PAY-04: "EGP 250.00" in the platform currency */
  private money(amount: number | null | undefined): string {
    const currency = platformCurrency();
    return `${currency} ${(amount ?? 0).toFixed(currencyDecimals(currency))}`;
  }

  private duration(dep: Date | null, arr: Date | null): string {
    if (!dep || !arr) return '';
    const minutes = Math.round((arr.getTime() - dep.getTime()) / 60000);
    if (minutes <= 0) return '';
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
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

    const [outbound, inbound] = await Promise.all([
      this.flightModel.findById(b.flightId).lean().exec(),
      b.returnFlightId
        ? this.flightModel.findById(b.returnFlightId).lean().exec()
        : Promise.resolve(null),
    ]);

    const codes = new Set<string>();
    for (const f of [outbound, inbound]) {
      if (f) {
        codes.add(f.departureAirport);
        codes.add(f.arrivalAirport);
      }
    }
    if (b.origin) codes.add(b.origin);
    if (b.destination) codes.add(b.destination);
    const airports = codes.size
      ? await this.airportModel
          .find({ iataCode: { $in: [...codes] } })
          .lean()
      : [];
    const zones = new Map<string, string>(
      airports.map((a) => [a.iataCode, a.timeZone] as [string, string]),
    );

    // Outbound leg (and the return leg for round trips, FLT-12/FLT-23)
    const legs: Leg[] = [
      {
        title: 'OUTBOUND',
        flightNumber: outbound?.flightNumber ?? b.flightNumber ?? '-',
        from: outbound?.departureAirport ?? b.origin ?? '-',
        to: outbound?.arrivalAirport ?? b.destination ?? '-',
        departure: outbound?.departureTime ?? b.departureTime ?? null,
        arrival: outbound?.arrivalTime ?? (inbound ? null : b.arrivalTime) ?? null,
      },
    ];
    if (inbound) {
      legs.push({
        title: 'RETURN',
        flightNumber: inbound.flightNumber,
        from: inbound.departureAirport,
        to: inbound.arrivalAirport,
        departure: inbound.departureTime,
        arrival: inbound.arrivalTime,
      });
    }

    const doc = new PDFDocument({ size: 'A4', margin: MARGIN });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="e-ticket-${b.reference}.pdf"`,
    );
    doc.pipe(res);

    // ---------- Header band ----------
    doc.rect(0, 0, PAGE_W, 118).fill(COLORS.ink);
    doc.fillColor('#ffffff').font('Times-Bold').fontSize(28).text('Tripelle', MARGIN, 36);
    doc
      .fillColor(COLORS.light)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('E-TICKET  ·  BOARDING PASS', MARGIN, 74, { characterSpacing: 1.5 });

    doc
      .fillColor(COLORS.light)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('BOOKING REFERENCE', MARGIN, 42, { width: CONTENT_W, align: 'right', characterSpacing: 1.2 });
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(b.reference ?? '-', MARGIN, 56, { width: CONTENT_W, align: 'right' });

    // ---------- Flight legs ----------
    let y = 146;
    const airline = b.airlineName ?? '-';
    for (const leg of legs) {
      const qrText = [
        'TRIPELLE E-TICKET',
        `Ref: ${b.reference}`,
        `${leg.title === 'RETURN' ? 'Return' : 'Outbound'}: ${leg.flightNumber} ${leg.from}-${leg.to}`,
        leg.departure ? `Date: ${leg.departure.toISOString().slice(0, 10)}` : '',
        `Cabin: ${b.cabinClass}`,
        `Passengers: ${b.passengers.length}`,
      ]
        .filter(Boolean)
        .join('\n');
      y = this.drawLeg(doc, leg, airline, String(b.cabinClass), zones, y, qrText) + 16;
    }

    // ---------- Passengers ----------
    y += 6;
    this.sectionTitle(doc, 'Passengers', y);
    y += 24;
    const cols = [
      { label: '#', x: MARGIN + 12, w: 20 },
      { label: 'NAME', x: MARGIN + 36, w: 200 },
      { label: 'TYPE', x: MARGIN + 240, w: 80 },
      { label: 'ID', x: MARGIN + 325, w: 80 },
      { label: 'EXTRA BAGS', x: MARGIN + 405, w: 80 },
    ];
    doc.roundedRect(MARGIN, y, CONTENT_W, 22, 6).fill(COLORS.tint);
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8);
    for (const c of cols) doc.text(c.label, c.x, y + 7.5, { width: c.w, characterSpacing: 1 });
    y += 26;

    b.passengers.forEach((p, i) => {
      if (y > 740) {
        doc.addPage();
        y = MARGIN;
      }
      const type = p.type ? p.type.charAt(0).toUpperCase() + p.type.slice(1) : '-';
      const masked = `***${p.passportNumber.slice(-3)}`;
      const values = [String(i + 1), p.fullName, type, masked, String(p.extraBags.length)];
      doc.fillColor(COLORS.ink).font('Helvetica').fontSize(10);
      values.forEach((v, k) => doc.text(v, cols[k].x, y + 4, { width: cols[k].w, lineBreak: false, ellipsis: true }));
      y += 20;
      doc.moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_W, y).lineWidth(0.5).strokeColor(COLORS.line).stroke();
      y += 2;
    });

    // ---------- Payment ----------
    y += 18;
    if (y > 680) {
      doc.addPage();
      y = MARGIN;
    }
    this.sectionTitle(doc, 'Payment', y);
    y += 24;
    const boxH = 86;
    doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 10).lineWidth(1).fillAndStroke('#ffffff', COLORS.line);
    const fare = (b.totalPrice ?? 0) - (b.baggageFee ?? 0);
    const row = (label: string, value: string, ry: number) => {
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(10).text(label, MARGIN + 18, ry);
      doc.fillColor(COLORS.ink).text(value, MARGIN + 18, ry, { width: CONTENT_W - 36, align: 'right' });
    };
    row('Fare', this.money(fare), y + 14);
    row('Baggage fee', this.money(b.baggageFee), y + 32);
    doc
      .moveTo(MARGIN + 18, y + 52)
      .lineTo(MARGIN + CONTENT_W - 18, y + 52)
      .lineWidth(0.5)
      .strokeColor(COLORS.line)
      .stroke();
    doc.fillColor(COLORS.ink).font('Helvetica-Bold').fontSize(12).text('Total paid', MARGIN + 18, y + 61);
    doc
      .fillColor(COLORS.brand)
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(this.money(b.totalPrice), MARGIN + 18, y + 59, { width: CONTENT_W - 36, align: 'right' });
    y += boxH + 26;

    // ---------- Footer note ----------
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        'All times are local airport times. Please have a valid passport or ID matching the passenger name, ' +
          'and arrive at the airport in good time before departure.',
        MARGIN,
        y,
        { width: CONTENT_W, align: 'center' },
      );
    doc
      .fillColor(COLORS.light)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('Tripelle  ·  Every trip, beautifully planned', MARGIN, y + 26, {
        width: CONTENT_W,
        align: 'center',
        characterSpacing: 0.8,
      });

    doc.end();
  }

  /** Draws a QR code as vector squares, so it stays sharp when printed. */
  private drawQr(doc: PDFKit.PDFDocument, text: string, x: number, y: number, size: number) {
    const qr = createQr(text, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    const cell = size / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.modules.get(r, c)) {
          doc.rect(x + c * cell, y + r * cell, cell + 0.15, cell + 0.15);
        }
      }
    }
    doc.fill(COLORS.ink);
  }

  private sectionTitle(doc: PDFKit.PDFDocument, title: string, y: number) {
    doc.fillColor(COLORS.ink).font('Times-Bold').fontSize(15).text(title, MARGIN, y);
  }

  /** One flight leg as a boarding-pass style card. Returns the y position below it. */
  private drawLeg(
    doc: PDFKit.PDFDocument,
    leg: Leg,
    airline: string,
    cabin: string,
    zones: Map<string, string>,
    top: number,
    qrText: string,
  ): number {
    const h = 150;
    const stubW = 136;
    const mainW = CONTENT_W - stubW;

    doc.roundedRect(MARGIN, top, CONTENT_W, h, 12).lineWidth(1).fillAndStroke('#ffffff', COLORS.line);
    // Tear-off stub with a dashed line
    doc.save();
    doc.roundedRect(MARGIN, top, CONTENT_W, h, 12).clip();
    doc.rect(MARGIN + mainW, top, stubW, h).fill(COLORS.tint);
    doc.restore();
    doc
      .moveTo(MARGIN + mainW, top + 8)
      .lineTo(MARGIN + mainW, top + h - 8)
      .lineWidth(1)
      .dash(4, { space: 4 })
      .strokeColor(COLORS.light)
      .stroke()
      .undash();

    // Top line: OUTBOUND · EgyptAir MS777
    doc
      .fillColor(COLORS.brand)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(leg.title, MARGIN + 20, top + 16, { characterSpacing: 1.5 });
    doc
      .fillColor(COLORS.ink)
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(`${airline}  ·  ${leg.flightNumber}  ·  ${cabin}`, MARGIN + 20, top + 28);

    const dep = leg.departure ? this.localParts(leg.departure, zones.get(leg.from)) : null;
    const arr = leg.arrival ? this.localParts(leg.arrival, zones.get(leg.to)) : null;

    const leftX = MARGIN + 20;
    const rightX = MARGIN + mainW - 20 - 130;
    const rowY = top + 60;

    const place = (x: number, code: string, t: LocalTime | null, align: 'left' | 'right') => {
      doc.fillColor(COLORS.ink).font('Helvetica-Bold').fontSize(26).text(t?.time ?? '--:--', x, rowY, { width: 130, align });
      doc.fillColor(COLORS.brand).font('Helvetica-Bold').fontSize(12).text(code, x, rowY + 32, { width: 130, align, characterSpacing: 1 });
      doc
        .fillColor(COLORS.muted)
        .font('Helvetica')
        .fontSize(8)
        .text(t ? `${t.date} · ${t.zone}` : '-', x, rowY + 48, { width: 130, align });
    };
    place(leftX, leg.from, dep, 'left');
    place(rightX, leg.to, arr, 'right');

    // Dashed flight line with a plane in the middle
    const lineStart = leftX + 100;
    const lineEnd = rightX + 30;
    const lineY = rowY + 16;
    doc.moveTo(lineStart, lineY).lineTo(lineEnd, lineY).lineWidth(1).dash(3, { space: 3 }).strokeColor(COLORS.light).stroke().undash();
    const mid = (lineStart + lineEnd) / 2;
    doc.circle(mid, lineY, 11).fill('#ffffff');
    doc.save();
    doc.translate(mid, lineY).scale(0.28);
    doc.path(PLANE_PATH).fill(COLORS.brand);
    doc.restore();
    const dur = this.duration(leg.departure, leg.arrival);
    if (dur) {
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(8).text(dur, lineStart, lineY + 10, { width: lineEnd - lineStart, align: 'center' });
    }

    // Stub: scannable QR code for this flight (FLT-23)
    const tile = 108;
    const tx = MARGIN + mainW + (stubW - tile) / 2;
    const ty = top + 14;
    doc.roundedRect(tx, ty, tile, tile, 6).lineWidth(0.5).fillAndStroke('#ffffff', COLORS.line);
    this.drawQr(doc, qrText, tx + 8, ty + 8, tile - 16);
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica-Bold')
      .fontSize(7)
      .text('SCAN AT CHECK-IN', MARGIN + mainW, ty + tile + 7, { width: stubW, align: 'center', characterSpacing: 1.2 });

    return top + h;
  }
}
