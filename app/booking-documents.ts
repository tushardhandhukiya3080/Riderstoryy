export const documentFields = ["aadhaar", "drivingLicence", "proof"] as const;
export const documentLabels = ["Masked Aadhaar", "Driving licence", "Proof of occupation"];

// Older revisions were unprefixed hex strings and used PAN in slot two.
export const licenceRevisionPrefix = "dl-";
export function evidenceLabel(revision: string, index: number) {
  return index === 1 && !revision.startsWith(licenceRevisionPrefix)
    ? "PAN card (previous submission)"
    : documentLabels[index];
}
