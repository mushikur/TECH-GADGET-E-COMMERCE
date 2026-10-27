export function formatMoney(minorUnits: number, locale = "en-BD") {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(minorUnits / 100);
}
