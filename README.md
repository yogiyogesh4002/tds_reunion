# Our Get-Together Memories

A photo collection site built for guests aged 60–70+ who are not comfortable with
technology. A guest opens one link, taps one big button, picks photos, taps **Send
Photos**, and gets a thank-you. No account, no password, no app to install.

**Every photo lands directly in your Google Drive folder.** There is no other
database and no other storage — your Drive is the system of record.

---

## 1. How it fits together

```
Guest's phone                Vercel                        Your Google Drive
─────────────                ──────                        ─────────────────
picks photos
compresses them  ──POST──▶   /api/upload
                             • checks the deadline
                             • sniffs the real file type
                             • rate-limits the sender
                                          ──Drive API──▶   photo saved in
                                                           your folder
sees "Thank you!"  ◀────────

Organiser          ──────▶   /api/session   (signed cookie)
                             /api/admin/photos  ──────▶    lists the folder
                             /api/media         ──────▶    streams one photo
```

| Area | Technology |
| --- | --- |
| Frontend | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS (custom TDS Global theme) |
| Backend | Vercel serverless functions (Node) |
| Storage | Google Drive, via the Drive REST API |
| Settings | A `_event-settings.json` file inside the same Drive folder |
| Sign-in | Signed, HTTP-only session cookie |

There is no database to run, pay for, or back up. Deleting the Drive folder
deletes the event.

### Pages

| Route | Who | Purpose |
| --- | --- | --- |
| `/` | Guests | The upload page |
| `/admin` | Organiser | Sign in |
| `/admin/photos` | Organiser | Gallery, search, filter, select, download, delete |
| `/admin/settings` | Organiser | Title, description, cover photo, deadline, limits |
| `/admin/qr` | Organiser | QR code — download, print, share on WhatsApp |

---

## 2. Design decisions

**Colour.** The palette is your TDS Global navy (`#0E2A5C`) and gold (`#FFC20E`),
warmed with an 80s-retro treatment: a sunset cream background, a four-colour stripe
(coral / gold / teal / navy) across the top of every card, and chunky "lifted"
buttons with a hard shadow. Gold on navy text is both the most attractive and the
highest-contrast pair in the brand set, so it is reserved for the single action we
want tapped. Coral and teal appear only as signals — coral for remove and errors,
teal for success.

**Accessibility.** Body text starts at 20px, headings at 40px. Every tappable thing
is at least 48px, most are 60–76px. Focus rings are 4px and always visible. The
photo count, removals and the upload result are announced to screen readers through
a live region. No modal dialog blocks the upload flow. Animations respect
`prefers-reduced-motion`.

**Reliability.** Photos are compressed in the browser, uploaded two at a time, and
retried up to three times with backoff. A failure never removes a photo from the
selection — the failed ones turn red and the button becomes **Try Again**, which
resends only those.

---

## 3. Installation

Requires Node.js 18 or newer.

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
```

Then fill in `.env`. Section 4 explains where the Google values come from.

---

## 4. Connecting your Google Drive

This is the one part you have to do by hand. It takes about ten minutes and you
only ever do it once.

> **Why not a service account?** A file uploaded by a service account is *owned*
> by that account, and a service account has no storage quota of its own. Google
> rejects the upload into a personal `@gmail.com` Drive with a quota error. So the
> app acts as **you**, using a refresh token from your own Google account.

### 4.1 Create a Google Cloud project

1. Go to <https://console.cloud.google.com/> and sign in as the Google account
   that **owns the Drive folder**.
2. Top bar → project dropdown → **New Project**. Name it `Get-Together Photos`.
   Create it, then make sure it is the selected project.

### 4.2 Turn on the Drive API

**APIs & Services → Library** → search *Google Drive API* → **Enable**.

### 4.3 Set up the consent screen

Google renamed this area to **Google Auth Platform**. In the left-hand menu it is
the group containing *Overview, Branding, Audience, Clients, Data access*.

If you land on **Create branding → Project configuration**, work through its four
numbered steps:

| Step | What to enter |
| --- | --- |
| 1. App Information | App name: `Get-Together Photos`. User support email: your own Gmail. → **Next** |
| 2. Audience | Choose **External**. → **Next** |
| 3. Contact Information | Your own email address. → **Next** |
| 4. Finish | Tick the Google API Services User Data Policy box. → **Create** |

Then open **Audience** in the left menu, scroll to **Test users**, click
**Add users**, add your own Gmail address and save.

Leave the publishing status as *Testing*. You are the only user, and a
testing-mode refresh token for your own account keeps working.

### 4.4 Create the OAuth client

Left menu → **Clients** → **Create client**

- Application type: **Desktop app**
- Name: `Get-Together Photos local`
- **Create**

There is no redirect URI field for a Desktop app — localhost is allowed
automatically, which is why this type is the right one here.

Copy the **Client ID** and **Client secret** into `.env`:

```
GOOGLE_CLIENT_ID=1234...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
```

You do **not** need to add scopes under *Data access*. The app asks for the scope
it needs at sign-in time.

### 4.5 Get the refresh token

```bash
npm run google-token
```

Your browser opens, you approve access, and the terminal prints:

```
GOOGLE_REFRESH_TOKEN=1//0g...
```

Paste that line into `.env` too. The token stays on your machine.

> The app asks only for the `drive.file` scope: it may touch files **it created**
> and nothing else in your Drive. It cannot read your other documents.

### 4.6 Point it at the folder

`DRIVE_FOLDER_ID` is the part of your folder URL after `/folders/`:

```
https://drive.google.com/drive/folders/1PXk6rnwUTqv-c4tLJScRDDMLrclolLJ0
                                       └──────── this ────────┘
```

It is already filled in for your folder.

### 4.7 Check it worked

Start the app, sign in at `/admin`, and open **Photos**. A green line naming your
Drive folder means the connection is live. A red line tells you exactly what is
missing.

---

## 5. Organiser sign-in

There is no user database. One account is configured in environment variables:

```
ADMIN_EMAIL=admin@gmail.com
ADMIN_PASSWORD=Admin@123
SESSION_SECRET=<long random string>
```

Signing in sets a signed, HTTP-only cookie that lasts 12 hours. The password is
compared in constant time, and repeated attempts from one address are rate-limited.

> **Worth knowing:** `Admin@123` is a weak password, and anyone who guesses it can
> see and delete every guest's photos. It is fine while you are testing. Before you
> send the QR code to real guests, change `ADMIN_PASSWORD` to something long —
> changing it needs no code change, just the environment variable and a redeploy.

To sign everyone out immediately, change `SESSION_SECRET`.

---

## 6. Running it locally

```bash
npm run dev      # http://localhost:5173
npm run lint     # typechecks the site and the API
npm run build    # production build into dist/
```

`npm run dev` runs the serverless functions too, through a small Vite plugin in
[dev/vercel-api-plugin.ts](dev/vercel-api-plugin.ts), so uploads work locally
exactly as they will in production.

- Guest page: <http://localhost:5173/>
- Organiser: <http://localhost:5173/admin>

To try it on your phone, use the **Network** address Vite prints, with the phone
on the same Wi-Fi.

---

## 7. Deploying to Vercel

1. Push this repository to GitHub.
2. **Vercel → Add New → Project →** import it. Vercel detects Vite and picks up
   `vercel.json`, which sets the build, the `api/` functions and the SPA rewrite.
3. **Settings → Environment Variables** — add all seven, for Production, Preview
   and Development:

   | Name | Value |
   | --- | --- |
   | `DRIVE_FOLDER_ID` | your folder id |
   | `GOOGLE_CLIENT_ID` | from 4.4 |
   | `GOOGLE_CLIENT_SECRET` | from 4.4 |
   | `GOOGLE_REFRESH_TOKEN` | from 4.5 |
   | `ADMIN_EMAIL` | your organiser email |
   | `ADMIN_PASSWORD` | a long password |
   | `SESSION_SECRET` | a long random string |

4. Deploy, then sign in at `https://your-site.vercel.app/admin` and check the
   Drive connection line on the Photos page.

---

## 8. The QR code

1. Sign in on the **deployed** site and open **QR code**.
2. The page shows a print-ready card: event title, the code, the link in plain
   text, and a Tamil line of instruction.
3. **Download QR code** (1200px PNG), **Print**, **Share on WhatsApp**, or
   **Copy link**.

The code is generated at the highest error-correction level, so it still scans
after printing, photocopying or a crease. Any phone camera opens it.

If you open that page on `localhost` it warns you, because a localhost code only
works on this computer.

**Printing tip:** A5 or larger on the dining table and the notice board, with one
line above it in big type: *"Point your phone camera here to send your photos."*

---

## 9. Security

| Risk | What stops it |
| --- | --- |
| Someone reads other people's photos | The Drive folder is never made public. Every image goes through `/api/media`, which requires the organiser's session cookie. The only exception is the event cover photo. |
| Non-image or malicious upload | The server reads the file's magic bytes. A PHP or HTML file renamed `photo.jpg` is rejected — this is tested. |
| Forged admin session | The cookie is HMAC-signed with `SESSION_SECRET` and compared in constant time. A tampered cookie gives 401. |
| Password guessing | Constant-time comparison plus per-address rate limiting on the login route. |
| Flooding your Drive | 300 photos per address per hour. Best-effort — see the note below. |
| Uploads after the event | The deadline and the active flag are checked on the server for every photo, not just hidden in the UI. |
| Injected contributor names | Control characters, angle brackets, slashes and quotes are stripped; names are capped at 60 characters. |
| Google credentials leaking | They exist only as Vercel environment variables, read server-side. Nothing Google-related is ever sent to the browser. |

**One honest limitation.** Rate limiting is held in the memory of each serverless
instance. Vercel may run several at once, so a determined attacker could get more
through than the stated limit. It will stop casual abuse, not a motivated one. If
the link ever becomes genuinely public, move that counter into Vercel KV — it is
about fifteen lines in [api/_lib/validate.ts](api/_lib/validate.ts).

**A second limitation.** A Vercel serverless request body caps out around 4.5 MB,
so the browser compresses every photo below 3.8 MB before sending. Photos are
resized to at most 2400px on the long edge. For a family get-together that is
plenty; it is not an archival-original pipeline.

---

## 10. Running the event

Before the day:

1. `/admin/settings` — title and description in English and Tamil, a cover photo,
   a deadline if you want one.
2. `/admin/qr` — print the code and send the link on the family WhatsApp group.

During and after:

3. `/admin/photos` — watch the count climb. Search by contributor, filter by date,
   select, then **Download all as ZIP** (one folder per contributor). Everything is
   already in your Drive folder as well.
4. When you are done, untick **Accepting photos right now**. Guests then see a
   thank-you instead of the upload button.

Deleting from the gallery moves files to the **Drive bin**, so a mistake is
recoverable for 30 days.

---

## 11. Project structure

```
api/                       Vercel serverless functions
  _lib/
    google.ts              Drive REST client and token refresh
    auth.ts                Signed session cookie, credential check
    settings.ts            Event settings, stored as JSON in the Drive folder
    validate.ts            Multipart parsing, magic-byte sniffing, rate limit
  upload.ts                Guest photo upload  (public)
  event.ts                 GET settings (public) / PUT settings (organiser)
  session.ts               Sign in, sign out, who am I
  media.ts                 Streams photo bytes from Drive
  admin/
    photos.ts              List and delete
    cover.ts               Cover photo upload
    check.ts               "Is Google connected?" health check
dev/
  vercel-api-plugin.ts     Runs api/ inside the Vite dev server
scripts/
  get-google-token.mjs     One-time OAuth helper
src/
  components/              Button, Card, Input, grid, icons, layouts
  hooks/                   useAuth, useEvent
  lib/                     api client, compression, i18n, upload queue, utils
  pages/                   UploadPage, AdminLogin, AdminGallery,
                           AdminSettings, AdminQrCode
```
