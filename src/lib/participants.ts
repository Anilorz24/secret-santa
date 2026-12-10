export type Participant = {
  id: string;
  name: string;
};

/**
 * Everyone taking part in Cell Family Gifting.
 * The id doubles as the login "username" and must stay stable once people register.
 */
export const PARTICIPANTS: readonly Participant[] = [
  { id: "agatha", name: "Agatha" },
  { id: "ajambo", name: "Ajambo" },
  { id: "amasse", name: "Amasse" },
  { id: "anita", name: "Anita" },
  { id: "carol", name: "Carol" },
  { id: "pearl", name: "Pearl" },
  { id: "denise", name: "Denise" },
  { id: "joan", name: "Joan" },
  { id: "irene", name: "Irene" },
  { id: "lauryn", name: "Lauryn" },
  { id: "ken", name: "Ken" },
  { id: "manzi", name: "Manzi" },
  { id: "maria", name: "Maria" },
  { id: "nduru", name: "Nduru" },
  { id: "gloria", name: "Gloria" },
  { id: "keson", name: "Keson" },
];

export const PARTICIPANT_IDS: readonly string[] = PARTICIPANTS.map((p) => p.id);

/**
 * Couples gift each other instead of drawing at random. List each couple once.
 * Nobody else can draw them, and they never draw anyone else.
 */
export const COUPLES: readonly (readonly [string, string])[] = [["agatha", "manzi"]];

/** giverId -> receiverId for every couple member, in both directions. */
export const FIXED_RECEIVERS: Readonly<Record<string, string>> = Object.fromEntries(
  COUPLES.flatMap(([a, b]) => [
    [a, b],
    [b, a],
  ]),
);

/**
 * Organizers. Only these people can open /admin, using their normal gifting login.
 * They can reveal who drew whom on /admin (hidden until they choose to show it).
 */
export const ADMIN_IDS: readonly string[] = ["anita"];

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
export const AUTH_EMAIL_DOMAIN = "cell.ikondesoft.com";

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
