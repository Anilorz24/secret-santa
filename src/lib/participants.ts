export type Participant = {
  id: string;
  name: string;
};

/**
 * Everyone taking part in the EzyAgric Secret Santa.
 * The id doubles as the login "username" and must stay stable once people register.
 */
export const PARTICIPANTS: readonly Participant[] = [
  { id: "patrick", name: "Patrick" },
  { id: "okot", name: "Okot" },
  { id: "baker", name: "Baker" },
  { id: "farazandeh", name: "Farazandeh" },
  { id: "billy", name: "Billy" },
  { id: "hokumu", name: "Hokumu" },
  { id: "sabiiti", name: "Sabiiti" },
  { id: "florence", name: "Florence" },
  { id: "melisa", name: "Melisa" },
  { id: "simon", name: "Simon" },
  { id: "arnold", name: "Arnold" },
  { id: "marvin", name: "Marvin" },
  { id: "jacob", name: "Jacob" },
  { id: "zilla", name: "Zilla" },
  { id: "william", name: "William" },
  { id: "kiplimo", name: "Kiplimo" },
  { id: "juliet", name: "Juliet" },
  { id: "anita", name: "Anita" },
  { id: "ali", name: "Ali" },
  { id: "lawrence", name: "Lawrence" },
];

export const PARTICIPANT_IDS: readonly string[] = PARTICIPANTS.map((p) => p.id);

/**
 * Organizers. Only these people can open /admin, using their normal Secret Santa login.
 * They can reveal who drew whom on /admin (hidden until they choose to show it).
 */
export const ADMIN_IDS: readonly string[] = ["arnold", "juliet"];

export function isAdminId(id: string | null | undefined): boolean {
  return !!id && ADMIN_IDS.includes(id);
}

export const ADMIN_NAMES = ADMIN_IDS.map((id) => PARTICIPANTS.find((p) => p.id === id)?.name ?? id).join(
  " and ",
);

/**
 * People log in by picking their name; Firebase Auth needs an email, so each name
 * maps to a synthetic address on this domain. No email is ever sent to it.
 */
export const AUTH_EMAIL_DOMAIN = "santa.ezyagric.app";

export function emailFor(id: string): string {
  return `${id}@${AUTH_EMAIL_DOMAIN}`;
}

export function idFromEmail(email: string | undefined | null): string | null {
  if (!email) return null;
  const [local, domain] = email.toLowerCase().split("@");
  if (domain !== AUTH_EMAIL_DOMAIN) return null;
  return PARTICIPANT_IDS.includes(local) ? local : null;
}

export function getParticipant(id: string): Participant | undefined {
  return PARTICIPANTS.find((p) => p.id === id);
}
