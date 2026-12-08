export const APPLE_EMAIL_DOMAINS = [
  'icloud.com',
  'me.com',
  'mac.com',
  'privaterelay.appleid.com',
] as const;

export function isAppleEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf('@');
  if (atIndex < 1) return false;
  const domain = normalized.slice(atIndex + 1);
  return (APPLE_EMAIL_DOMAINS as readonly string[]).includes(domain);
}
