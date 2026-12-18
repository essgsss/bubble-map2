# Interactive Bubble Map

A visual concept-mapping tool. You build maps from circles and connections in **Edit** mode, with descriptions, photos and hierarchy-level colours. You present them in **Explore** mode, which shows one concept at a time with its direct subtopics and a details panel. Maps are saved to your account, and each map can be shared as a **read-only link** that anyone can open without signing in.

React + Vite + TypeScript, with **Supabase** for sign-in (email magic link), the database, photo storage and share links.

---

## Contents
1. [Set it up, step by step](#set-it-up-step-by-step)
2. [Using the app](#using-the-app)
3. [Share links (read-only)](#share-links-read-only)
4. [Export and import a project](#export-and-import-a-project)
5. [How access is enforced](#how-access-is-enforced)
6. [Troubleshooting](#troubleshooting)
7. [Project structure](#project-structure)

---

## Set it up, step by step

You need Node.js 18 or newer, a GitHub account, a Supabase account and a Vercel account.
This project is separate from the earlier "interactive-bubble-map" app. Don't connect it to that app's repository, Supabase project or Vercel project.

### 1. Create the GitHub repository
1. On GitHub, click **New repository**. Name it `bubble-map`. Leave **Add a README**, **.gitignore** and **license** unticked, so the repository is empty.
2. Unzip this project into a new folder (not inside the old project), then run:
   ```bash
   cd bubble-map
   git init -b main
   git add .
   git commit -m "Bubble Map: initial version with Supabase sign-in and sharing"
   git remote add origin https://github.com/<your-user>/bubble-map.git
   git remote -v        # must show only …/bubble-map.git
   git push -u origin main
   ```
   `.env.local` (your keys) is never committed: `.gitignore` excludes it.

### 2. Create the Supabase project
1. In [Supabase](https://supabase.com/dashboard), click **New project** and name it, for example `bubble-map`. Don't reuse the old app's project.
2. When it's ready, open **Project Settings → API Keys** (or **Connect**) and note:
   - the **Project URL** (`https://<project-ref>.supabase.co`);
   - the **anon** key, or the **publishable** key (`sb_publishable_…`).

   Never use the **service_role** or **secret** key in this app. The build refuses them.

### 3. Run the database migration (once)
**SQL Editor → New query** → paste the whole of `supabase/migrations/20261217130000_bubble_map_initial.sql` → **Run**.
It creates:
- the tables `maps` and `map_shares`, with Row Level Security;
- the functions `get_shared_map` and `bubble_map_schema_version`;
- the storage buckets `map-assets` (private) and `shared-assets` (public), with their policies.

It's safe to run again.

### 4. Set up sign-in
1. **Authentication → Sign In / Providers → Email**: make sure it's **enabled**. Magic links need no password settings. Leave **Allow anonymous sign-ins** off.
2. **Authentication → URL Configuration**:
   - **Site URL:** for now `http://localhost:5173`. After step 7, change it to your Vercel address.
   - **Redirect URLs:** add `http://localhost:5173/**`. After step 7, also add `https://<your-app>.vercel.app/**`.

   The magic link only returns to addresses on this list.
3. **Email delivery.** Supabase's built-in email service is for testing: it sends **only to members of your Supabase organisation**, and only a few emails per hour. You can sign in yourself straight away. Before other people sign in, set up **custom SMTP** under **Authentication → Emails → SMTP Settings**, using any email provider (Resend, Brevo, Postmark, SendGrid, Amazon SES…). People who open share links never need an email.

### 5. Run it locally
```bash
cp .env.example .env.local      # then fill in the two values from step 2
npm install
npm run dev                     # http://localhost:5173
```
Vite reads `.env.local` only when it starts, so restart `npm run dev` after changing it.

### 6. Run the connection check
Open **http://localhost:5173/#status**, or click **Connection check** under the sign-in form. Every line should be green, apart from the grey reminder about the sign-in return address. Then sign in with your email, open `#status` again and check that **Signed in as …** is green too.

### 7. Deploy to Vercel
1. In Vercel, click **Add New → Project** and import the **new** `bubble-map` repository. Vercel detects Vite: the build command is `npm run build` and the output folder is `dist`.
2. **Before the first deploy**, open **Environment Variables** and add both, ticking **Production** and **Preview**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Click **Deploy**.
   - If a variable is missing or wrong, the build **stops with a message naming the problem**, instead of publishing a site where sharing can't work.
   - After changing a variable later, use **Deployments → … → Redeploy**. Variables are built into the site, so they only take effect after a new deployment.
4. Back in Supabase (step 4.2), set **Site URL** to your Vercel address and add it to **Redirect URLs**.
5. Open `https://<your-app>.vercel.app/#status` and confirm every line is green.

### 8. Test sharing end to end
1. Sign in on the live site, open a map, click **Share map → Create share link → Copy link**.
2. Open the link on your phone or in a private window. The map opens in Explore mode, without signing in, and with no editing controls.
3. Click **Turn off link** and reload the link on your phone: it should say the link is no longer active.

### 9. Bring maps from the earlier app (optional)
The old and new apps are separate and don't share data. In the **old** app, open each map and choose **Export → Project (ZIP)**. In the **new** app's home page, click **Import a project file** and pick the ZIP. Titles, concepts, connections, colours, descriptions, photos and captions all come across. Share links from the old app don't carry over: create new ones.

---

## Using the app

### Home page (your maps)
- **Create new map**: type a title and click Create new map. An empty map opens in the editor.
- Each map has a card with its title, a small preview, the last-edited date and the number of concepts. The cards offer **Open**, **Rename**, **Share** (opens the map with its Share dialog) and **Delete** (click twice to confirm; deleting a map also turns off its share link).
- **Import a project file** adds a map from a project ZIP or JSON, including files exported from the earlier version of the app.
- Every map is saved automatically to Supabase. Refreshing while editing reopens the same map (the address ends in `#map-<id>`). **My maps** in the editor toolbar returns here.
- Your email address and **Sign out** are at the top right. A new account starts with a sample map.

### Edit mode
- **Selecting a circle shows a blue “+” at its edge**: tap or click it to add a connected child on that side, in the right level colour, ready to name. It works with touch and mouse, and hides while dragging and in Explore mode.
- **Add Node** adds a circle. When a circle is selected, it adds a child of that circle. **Connect** links two circles: Hierarchical (parent → child) or Associative.
- Select a circle to edit it in the panel:
  - **Title** and **Description**.
  - **Photos**: add one or several at a time (up to 24), **Replace**, **Remove**, and an optional **caption** for each.
  - **Colour**: give the circle its own colour, or **Reset to level colour**.
  - **Size**, **Duplicate**, **Delete**, **Add child**.
- **Colours** (palette button in the toolbar) sets hierarchy colours:
  - one colour per level (main concept, level 1, level 2, level 3, and up to 12 levels with Add level), each with a colour picker and a HEX field;
  - six preset palettes, and Reset to default colours.

  Circles follow their level's colour unless you gave them their own. Deeper levels use the last colour.
- Undo/redo covers every change, including photos and colours.
- Large photos are scaled down so the longest side is at most 2000 px.

### Explore mode
- Opens with **only the main topics** (concepts with no parent) and the map title. A map with a single main concept therefore starts with that one bubble.
- Clicking a topic moves it to the centre with only its immediate subtopics around it. Clicking a subtopic does the same, at any depth.
- **Back** returns to the previous level, **Main topics** to the first view. Once you are inside a topic, the path next to these buttons can be clicked to jump to an earlier level. Keyboard: Esc goes back, Home goes to the main topics, F fits the map to the screen.
- The **details panel** on the right shows the concept's title, description, photos and captions. You can collapse it to a tab. On narrow tablets it becomes a bottom sheet. The map never sits under it. Clicking a photo opens it full size.
- Explore never changes the map. Hidden concepts are only hidden from view.


### Signing in
- Owners sign in with an email magic link: enter your email, open the link in **the same browser**, and you're in. Your maps are then available on every device where you sign in.
- If a link has expired, was already used, or was opened in another browser, the sign-in screen says so: request a new one.
- People who open a share link never sign in.

---

## Share links (read-only)

Each map has at most one active link. Click **Share map** in the editor toolbar, or on a map's home-page card, then **Create share link** → **Copy link**.

- **What visitors see:** the map opens in Explore mode showing its main topics. They can navigate, read descriptions and view photos. There are no editing controls, no Edit mode, no sign-in, and nothing is saved.
- **Updates:** visitors see a snapshot. After you edit, the dialog says "You have changes that aren't shared yet"; click **Update shared map** to publish them.
- **Turn off link:** the link stops working at once, and its shared copy and photo copies are deleted.
- **New link:** turns the current link off and creates a different one, with a new ID and key.
- **Any device:** the link is stored with your account, so you can copy, update or turn it off from any device where you're signed in. Maps with a link show a **Shared** chip on the home page.
- **Deleting a map** also deletes its link.

**Treat the link like a key:** anyone who has it can view the map. If it reaches the wrong people, use **New link** or **Turn off link**.

---

project.json           the complete map (below)
assets/<photoId>.jpg   every photo, as the original image file
references/<id>.png    imported reference boards
README.txt
```

`project.json` holds:
- the title, and `settings.levelColors`;
- `edges` (all connections; hierarchical edges define parent and child);
- `refs`;
- `nodes`, each with:
  - `id`, `label`, `description`;
  - `parentId` and `childIds`;
  - `x`, `y` and `r` (size);
  - `color` and `colorOverride`;
  - `images: [{id, caption, file}]`.

Photos are linked to their concept by ID inside the node, so they stay attached however the map is rearranged.

**Import → choose the ZIP** restores everything as an editable project. It replaces the current map; Undo brings the old one back.
- If the ZIP is damaged, or isn't a project, a clear error is shown.
- If individual photos are missing or corrupt, the rest is imported and each problem is listed.

Other imports still work: CSV, SVG, PNG/JPG/PDF as reference layers, and JSON. **Map data (JSON)** export now embeds the photos too.

---

## Share links (read-only)

Each map has its own link. Click **Share** in the editor, or on a map's home-page card, then **Create read-only link** → **Copy link**.

- **What recipients see:** the map opens in Explore mode showing only its main topics, and they can navigate, read descriptions and view photos. They have no editing controls, cannot enter Edit mode, and nothing is saved in their browser.
- **Updates:** recipients see a snapshot. After editing, the dialog says "You have changes that aren't shared yet"; click **Update shared map** to publish them.

---

## How access is enforced

All rules are enforced **in the database** by Row Level Security, not by hiding buttons.

| Who | Can | Cannot |
|---|---|---|
| Owner (signed in) | Read and change their own maps, photos and links | See or change anyone else's |
| Another signed-in user | Their own data only | Read, list, change or delete your maps, links or files |
| Visitor with a link (not signed in) | Call `get_shared_map(link id)`, which returns that one encrypted snapshot, and load its photos by exact address | Read, list or change any table; upload or delete files |

- **Snapshot:** the shared snapshot is encrypted (AES-GCM 256), and the key travels in the link: `#view-<id>-<key>`. The part after `#` is never sent to any server. The owner's copy of the key is in `map_shares`, which only the owner can read; `get_shared_map` never returns it.
- **Photo copies** for links are stored under random names in the `shared-assets` bucket. Those names appear only inside the encrypted snapshot.
- **Keys:** the website contains only the public anon / publishable key. No secret or service-role key is needed, and the build refuses to include one.

### Environment variables

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | the anon key, or the publishable key (`sb_publishable_…`) |

Set them in `.env.local` locally, and in Vercel → Settings → Environment Variables (Production **and** Preview). Without both, `npm run build` fails on purpose. `npm run dev` shows the connection check page instead.

---

## Troubleshooting

Start with the connection check: `<your site>/#status`.

| What you see | Cause and fix |
|---|---|
| Vercel build fails with **"Build stopped: Supabase is not configured correctly"** | A variable is missing, mistyped, or is a secret key. Fix it in Vercel → Environment Variables (Production and Preview), then redeploy. |
| Connection check: **Database setup — Not set up yet** | Run the migration (step 3). |
| **"Email address not authorized"** when sending a link | Supabase's built-in email only sends to your Supabase team. Set up custom SMTP (step 4.3). |
| **"The sign-in email limit has been reached"** | The built-in email service sends only a few per hour. Wait, or set up custom SMTP and raise **Authentication → Rate Limits → emails**. |
| The magic link opens the wrong site, or localhost | Site URL / Redirect URLs (step 4.2) don't include this address. |
| **"Open the sign-in link in the same browser…"** | The link was opened in a different browser or app (for example a mail app's built-in browser). Copy it into the browser where you asked for it, or request a new link there. |
| **"That sign-in link has expired or was already used"** | Links work once and expire. Request a new one. |
| A share link says **"This link is no longer active"** | It was turned off, replaced with **New link**, or its map was deleted. |
| **"Not saved yet … Retrying…"** | Supabase couldn't be reached. Your changes stay in the page and are retried; the browser asks before you leave with unsaved changes. |
| Supabase project paused | Free projects pause after a period of inactivity. Restore it in the Supabase dashboard. |

---

## Project structure

```
index.html
vite.config.ts                  build guard (refuses to build without valid Supabase variables)
supabase/migrations/            the SQL to run once in Supabase
src/
  main.tsx, App.tsx             renders the interface once
  boot.ts                       decides what a visit is: share link, connection check, sign-in or the app
  engine/bubbleMap.ts           canvas engine: drawing, editing, Explore, import/export, home page, Share dialog
  engine/model.ts               map data model: types, validation, hierarchy levels, colours, sample map
  lib/supabase.ts               Supabase client (PKCE magic link), readable error messages
  lib/auth.ts                   sign-in, sign-out, magic-link return handling
  lib/mapStore.ts               maps and photos in Supabase
  lib/shareLinks.ts             share links: encryption, create / update / turn off, visitor access
  lib/health.ts                 the connection check
  lib/assetCache.ts             local photo cache (IndexedDB) for speed; Supabase holds the real copy
  lib/projectZip.ts, images.ts  project ZIP format, photo resizing
  lib/download.ts               file downloads
  components/                   Header, ToolRail, ExploreNav, MapCanvas, PropertiesPanel, DetailsPanel, LabelEditor,
                                CanvasOverlays, ImportDialog, ShareDialog, HomePage, SignIn, StatusPage, Gate
  styles/app.css
```

React renders the interface once; then the engine updates the canvas and controls directly, which keeps dragging and animation smooth. TypeScript runs with `noImplicitAny` and `strictNullChecks` off for the engine's DOM code.

## Known limitations
- **Reference layers** (imported boards) are editing aids, and aren't included in share links.
- **Share link snapshots:** visitors see the version you last shared until you click **Update shared map**.
- **Email delivery** for people other than you needs custom SMTP (step 4.3).
- **Offline:** without a connection, changes are kept in the open page and retried, but nothing is saved while offline.
