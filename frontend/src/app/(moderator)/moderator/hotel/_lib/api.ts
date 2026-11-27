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