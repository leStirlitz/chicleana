# Chicleana — Development Log

## 2026-11-29 — Matt's review fixes + GPS debugging session

### Issues resolved (from @mettamatt on GitHub)

#### #5 Tidy-up (`2813548`)
- Replaced placeholder email `chicleana@example.com` → `szamarpadcsatorna@gmail.com` in the About section
- Added "how to run locally" to README: `python3 -m http.server 8080`

#### #4 Photos too slow (`184ef20`, `4db70a6`)
Full two-tier image pipeline implemented.

**Existing demo photos** — regenerated with Pillow (LANCZOS):
- `photos_thumb/` — 400 px wide, JPEG q75 → 7–31 KB each (map popups, list cards)
- `photos_display/` — 1600 px wide, JPEG q80 → 98–534 KB (report detail view)
- Originals (4.7–9.8 MB) stay local — not committed

**New uploads** — browser-side Canvas resize before Firebase:
- Thumb (400 px, q=0.75) → `thumbUrl` in Firestore
- Display (1600 px, q=0.80) → `photoUrl` in Firestore
- Original also uploaded as archive (keeps GPS EXIF, not shown in UI)

GPS is extracted from the original `File` BEFORE canvas resize — Canvas strips all EXIF.

Total repo photos: **466 KB** (thumbs) + **7.3 MB** (display) → down from 170 MB.

#### #2 GPS fallback (`966f3aa`, `2d01edf`, `210b8b8`)
The report form now handles all GPS scenarios gracefully:

1. **EXIF GPS found** → pin placed on a small inline Leaflet map; user can drag to correct
2. **EXIF GPS missing** (iOS/Android strip location from library picks) → device location requested automatically via `navigator.geolocation` — no button click needed
3. **Device location denied** → "📍 Usar mi ubicación actual" button + tap-the-map pin shown as manual fallback
4. **Camera vs gallery** → two buttons on the form; "Cámara" sets `capture="environment"`, "Galería / Archivo" removes it

### Additional fixes this session

#### EXIF IFDRational / NaN GPS coordinates (`210b8b8`)
**Root cause:** `exif-js` returns GPS seconds as an `IFDRational` object `{numerator, denominator}` for many camera formats. The original code did `lat[2] / 3600` where `lat[2]` was an object → `NaN`.

**Fix:** explicit rational conversion:
```javascript
function dmsToDecimal(dms) {
    var parts = dms.map(function(v){
        if(v && typeof v === 'object' && 'numerator' in v) return v.numerator / v.denominator;
        return Number(v);
    });
    return parts[0] + parts[1]/60 + parts[2]/3600;
}
```

**Lesson:** `typeof NaN === 'number'` is `true` in JavaScript. Always use `isFinite()` to validate GPS values.

#### Map pins disappearing after page load (`ceddbd0`)
**Root cause:** A Firestore document with `lat: NaN` (from the failed GPS submission) was passing the `typeof === 'number'` filter. `L.circleMarker([NaN, NaN])` threw an exception inside `forEach`, which runs AFTER `markersLayer.clearLayers()` — leaving the map blank.

**Fix:** `isFinite` guard in the Firestore filter + per-marker try/catch:
```javascript
// Filter
.filter(r => typeof r.lat === 'number' && isFinite(r.lat) &&
             typeof r.lng === 'number' && isFinite(r.lng))

// Render loop
try {
    var marker = L.circleMarker([r.lat, r.lng], {...}).addTo(markersLayer);
    ...
} catch(e) { console.warn('Bad marker', r.id, e); }
```

**Note:** there is still a bad document in the Firestore `reports` collection from the test submission. It's silently skipped now. Delete it via the Firebase console.

#### Camera + gallery/library buttons (`7e22ca2`)
`capture="environment"` forced the camera to open. Replaced with two buttons sharing one hidden `<input>`:
- "📷 Cámara" → sets `capture="environment"` before triggering input
- "🗂 Galería / Archivo" → removes `capture` before triggering input

---

## Architecture notes

### Single-file app
Everything lives in `index.html`. The `js/` folder is an older modular version — unused, kept for reference only.

### Photo pipeline (as of this session)
```
User picks file
  ↓
gps-extractor: read EXIF from ORIGINAL File (before resize)
  ↓
resizeImage(file, 400, 0.75)   → thumbBlob
resizeImage(file, 1600, 0.80)  → displayBlob
  ↓
Firebase Storage upload (parallel):
  reports/{id}/thumb.jpg    ← thumbUrl stored in Firestore
  reports/{id}/display.jpg  ← photoUrl stored in Firestore
  reports/{id}/original.jpg ← archive, NOT in Firestore
  ↓
Firestore addDoc {thumbUrl, photoUrl, lat, lng, ...}
```

### GPS extraction order of priority
1. EXIF from photo (best — exact location, works offline)
2. `navigator.geolocation.getCurrentPosition()` (auto-triggered if EXIF missing)
3. Manual mini-map tap or drag (last resort)

### Firestore document shape
```json
{
  "reporterId": "uid",
  "reporterName": "string",
  "lat": 36.380,
  "lng": -6.220,
  "photoUrl": "firebase-storage-url (display 1600px)",
  "thumbUrl": "firebase-storage-url (thumb 400px)",
  "materials": ["plástico", "metal"],
  "severity": "medium",
  "description": "string",
  "status": "open | claimed | cleaned",
  "createdAt": "Firestore Timestamp"
}
```

---

## 2026-11-29 — Design direction selected

### Three style guides built (Step 1 of Matt's workflow)

| Branch | Direction | Status |
|--------|-----------|--------|
| `feature/redesign-field-ops` | Coastal Field Ops — nautical chart, Space Mono, navy/rust/olive | ✅ saved, parked |
| `feature/redesign-nature-journal` | Mediterranean Nature Journal — Lora serif, cream/terracotta, warm | ✅ saved, parked |
| `feature/redesign-surf-outdoor` | Surf / Outdoor Action — dark mode, Barlow Condensed, electric teal | ✅ **chosen** |

### Going with: Surf / Outdoor Action

Working branch: `feature/redesign-surf-outdoor`

Key design decisions:
- Dark base (`#111518`) — dark map tiles to follow (CartoDB Dark Matter or Stadia Alidade Smooth Dark)
- Electric teal (`#00C8B4`) — brand, CTAs, cleaned status, glow effects
- Action orange (`#FF6B1A`) — open/urgent only, not decorative
- Gold (`#F4C520`) — claimed status, leaderboard ranking
- Barlow Condensed (900 weight) for display, stats, headings
- Barlow (body) for all UI text
- Stats / leaderboard as first-class feature — big numbers, Strava energy

### Next: Step 2 — Wireframes (Matt's workflow)
Design pages/flows before applying any visual style.
Questions to answer in wireframes:
- What pages actually need to exist?
- What belongs on each page?
- What is the primary action on each screen?
- What is the user's journey through the app?
- What functionality is missing that the wireframes expose?

---

## 2026-11-29 — Phase 2: Claim & Collect flow

### What was built (`feature/redesign-phase2`)

**`cleanups` Firestore collection** — the data foundation for leaderboard-by-kg, activity feed, and profile stats. Document shape:
```json
{
  "reportId", "cleanerId", "cleanerName",
  "afterPhotoUrl", "afterThumbUrl",
  "weightBucket": "small | medium | large",
  "peopleCount", "materials", "notes", "cleanedAt"
}
```

**Claim flow** — CLAIM button on Report Detail now actually works:
- Updates report to `status: "claimed"` in Firestore
- Opens the Collect panel

**Collect panel** (`panel-collect`):
- After-photo (required, resized via `resizeImage()` before upload)
- Weight picker: 3 card buttons — `< 5kg / 5–50kg / > 50kg`
- People count stepper
- Materials confirmation (pre-populated from report)
- Notes
- Submit: writes to `cleanups` collection + updates report to `cleaned` + refreshes map

**Title treatment**: CHI(white) CLEAN(teal) A(white) on welcome screen

### Phase 3 to build next
- Activity Feed (query reports + cleanups sorted by time)
- Leaderboard by kg (aggregate cleanups.weightBucket per user)
- Profile: My Cleanups tab + kg removed stat
- Weekly community summary
