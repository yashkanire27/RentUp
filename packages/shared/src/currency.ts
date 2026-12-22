const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrFormatterWithPaise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amountInRupees: number): string {
  return inrFormatter.format(amountInRupees);
}

export function formatINRFromPaise(amountInPaise: number, showDecimals = false): string {
  const rupees = amountInPaise / 100;
  return showDecimals ? inrFormatterWithPaise.format(rupees) : inrFormatter.format(rupees);
}

export function inrToPaise(amountInRupees: number): number {
  return Math.round(amountInRupees * 100);
}
