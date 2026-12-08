# EzyAgric Secret Santa

People tap their name, set a password and draw the person they will gift.
Nobody draws themselves, nobody receives two gifts and nobody gives two gifts.
Each person sees only their own match; the organizer view shows progress, never pairings.

- **Stack:** Next.js 16 (App Router), Tailwind CSS 4, Firebase Auth, Firestore via `firebase-admin`
- **Firebase project:** `ezyagric-secret-santa`
- **Live site:** https://santa.ikondesoft.com (Vercel project `secret-santa`; DNS on Cloudflare: CNAME `santa` → Vercel). Use this rather than the `*.vercel.app` URL, which the office network's DNS blocks.

## How it works

| Piece | Where |
|---|---|
| Participant list (20 names) | `src/lib/participants.ts` |
| Draw algorithm + deadlock guard | `src/lib/draw.ts` (tests in `draw.test.ts`) |
| Draw API (Firestore transaction) | `src/app/api/draw/route.ts` |
| Public status list | `src/app/api/participants/route.ts` |
| Organizer API | `src/app/api/admin/route.ts` |
| Main UI | `src/components/SecretSantaApp.tsx` |
| Organizer page | `/admin` → `src/components/AdminPanel.tsx` |

- **Login:** each name maps to a hidden Firebase Auth email (`<name>@santa.ezyagric.app`). People only ever see their name and a password; no emails are sent.
- **Draw:** happens on the server in a Firestore transaction on a single doc (`draw/state`), so two people drawing at once can never get the same person. When two people are left, the guard makes sure the last person is never stuck with themselves.
- **Security:** `firestore.rules` denies all browser access. Only the server (Admin SDK) reads or writes pairings.

## Local setup

```bash
npm install
cp .env.local.example .env.local   # then fill it in (see below)
npm run dev                         # http://localhost:3000
npm test                            # draw algorithm tests
```

### Testing without touching real data

Once people are using the live site, test against the Firebase emulators (needs Java) so test logins and draws never reach the real project:

```bash
npm run emulators        # terminal 1: local Auth + Firestore
npm run dev:emulators    # terminal 2: the app wired to the emulators → http://localhost:3000
```

Anything you create there disappears when you stop the emulators.

### Environment variables

| Name | Where to get it |
|---|---|
| `NEXT_PUBLIC_FIREBASE_*` | Firebase console → Project settings → Your apps → Web app config |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Firebase console → Project settings → Service accounts → **Generate new private key**, then run `node scripts/env-from-service-account.mjs <downloaded.json>` |

**Never commit the service-account JSON or `.env.local`** (both are git-ignored).

### One-time Firebase console setup

1. Firestore: [enable the API](https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=ezyagric-secret-santa), then `firebase firestore:databases:create "(default)" --location=nam5`.
2. Authentication → Sign-in method → enable **Email/Password**.
3. Rules: `firebase deploy --only firestore:rules`.

## Deploy to Vercel

1. Run `npx vercel` in this folder and log in. Alternatively, push the repo to GitHub and click **Add New → Project** in Vercel.
2. In Vercel → Project → Settings → Environment Variables, add every variable from `.env.local`:
   - For `FIREBASE_PRIVATE_KEY`, paste the value **including** the `-----BEGIN…END-----` lines.
   - Either literal `\n` or real newlines work.
3. Redeploy: `npx vercel --prod`.
4. Share the URL with the team.

## Running the event (organizers: Arnold and Juliet)

Only **Arnold** and **Juliet** can open `/admin`. They log in with their normal Secret Santa name and password; nobody else can, even when logged in. The organizer list is `ADMIN_IDS` in `src/lib/participants.ts`.

- **Before sharing the link,** Arnold and Juliet should register their own passwords, so nobody else can claim an organizer name first.
- **Reset login:** for someone who forgot their password, or whose name someone else claimed. It deletes only their login and logs them out immediately. They register again and see the **same** match. An organizer can't reset their own login; the other organizer can.
- **Reset all draws:** clears every match but keeps logins.
- **Reset everything:** clears every match and deletes every login **except the organizers'**. Use this after testing, before sharing the link.
- **Who got whom:** the organizer page can show every match, but keeps it hidden until an organizer taps "Show who got whom". Revealing it also shows the organizer who is gifting them.
- **Team building vote:** after logging in, everyone ticks 3 of 5 activities (Quad bikes, Ziplining, Target shooting, Paintball shooting, High rope course) and can change them any time. Organizers see the totals (never who picked what) under **Team building vote** on `/admin`. The activities live in `src/lib/games.ts`.
- To add or remove a person, edit `PARTICIPANTS` in `src/lib/participants.ts` **before** anyone draws. If people have already drawn, use "Reset all draws" after changing the list.
