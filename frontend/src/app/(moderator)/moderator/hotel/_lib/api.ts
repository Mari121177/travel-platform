// Hotel moderator API calls (HTL-01, HTL-09, HTL-10, GEN-08)
import { api } from "@/lib/api/client";
import type { ListResponse, ReferenceCity, ReferenceCountry } from "@/lib/types";

// The hotel as the backend returns it (GET /api/hotels/:id)
export interface CancellationTier {
  daysBefore: number;
  refundPercent: number;
}

export interface Hotel {
  _id: string;
  name: string;
  address: string;
  cityId: string;
  countryCode: string;
  description: string;
  photos: string[];
  starClass?: number;
  amenities: string[];
  checkInTime?: string;
  checkOutTime?: string;
  cancellationTiers: CancellationTier[];
  ratingAvg: number;
  ratingCount: number;
}

// The profile fields a moderator may change (same as the backend's UpdateHotelDto)
export interface HotelProfileInput {
  name: string;
  address: string;
  cityId: string;
  description: string;
  starClass?: number;
  amenities: string[];
  photos: string[];
}

export interface HotelPoliciesInput {
  checkInTime?: string;
  checkOutTime?: string;
  cancellationTiers: CancellationTier[];
}

export interface UploadedImage {
  url: string; // "/uploads/<uuid>.jpg"
  size: number;
  mimeType: string;
}

export function getMyHotel(hotelId: string) {
  return api.get<Hotel>(`/hotels/${hotelId}`);
}

export function updateHotelProfile(hotelId: string, input: HotelProfileInput) {
  return api.patch<Hotel>(`/hotels/${hotelId}`, input);
}

export function updateHotelPolicies(hotelId: string, input: HotelPoliciesInput) {
  return api.put<Hotel>(`/hotels/${hotelId}/policies`, input);
}

export function uploadImage(file: File) {
  const form = new FormData();
  form.append("file", file);
  return api.upload<UploadedImage>("/uploads/images", form);
}

// Reference data for the city dropdown
export function getCountries() {
  return api.get<ListResponse<ReferenceCountry>>("/reference/countries");
}

export function getCities() {
  return api.get<ListResponse<ReferenceCity>>("/reference/cities");
}

// ---------- HTL-08: status of every room per night ----------

export type NightStatus = "Available" | "Booked" | "Blocked";

export interface RoomNight {
  date: string; // YYYY-MM-DD
  status: NightStatus;
  reference?: string; // booking reference when Booked
  bookingStatus?: string; // e.g. "Confirmed" or "Pending Payment"
}

export interface RoomAvailability {
  roomId: string;
  roomNumber: string;
  type: string;
  isActive: boolean;
  nights: RoomNight[];
}

export interface AvailabilityView {
  hotelId: string;
  from: string;
  to: string;
  rooms: RoomAvailability[];
}

// from/to are both nights to show (inclusive), at most 31 nights
export function getAvailabilityView(hotelId: string, from: string, to: string) {
  return api.get<AvailabilityView>(`/hotels/${hotelId}/availability`, { query: { from, to } });
}

// ---------- Date helpers (YYYY-MM-DD, no time zones) ----------

export function todayIso(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function addDaysIso(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---------- HTL-04, HTL-06: add an open (available) or blocked date range to a room ----------

export type RangeKind = "available" | "blocked";

export interface NewRangeInput {
  kind: RangeKind;
  start: string; // first night, YYYY-MM-DD
  end: string; // last night (inclusive), YYYY-MM-DD
}

export function addRoomRange(hotelId: string, roomId: string, input: NewRangeInput) {
  return api.post<unknown>(`/hotels/${hotelId}/rooms/${roomId}/availability`, input);
}

// ---------- HTL-03: add a room ----------

export interface RoomInput {
  roomNumber: string; // unique in the hotel, max 20 characters
  type: string; // e.g. "Single", "Double", "Suite"
  beds: number; // whole number, at least 1
  maxOccupancy: number; // whole number, at least 1
  pricePerNight: number; // more than 0
}

export interface CreatedRoom extends RoomInput {
  _id: string;
  hotelId: string;
  isActive: boolean;
}

export function createRoom(hotelId: string, input: RoomInput) {
  return api.post<CreatedRoom>(`/hotels/${hotelId}/rooms`, input);
}