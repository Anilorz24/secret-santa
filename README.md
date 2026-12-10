# Cell Family Gifting

People tap their name, set a password and draw the person they will gift.
Nobody draws themselves, nobody receives two gifts and nobody gives two gifts.
Couples gift each other: **Agatha and Manzi** always draw each other, and nobody else can draw them.
Each person sees only their own match. The organizer page shows progress, and shows who got whom only when the organizer chooses to reveal it.

- **Stack:** Next.js 16 (App Router), Tailwind CSS 4, Firebase Auth, Firestore via `firebase-admin`
- **Firebase project:** `cell-family-gifting` (its own project, separate from any other gifting event)
- **Live site:** https://cell.ikondesoft.com (Vercel; DNS on Cloudflare: CNAME `cell` → Vercel)

## How it works

| Piece | Where |
|---|---|
| Participant list (16 names), couples, organizer | `src/lib/participants.ts` |
| Draw algorithm + deadlock guard + couples | `src/lib/draw.ts` (tests in `draw.test.ts`) |
| Draw API (Firestore transaction) | `src/app/api/draw/route.ts` |
| Public status list | `src/app/api/participants/route.ts` |
| Organizer API | `src/app/api/admin/route.ts` |
| Main UI | `src/components/SecretSantaApp.tsx` |
| Organizer page | `/admin` → `src/components/AdminPanel.tsx` |

- **Login:** each name maps to a hidden Firebase Auth email (`<name>@cell.ikondesoft.com`). People only ever see their name and a password; no emails are sent.
- **Draw:** happens on the server in a Firestore transaction on a single doc (`draw/state`), so two people drawing at once can never get the same person. When two people are left, the guard makes sure the last person is never stuck with themselves.
- **Couples:** listed in `COUPLES` in `src/lib/participants.ts`. A couple member who presses "Draw" always gets their partner. Everyone else draws only from the people who aren't in a couple.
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

The project, its web app and the Firestore rules are already set up. What's left:

1. Firestore: [enable the API](https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=cell-family-gifting), then `firebase firestore:databases:create "(default)" --location=eur3`.
2. Authentication → Get started → Sign-in method → enable **Email/Password**.
3. Authentication → Settings → Authorized domains → add `cell.ikondesoft.com`.
4. Rules (only if `firestore.rules` changes): `firebase deploy --only firestore:rules`.

## Deploy to Vercel

1. Run `npx vercel` in this folder and log in, creating a **new** Vercel project. Alternatively, push the repo to GitHub and click **Add New → Project** in Vercel.
2. In Vercel → Project → Settings → Environment Variables, add every variable from `.env.local`:
   - For `FIREBASE_PRIVATE_KEY`, paste the value **including** the `-----BEGIN…END-----` lines.
   - Either literal `\n` or real newlines work.
3. Vercel → Project → Settings → Domains → add `cell.ikondesoft.com`, then in Cloudflare DNS add the CNAME `cell` → the target Vercel shows.
4. Redeploy: `npx vercel --prod`.
5. Share https://cell.ikondesoft.com with the group.

## Running the event (organizer: Anita)

Only **Anita** can open `/admin`, using the normal gifting name and password; nobody else can, even when logged in. The organizer list is `ADMIN_IDS` in `src/lib/participants.ts`.

- **Before sharing the link,** Anita should register the organizer password, so nobody else can claim the organizer name first.
- **Reset login:** for someone who forgot their password, or whose name someone else claimed. It deletes only their login and logs them out immediately. They register again and see the **same** match.
- **If Anita forgets the organizer password:** it can't be reset from `/admin`. Delete `anita@cell.ikondesoft.com` in Firebase console → Authentication → Users, then Anita registers again.
- **Reset all draws:** clears every match but keeps logins.
- **Reset everything:** clears every match and deletes every login **except the organizer's**. Use this after testing, before sharing the link.
- **Who got whom:** the organizer page can show every match, but keeps it hidden until the organizer taps "Show who got whom". Revealing it also shows the organizer who is gifting them.
- To add or remove a person, edit `PARTICIPANTS` in `src/lib/participants.ts` **before** anyone draws. To add a couple, add it to `COUPLES`. If people have already drawn, use "Reset all draws" after changing either list.
