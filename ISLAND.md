# Island Dreams

Our family journal from camp. It replaces the paper journal we started in
July 2023.

**Open it:** `https://lemassif.github.io/bug-free-octo-succotash/island/`
(or tap **Island Dreams** on the arcade menu). It works in any phone, tablet
or computer browser, and nobody needs Claude or an app store. On an iPhone or
iPad, open it in Safari, tap Share, then **Add to Home Screen**.

## What each entry holds

- **Arrive date and time, depart date and time.** Arrive starts as right
  now; fill in depart when you leave. A stay can run several days (arrive
  Friday, depart Monday). Entering only a depart time assumes the same day,
  and the app won't save a departure that comes before the arrival. Change
  the arrive date to copy in older pages from the paper journal.
- **Who was there?** A drop-down where you can tick more than one of the
  family. The last line of the list adds someone new. No names are written into
  the app's code; they live only in the journal itself.
- **What did we do?** Also a multi-select drop-down: Fish caught, Campfires,
  Ship sightings, Tubing, Swimming, Cooking on the boat, Geocaching,
  Sightseeing, Fireworks, Work on the house, Open camp, Close camp, Get boat
  out of water. You can add new activities here too.
- **Fish.** Tap **＋ Add a fish** once for each fish. Each one gets its own
  photo (camera or library), who caught it, and the kind of fish. The
  kind-of-fish box suggests the river's usual catches. Nothing gets measured.
  Adding a fish ticks "Fish caught" for you.
- **Headline** (optional) and the **journal entry** itself.
  Copying a page from the paper journal? On an iPhone or iPad, tap in the
  journal entry box, tap again, choose **Scan Text**, point the camera at the
  page and tap **Insert** (the form has this tip too). Check the result:
  handwriting can come out with a few mistakes.
- **Photos.** **Take a photo** opens the camera. **Choose photos** opens the
  photo library and lets you pick several at once.

Anything added to either list is saved for the whole family. You can take a
choice off a list in Settings (⚙︎); older entries that use it keep it.

## Fish Board

The **🐟 Fish Board** tab runs on the family rule. The family's record fish is
**🏆 The Big One**, and next to it every other fish is a little fish. So
whoever catches any other fish is **👑 King of the Little Fish**.

- **The Big One** sits at the top with its photo. To put it there, write an
  entry for the day it was caught, add the fish, and tick
  **🏆 This is The Big One**.
- **Kings of the Little Fish** come next, one card per summer. The crown
  goes on the **person**, not the fish. Each catcher gets a 👑 heading with
  their name, and their little fish are listed under it with photos. In an
  entry, a little fish shows "👑 <name>, King of the Little Fish".

## Reading and sharing

The journal lists entries newest first, grouped by year. You can search it
and filter it by year. Tap a photo to view it full screen and swipe between
photos. **Share** emails an entry. On a phone, **Share with photos** sends the
pictures as well.

Photos are shrunk before upload, to about 300 KB each with a small thumbnail
for the list. That keeps uploads quick on the river's slow signal. Location
data is removed from photos, so no GPS position is uploaded.

## How the family shares one journal

Until it is set up, the app keeps entries **only in the browser that wrote
them**. A banner at the top says so. Sharing needs a free online database.
The app uses [Supabase](https://supabase.com) for this:

- **Sign-in.** Each person types their email address and gets a 6-digit code.
  There are no passwords to remember. A device stays signed in afterwards.
- **The family list.** Only email addresses on this list can see or add
  anything. Anyone on the list can add another family member under
  ⚙︎ → Family. Once someone is added, the app offers to email them an
  invitation.
- **Privacy.** Entries and photos are private. The database rules
  (`island/setup.sql`) refuse every request from an address that is not on
  the list, and photos are only served through links that expire.

```mermaid
flowchart LR
  P[Phone / tablet / computer] -- "email + 6-digit code" --> A[Supabase sign-in]
  P -- "entries, lists" --> D[(Database)]
  P -- "photos" --> S[(Private photo storage)]
  D -. "only if your email is on the family list" .- R{{Rules in setup.sql}}
  S -. same rule .- R
```

### What is and isn't public

This repository holds only the app's code, and the site at the address above
shows only a sign-in screen to anyone not on the family list. The journal
itself (entries, photos, fish, names and email addresses) lives in Supabase,
behind the rules in `setup.sql`. Keep personal details out of the code:
`setup.sql` uses `you@example.com` as a placeholder, so type your own address
only into the copy you paste into Supabase, never into the file on GitHub.
(GitHub Pages on a free account needs the repository to be public.)

### One-time setup

This takes one person about 20 minutes on a computer.

1. **Create the project.** Sign up at supabase.com, choose **New project**,
   and pick the free plan. Any name and region work; *US East* is closest to
   the river.
2. **Create the tables.** Open the project's **SQL Editor** and paste in all
   of [`island/setup.sql`](island/setup.sql). On the last lines, change
   `you@example.com` to **your** email address, then press **Run**. The script
   is safe to run again.
3. **Connect the app.** Go to **Project Settings → API**. Copy the
   **Project URL** and the **anon public** key into
   [`island/config.js`](island/config.js), then commit the change. The anon key
   is meant to be public. Never use the `service_role` key here.
4. **Tell Supabase where the app lives.** Under
   **Authentication → URL Configuration**, set **Site URL** to
   `https://lemassif.github.io/bug-free-octo-succotash/island/`.
5. **Put the code in the sign-in email.** Under
   **Authentication → Emails → Templates → Magic Link**, add this line to the
   message:
   `Your Island Dreams code is {{ .Token }}`
   The code matters because a link in an email opens in Safari, not in the
   Home Screen app, so a typed code is the reliable way to sign in.
6. **Set up email sending (required).** Supabase's built-in email only sends
   to members of your Supabase team and only a few messages an hour, so other
   family members would never get their codes. Under
   **Authentication → Emails → SMTP Settings**, turn on custom SMTP. Gmail
   works for a family: host `smtp.gmail.com`, port `465`, username = your
   Gmail address, password = a Gmail
   [app password](https://myaccount.google.com/apppasswords). The free tier of
   a service like Resend works too.
7. Open the app, sign in with your email, and add everyone else under
   ⚙︎ → Family.

### Updating an existing journal

When a new version of the app needs a database change, run the newest
`island/setup.sql` again in the SQL Editor. It keeps every entry and photo.
Version 1.3 uses it to turn the old single time into the arrive time, add the
depart date and time, and add Work on the house, Open camp, Close camp and Get boat out
of water to the activity list (once; anything the family removed stays
removed).

### Looking at the data in Supabase

- **Table Editor → entries** has one row per journal entry; **photos** and
  **fish** link pictures and fish to their entry.
- **Storage → photos** holds the pictures, in one folder per entry. **Every
  photo is two files on purpose:** `name.jpg` is the full-size copy shown when
  you tap a photo, and `name-t.jpg` is the small thumbnail used in the journal.
  They are not duplicates. **Don't delete files here.** To remove a photo, edit
  its entry in the app and tap ✕; that removes both files together.

### Free-plan limits

- **Photo storage: 1 GB.** That is roughly 3,000 photos at the app's size.
- **Pausing.** Supabase pauses a free project after a week with no database
  activity. To prevent that, the GitHub workflow
  `.github/workflows/island-keepalive.yml` calls `keep_awake()` in the database
  once a day; it updates a single "last visited" timestamp and touches no
  journal data. (A plain read was tried first and did not stop the pause.)
  `keep_awake()` is created by `setup.sql`, so run the latest copy once.
  A red run in the repository's **Actions** tab means the project is paused or
  unreachable, or `setup.sql` needs running: restore the project from the
  Supabase dashboard; the data is kept. GitHub stops scheduled workflows in a
  repository with no commits for 60 days; if that happens, re-enable it from
  the Actions tab.

## Files

| File | What it does |
|------|--------------|
| `island/index.html`, `island/app.css` | the page and its look |
| `island/js/app.js` | screens: journal, entry, write/edit, settings, sign-in |
| `island/js/store.js` | saving and loading, online (Supabase) or this-device-only (IndexedDB) |
| `island/js/photos.js` | shrinks photos and strips their location data |
| `island/config.js` | the Supabase address and public key |
| `island/setup.sql` | creates the tables, privacy rules, photo bucket and starting lists |
| `island/sw.js` | saves the app for opening offline |
| `island/vendor/supabase.js` | Supabase's client library, v2.117.3 |
| `island/test/smoke.js` | browser test of the this-device mode |
| `island/test/signin.js` | checks the Home Screen app stays signed in (fake Supabase, about two minutes) |

Run the test from the repo root:

```
npx http-server -p 8099 -s -c-1 .
node island/test/smoke.js
```

## Not built yet

- **Notifications** when someone adds an entry.
