import { CABIN_CLASSES, type CabinClass, type CabinInput } from "./api";

// A cabin as typed in the form (everything is text until it is validated)
export interface CabinDraft {
  cabinClass: CabinClass;
  totalSeats: string;
  price: string;
  freeBags: string;
  maxBagWeightKg: string;
}

export type CabinErrors = Partial<Record<keyof CabinDraft, string>>;

export function emptyCabin(cabinClass: CabinClass): CabinDraft {
  return { cabinClass, totalSeats: "", price: "", freeBags: "1", maxBagWeightKg: "23" };
}

export function unusedClasses(used: CabinClass[]): CabinClass[] {
  return CABIN_CLASSES.filter((cabinClass) => !used.includes(cabinClass));
}

const isWhole = (value: string) => /^\d+$/.test(value.trim());
const isPositive = (value: string) => {
  const number = Number(value);
  return value.trim() !== "" && Number.isFinite(number) && number > 0;
};

// FLT-04: seats are a whole number above 0, the price is above 0,
// free bags are a whole number (0 or more) and a bag weighs more than 0 kg
export function validateCabin(draft: CabinDraft): CabinErrors {
  const errors: CabinErrors = {};
  if (!isWhole(draft.totalSeats) || Number(draft.totalSeats) < 1) {
    errors.totalSeats = "Enter a whole number of seats, at least 1";
  }
  if (!isPositive(draft.price)) errors.price = "Price must be greater than 0";
  if (!isWhole(draft.freeBags)) errors.freeBags = "Enter a whole number, 0 or more";
  if (!isPositive(draft.maxBagWeightKg)) {
    errors.maxBagWeightKg = "Weight must be greater than 0";
  }
  return errors;
}

export function toCabinInput(draft: CabinDraft): CabinInput {
  return {
    cabinClass: draft.cabinClass,
    totalSeats: Number(draft.totalSeats),
    price: Number(draft.price),
    freeBags: Number(draft.freeBags),
    maxBagWeightKg: Number(draft.maxBagWeightKg),
  };
}
