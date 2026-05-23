export function normalizeSmsPhoneNumber(value: string): string {
  const phoneNumber = value.trim().replaceAll(" ", "").replaceAll("-", "");

  if (/^1[3-9]\d{9}$/.test(phoneNumber)) {
    return `+86${phoneNumber}`;
  }

  if (/^86(1[3-9]\d{9})$/.test(phoneNumber)) {
    return `+${phoneNumber}`;
  }

  if (/^0086(1[3-9]\d{9})$/.test(phoneNumber)) {
    return `+${phoneNumber.slice(2)}`;
  }

  if (/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
    return phoneNumber;
  }

  throw new Error("Phone number must use E.164 format, for example +8613812345678.");
}

export function maskPhoneNumber(phoneNumber: string): string {
  const normalized = phoneNumber.trim();

  if (normalized.length <= 7) {
    return "***";
  }

  return `${normalized.slice(0, 4)}****${normalized.slice(-3)}`;
}
