# Chicleana — Design Guidelines

Extracted from: `styleguide.html` (Surf / Outdoor Action) + `wireframes.html`  
Branch: `feature/redesign-surf-outdoor`  
Date: 2026-11-29

These are the guardrails the product must continue to follow. When in doubt, come back here.

---

## 1. The One Sentence

> Make cleaning up abandoned boats feel like logging an activity.

Everything flows from this. The app should feel as natural to use as Strava after a paddle.

---

## 2. Visual Language

### Colors — use them with intent

| Token | Hex | Use for | Never use for |
|-------|-----|---------|---------------|
| `--dark` | `#111518` | Base background | Nothing white on mobile |
| `--teal` | `#00C8B4` | Brand, primary CTA, CLEANED | Decoration |
| `--orange` | `#FF6B1A` | OPEN status, urgent actions | Secondary actions |
| `--gold` | `#F4C520` | CLAIMED status, leaderboard rank | General accent |
| `--white` | `#F4F8FA` | Primary text, headings | Background |
| `--stone-light` | `#96AAB8` | Secondary text, metadata | Headings |

**Rule**: orange means urgency. If you're reaching for orange for a non-urgent element, pick teal instead.

**Rule**: the glow effect (`box-shadow: 0 0 Npx currentColor`) is reserved for the teal primary CTA and map pins only. It's the signature of the design. Diluting it makes it meaningless.

### Typography

| Use | Font | Weight | Transform |
|-----|------|--------|-----------|
| Hero numbers, big stats | Barlow Condensed | 900 | uppercase |
| Page headings, card titles | Barlow Condensed | 800 | uppercase |
| Nav labels, button text | Barlow Condensed | 700 | uppercase |
| Body text | Barlow | 400 | normal |
| Metadata, coordinates | Barlow | 400 | normal, stone color |

**Rule**: Barlow Condensed is used for all interactive and display text. Barlow (non-condensed) is for reading — descriptions, instructions, long copy. Never mix these roles.

**Rule**: stat numbers (leaderboard, profile, map banner) are always Barlow Condensed 900. If a number is not big and bold, it's not a stat — it's metadata.

### Surfaces

- **Base**: `#111518` — the map and default screen background
- **Card surface**: `#1A1F24` — elevated content
- **Input surface**: `#242B32` — form fields
- **Never use pure white as a background** — this is a dark-mode product

---

## 3. Navigation

5 items. No more.

```
MAP  |  FEED  |  REPORT  |  RANKING  |  ME
```

**Rule**: the Report tab is always in the center — it's the core action of the app. Users should never have to hunt for it.

**Rule**: "About" is not a nav item. It lives in Profile settings. First-time users are onboarded via a welcome overlay, not a static page.

**Rule**: the map is never fully replaced. Panels slide over it; the map is always the base layer.

---

## 4. The Core Loop

Every design decision should serve this loop:

```
SEE (map)  →  REPORT (photo + GPS)  →  CLAIM (commit)  →  CLEAN (collect + log)
```

If a UI element doesn't help a user move forward in this loop, justify its existence before adding it.

---

## 5. Screen Principles

### Map
- Stats bar at top: kg cleaned / open count / cleaned count. Always visible.
- Filter chips: All / Open / Near Me — client-side filtering, no server round-trip.
- Dark tile layer: CartoDB Dark Matter or Stadia Alidade Smooth Dark.
- Floating action button (FAB) always visible, bottom-right, 56px, teal.
- Map pins glow. This is non-negotiable.

### Report Form
- Two buttons: Camera and Gallery. Never just one that defaults to camera — many users report from saved photos.
- GPS is extracted from EXIF first, then auto-requests device location if EXIF is stripped. Never show a blank GPS field — always show progress or fallback.
- Severity is a card picker (Small / Medium / Large with icons), not a dropdown.
- Materials are toggle chips, not a dropdown.
- One CTA at the bottom: SUBMIT. No secondary actions competing with it.

### Report Detail
- Full page, not a popup. The photo is the hero — large, full width.
- Three sections: photo → details (materials, severity, coords, description) → timeline.
- Timeline shows: Spotted by X on date → Claimed by Y on date → Cleaned by Z on date.
- One primary CTA: CLAIM THIS CLEANUP (orange if open) or LOG CLEANUP (teal if already claimed by user).

### Claim & Collect
- After photo is required. No submit without it.
- Weight is a quick 3-option picker (`< 5kg / 5–50kg / > 50kg`), not a text input.
- People count is optional but feeds community stats.
- One CTA: MARK AS CLEANED. It should feel like crossing the finish line.

### Activity Feed
- Chronological. Most recent first.
- Each item: avatar, name, action verb, location, time. If it's a cleanup: show weight and before/after photo.
- Weekly summary card between items: total kg, cleanups, volunteers.
- No infinite scroll trap — paginate with a "Load more" button.

### Leaderboard
- Rank by kg cleaned (not report count). Report count is a vanity metric; kg cleaned is impact.
- Three time filters: This Week / This Month / All Time.
- Podium (top 3) with big numbers.
- Always show the current user's rank, even if they're not in the top 10 — sticky row at bottom.

### Profile
- Three stat cells at top: Spotted / Cleaned / Kg removed.
- Two tabs: My Reports / My Cleanups.
- Settings link (not a nav item) — leads to: notifications, account, About, sign out.

---

## 6. Data Principles

### The `cleanups` collection (must be built)

This collection is the dependency for: kg stats, feed activity, meaningful leaderboards, profile history. Build it first.

```json
{
  "reportId": "string",
  "cleanerId": "uid",
  "cleanerName": "string",
  "afterPhotoUrl": "string",
  "weightBucket": "small | medium | large",
  "peopleCount": 1,
  "materials": ["wood", "metal"],
  "notes": "string",
  "cleanedAt": "Timestamp"
}
```

### GPS

- Always extract EXIF first.
- If EXIF fails (iOS strips it), auto-request `navigator.geolocation`.
- If geolocation is denied, show tap-to-pin mini-map.
- Validate coordinates with `isFinite()` before storing — `typeof NaN === 'number'` is true.

### Photos

- Resize before upload: thumb (400px, q=0.75), display (1600px, q=0.80), original archived.
- Extract GPS from original `File` BEFORE canvas resize — canvas strips EXIF.
- Use `thumbUrl` for map pins, list cards, feed items. Use `photoUrl` (display) for full detail view.

---

## 7. What This App Is NOT

- **Not a social network** — no follows, no likes, no comments. The community loop is: spot → clean → rank. Keep it clean.
- **Not a reporting dashboard** — no admin charts, no analytics UI for users. Stats are motivational (kg cleaned, your rank), not operational.
- **Not a news feed** — the Feed shows activity, not articles. If an item doesn't have a photo and a location, it doesn't belong in the feed.
- **Not an English app** — Spanish throughout the UI copy. OPEN / CLEANED / CLAIMED can stay in English as sport terminology (like GPS coordinates don't get translated), but buttons, labels, and body copy are in Spanish.

---

## 8. Component Dos and Don'ts

| Do | Don't |
|----|-------|
| Use pill border-radius for buttons (`border-radius: 4px`) | Round everything to 20px+ — this is an action app, not a wellness app |
| Use Barlow Condensed 700+ for all buttons | Use regular weight for button text |
| Use outlined badges with glow for status | Use solid-filled colored badges — they look like marketing labels |
| Keep the dark base consistent | Mix light and dark surfaces without clear elevation reason |
| Use `cursor: default` on non-interactive elements | Make things look clickable when they aren't |
| Show GPS coordinates in metadata | Hide coordinates — they confirm the user is in the right place |

> **Exception — Floating Action Button (FAB):** The FAB (`#fab`) uses `border-radius: 50%` (circle). This is a deliberate exception. FABs are universally circular across mobile UI conventions (Material Design, iOS HIG), and the circular shape with teal glow is part of the app's visual identity on the map. All other interactive buttons follow `border-radius: 4px`.

---

## Archiving the wireframes

`wireframes.html` and `styleguide.html` are reference documents. They should stay in the repo but are not served to users. The product now follows `design.md`. When you're unsure about a decision, check here first.
