export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number): string {
  const rounded = roundMoney(value);
  const whole = Math.abs(rounded - Math.round(rounded)) < 0.001;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

export function moneyNumber(value: number): string {
  return roundMoney(value).toFixed(2);
}

export function parsePrice(raw: string): number {
  const cleaned = raw.trim();
  if (!cleaned || cleaned === ".") return 0;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(100000, roundMoney(value));
}
