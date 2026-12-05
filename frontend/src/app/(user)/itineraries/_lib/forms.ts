export const MAX_AMOUNT = 1_000_000_000;

export function validateAmount(raw: string, required: boolean): string | null {
  const value = raw.trim();
  if (!value) return required ? "Amount is required." : null;
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    return "Enter a non-negative amount with at most 2 decimals.";
  }
  if (Number(value) > MAX_AMOUNT) return "Amount is too large.";
  return null;
}