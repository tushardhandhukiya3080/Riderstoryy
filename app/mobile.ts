export const indianMobile = /^\+91[6-9]\d{9}$/;
export const mobileHint =
  "Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.";

export function normalizeMobile(input: string) {
  const digits = input.replace(/[\s()-]/g, "");
  if (digits.startsWith("+")) return digits;
  if (/^91\d{10}$/.test(digits)) return "+" + digits;
  return "+91" + digits.replace(/^0/, "");
}
