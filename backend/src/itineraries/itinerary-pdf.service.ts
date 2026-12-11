import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import PDFDocument from 'pdfkit';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { ItinerariesService } from './itineraries.service';

// Tripelle brand colours (same as the website and the flight e-ticket)
const COLORS = {
  ink: '#371f76',
  brand: '#643b9f',
  muted: '#795695',
  light: '#c8a4d4',
  line: '#e6def5',
  tint: '#f5f2fc',
  text: '#3b3355',
};

const PAGE_W = 595.28; // A4 in points
const PAGE_H = 841.89;
const MARGIN = 50;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM = PAGE_H - 75; // keep clear of the footer

// ITN-14 / ITN-16: readable names instead of stored values like "local_transport"
const CATEGORY_LABELS: Record<string, string> = {
  activities: 'Activities',
  food: 'Food',
  accommodation: 'Accommodation',
  local_transport: 'Local transport',
  intercity: 'Intercity transport',
};
const CATEGORY_ORDER = ['activities', 'food', 'accommodation', 'local_transport', 'intercity'];
const MODE_LABELS: Record<string, string> = {
  flight: 'Flight',
  train: 'Train',
  bus: 'Bus',
  car: 'Car',
  ferry: 'Ferry',
  other: 'Transport',
};

/** Decimal places used by a currency (JPY 0, most others 2). */
function decimals(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/** "USD 1,250.00" */
function money(amount: number, currency: string): string {
  const d = decimals(currency);
  return `${currency} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })}`;
}

/** "2027-05-05" -> "Wed 5 May 2027" (dates are calendar days, so UTC) */
function longDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

@Injectable()
export class ItineraryPdfService {
  constructor(private readonly itineraries: ItinerariesService) {}

  // ITN-28: owner-only PDF export. Nothing is stored on disk.
  async stream(user: AuthUser, itineraryId: string, res: Response) {
    const itinerary = await this.itineraries.getOwnedOrFail(itineraryId, user);
    const view = await this.itineraries.buildView(itinerary);
    const countryNames = await this.itineraries.countryNameMap(view.countries ?? []);
    const transportCityIds = new Set<string>();
    for (const day of view.days) {
      for (const transport of day.transportCosts) {
        transportCityIds.add(transport.fromCityId);
        transportCityIds.add(transport.toCityId);
      }
    }
    const cityNames = await this.itineraries.cityNameMap([...transportCityIds]);

    // bufferPages: the footer with "Page x of y" is added once all pages exist
    const doc = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: true });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="itinerary-${itineraryId}.pdf"`,
    );
    doc.pipe(res);

    const startDate = new Date(view.startDate).toISOString().slice(0, 10);
    const dayCount = view.days.length;
    const endDate = dayCount ? view.days[dayCount - 1].date : startDate;
    const countries = (view.countries ?? [])
      .map((code) => countryNames.get(code) ?? code)
      .join(', ');

    // Budget totals per currency and category: { USD: { food: 175, ... } }
    const totals: Record<string, Record<string, number>> = {};
    const add = (
      amount: number | null | undefined,
      currency: string | null | undefined,
      category: string,
    ) => {
      if (amount == null || !currency) return;
      totals[currency] ??= {};
      totals[currency][category] = (totals[currency][category] ?? 0) + amount;
    };

    let y = MARGIN;
    const ensure = (height: number) => {
      if (y + height > BOTTOM) {
        doc.addPage();
        y = MARGIN;
      }
    };
    const label = (text: string) => {
      doc
        .fillColor(COLORS.brand)
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text(text, MARGIN + 12, y, { characterSpacing: 1.3 });
      y += 14;
    };

    // ---------- Header band ----------
    doc.rect(0, 0, PAGE_W, 112).fill(COLORS.ink);
    doc.fillColor('#ffffff').font('Times-Bold').fontSize(28).text('Tripelle', MARGIN, 34);
    doc
      .fillColor(COLORS.light)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('TRAVEL ITINERARY', MARGIN, 72, { characterSpacing: 1.5 });
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(`${dayCount} ${dayCount === 1 ? 'DAY' : 'DAYS'}`, MARGIN, 36, {
        width: CONTENT_W,
        align: 'right',
      });
    doc
      .fillColor(COLORS.light)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(`${String(view.visibility).toUpperCase()} ITINERARY`, MARGIN, 72, {
        width: CONTENT_W,
        align: 'right',
        characterSpacing: 1.2,
      });

    // ---------- Title and trip facts ----------
    y = 136;
    doc.font('Times-Bold').fontSize(24);
    const titleH = doc.heightOfString(String(view.title), { width: CONTENT_W });
    doc.fillColor(COLORS.ink).text(String(view.title), MARGIN, y, { width: CONTENT_W });
    y += titleH + 6;
    const facts = [
      countries,
      dayCount > 1
        ? `${longDate(startDate)} - ${longDate(endDate)}`
        : longDate(startDate),
    ]
      .filter(Boolean)
      .join('  ·  ');
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(10.5).text(facts, MARGIN, y, {
      width: CONTENT_W,
    });
    y += 30;

    // ---------- Day by day ----------
    if (!dayCount) {
      doc
        .fillColor(COLORS.muted)
        .font('Helvetica')
        .fontSize(10)
        .text('No days planned yet.', MARGIN, y);
      y += 24;
    }

    for (const day of view.days) {
      // Keep the day header, its notes and the first line together on one page
      doc.font('Helvetica-Oblique').fontSize(9.5);
      const notesH = day.notes
        ? doc.heightOfString(day.notes, { width: CONTENT_W - 24 }) + 10
        : 0;
      ensure(44 + notesH + 44);

      // Header row: DAY n pill, city, date
      doc.roundedRect(MARGIN, y, CONTENT_W, 34, 8).fill(COLORS.tint);
      doc.roundedRect(MARGIN + 10, y + 8, 52, 18, 9).fill(COLORS.brand);
      doc
        .fillColor('#ffffff')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(`DAY ${day.dayNumber}`, MARGIN + 10, y + 13, {
          width: 52,
          align: 'center',
          characterSpacing: 0.8,
        });
      doc
        .fillColor(COLORS.ink)
        .font('Times-Bold')
        .fontSize(14)
        .text(day.cityName ?? day.cityId, MARGIN + 74, y + 10, {
          width: CONTENT_W - 200,
          lineBreak: false,
          ellipsis: true,
        });
      doc
        .fillColor(COLORS.muted)
        .font('Helvetica')
        .fontSize(9)
        .text(longDate(day.date), MARGIN, y + 12, { width: CONTENT_W - 12, align: 'right' });
      y += 44;

      if (day.notes) {
        doc.font('Helvetica-Oblique').fontSize(9.5);
        const h = doc.heightOfString(day.notes, { width: CONTENT_W - 24 });
        ensure(h + 8);
        doc.fillColor(COLORS.muted).text(day.notes, MARGIN + 12, y, { width: CONTENT_W - 24 });
        y += h + 10;
      }

      const dayTotals: Record<string, number> = {};
      const addDay = (amount: number | null | undefined, currency: string | null | undefined) => {
        if (amount == null || !currency) return;
        dayTotals[currency] = (dayTotals[currency] ?? 0) + amount;
      };

      // Activities: time, name (+ description), cost
      if (day.activities.length) {
        ensure(30);
        label('ACTIVITIES');
        const timeW = 46;
        const costW = 95;
        const nameX = MARGIN + 12 + timeW;
        const nameW = CONTENT_W - 24 - timeW - costW;
        for (const activity of day.activities) {
          doc.font('Helvetica-Bold').fontSize(10);
          const nameH = doc.heightOfString(activity.name, { width: nameW });
          doc.font('Helvetica').fontSize(9);
          const descH = activity.description
            ? doc.heightOfString(activity.description, { width: nameW }) + 2
            : 0;
          const rowH = nameH + descH + 8;
          ensure(rowH);
          doc
            .fillColor(COLORS.brand)
            .font('Helvetica-Bold')
            .fontSize(10)
            .text(activity.time ?? '--:--', MARGIN + 12, y);
          doc.fillColor(COLORS.text).text(activity.name, nameX, y, { width: nameW });
          if (activity.description) {
            doc
              .fillColor(COLORS.muted)
              .font('Helvetica')
              .fontSize(9)
              .text(activity.description, nameX, y + nameH + 2, { width: nameW });
          }
          if (activity.cost != null && activity.currency) {
            doc
              .fillColor(COLORS.ink)
              .font('Helvetica')
              .fontSize(10)
              .text(
                activity.cost === 0 ? 'Free' : money(activity.cost, activity.currency),
                MARGIN + CONTENT_W - 12 - costW,
                y,
                { width: costW, align: 'right' },
              );
          }
          add(activity.cost, activity.currency, 'activities');
          addDay(activity.cost, activity.currency);
          y += rowH;
        }
        y += 4;
      }

      // Budget entries and intercity transport
      const costLines: { text: string; amount: string }[] = [];
      for (const budget of day.budgetEntries) {
        costLines.push({
          text: CATEGORY_LABELS[budget.category] ?? String(budget.category),
          amount: money(budget.amount, budget.currency),
        });
        add(budget.amount, budget.currency, budget.category);
        addDay(budget.amount, budget.currency);
      }
      for (const transport of day.transportCosts) {
        const from = cityNames.get(transport.fromCityId) ?? transport.fromCityId;
        const to = cityNames.get(transport.toCityId) ?? transport.toCityId;
        costLines.push({
          text: `${MODE_LABELS[transport.mode] ?? transport.mode}: ${from} to ${to}`,
          amount: money(transport.amount, transport.currency),
        });
        add(transport.amount, transport.currency, 'intercity');
        addDay(transport.amount, transport.currency);
      }
      if (costLines.length) {
        ensure(30);
        label('BUDGET');
        for (const line of costLines) {
          ensure(16);
          doc
            .fillColor(COLORS.text)
            .font('Helvetica')
            .fontSize(9.5)
            .text(line.text, MARGIN + 12, y, { width: CONTENT_W - 140 });
          doc
            .fillColor(COLORS.ink)
            .text(line.amount, MARGIN, y, { width: CONTENT_W - 12, align: 'right' });
          y += 16;
        }
      }

      if (!day.notes && !day.activities.length && !costLines.length) {
        doc
          .fillColor(COLORS.muted)
          .font('Helvetica')
          .fontSize(9.5)
          .text('Nothing planned for this day yet.', MARGIN + 12, y);
        y += 16;
      }

      // Day total, then a divider before the next day
      const dayTotalText = Object.entries(dayTotals)
        .map(([currency, amount]) => money(amount, currency))
        .join(' + ');
      if (dayTotalText) {
        ensure(24);
        y += 4;
        doc
          .moveTo(MARGIN + 12, y)
          .lineTo(MARGIN + CONTENT_W - 12, y)
          .lineWidth(0.5)
          .strokeColor(COLORS.line)
          .stroke();
        y += 6;
        doc
          .fillColor(COLORS.muted)
          .font('Helvetica-Bold')
          .fontSize(9)
          .text('Day total', MARGIN + 12, y);
        doc
          .fillColor(COLORS.brand)
          .text(dayTotalText, MARGIN, y, { width: CONTENT_W - 12, align: 'right' });
        y += 14;
      }
      y += 16;
    }

    // ---------- Budget summary ----------
    ensure(60);
    doc.fillColor(COLORS.ink).font('Times-Bold').fontSize(16).text('Budget summary', MARGIN, y);
    y += 26;
    const currencies = Object.keys(totals);
    if (!currencies.length) {
      doc
        .fillColor(COLORS.muted)
        .font('Helvetica')
        .fontSize(10)
        .text('No costs recorded yet.', MARGIN, y);
      y += 20;
    }
    for (const currency of currencies) {
      const byCategory = totals[currency];
      const rows = CATEGORY_ORDER.filter((c) => byCategory[c] != null);
      const boxH = rows.length * 18 + 54;
      ensure(boxH + 10);
      doc
        .roundedRect(MARGIN, y, CONTENT_W, boxH, 10)
        .lineWidth(1)
        .fillAndStroke('#ffffff', COLORS.line);
      let ry = y + 14;
      for (const category of rows) {
        doc
          .fillColor(COLORS.muted)
          .font('Helvetica')
          .fontSize(10)
          .text(CATEGORY_LABELS[category], MARGIN + 18, ry);
        doc
          .fillColor(COLORS.ink)
          .text(money(byCategory[category], currency), MARGIN, ry, {
            width: CONTENT_W - 18,
            align: 'right',
          });
        ry += 18;
      }
      doc
        .moveTo(MARGIN + 18, ry + 2)
        .lineTo(MARGIN + CONTENT_W - 18, ry + 2)
        .lineWidth(0.5)
        .strokeColor(COLORS.line)
        .stroke();
      const total = Object.values(byCategory).reduce((a, b) => a + b, 0);
      doc
        .fillColor(COLORS.ink)
        .font('Helvetica-Bold')
        .fontSize(12)
        .text(`Total (${currency})`, MARGIN + 18, ry + 12);
      doc
        .fillColor(COLORS.brand)
        .fontSize(14)
        .text(money(total, currency), MARGIN, ry + 10, { width: CONTENT_W - 18, align: 'right' });
      y += boxH + 12;
    }

    // ---------- Footer on every page ----------
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const bottomMargin = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // writing in the margin must not add a page
      doc
        .moveTo(MARGIN, PAGE_H - 48)
        .lineTo(PAGE_W - MARGIN, PAGE_H - 48)
        .lineWidth(0.5)
        .strokeColor(COLORS.line)
        .stroke();
      doc
        .fillColor(COLORS.light)
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('Tripelle  ·  Every trip, beautifully planned', MARGIN, PAGE_H - 38, {
          characterSpacing: 0.6,
          lineBreak: false,
        });
      doc
        .fillColor(COLORS.muted)
        .font('Helvetica')
        .fontSize(8)
        .text(`Page ${i - range.start + 1} of ${range.count}`, MARGIN, PAGE_H - 38, {
          width: CONTENT_W,
          align: 'right',
          lineBreak: false,
        });
      doc.page.margins.bottom = bottomMargin;
    }

    doc.end();
  }
}
