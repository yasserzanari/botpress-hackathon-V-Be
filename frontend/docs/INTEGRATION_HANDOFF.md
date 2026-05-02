# V!BE Frontend Integration Handoff

This document is the complete frontend handoff for integrating this project with external/backend code.

---

## 1) Project Overview

V!BE is a multi-page frontend that guides a user through:

1. Landing + product explanation
2. Guided brand intake form
3. Generated strategy review
4. Approval flow
5. Channel-by-channel publishing blueprint

The backend is **not implemented here**. The current frontend uses mock generation functions and is intentionally structured for API replacement.

---

## 2) Tech Stack

- Vite (multi-page setup)
- Vanilla HTML/CSS/JS
- GSAP (light UI motion + reveals)

### Key files

- `index.html` - home page
- `how-it-works.html` - process explanation page
- `questions.html` - guided intake form
- `results.html` - strategy + channel output page
- `styles.css` - shared design system + components
- `app.js` - shared client logic
- `vite.config.js` - multi-page build input
- `assets/logo-vibe.svg` - custom logo

---

## 3) Run / Build

From project root:

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

---

## 4) Multi-Page Routing Model

This is a classic multi-page app (not SPA).

- `index.html`
- `how-it-works.html`
- `questions.html`
- `results.html`

`vite.config.js` explicitly declares all pages in `rollupOptions.input`.

---

## 5) Current User Flow

## Home (`index.html`)
- Main CTA: `Create New Brand` -> goes to `questions.html`.

## Questions (`questions.html`)
- 3-step intake wizard:
  - Step 1: core business
  - Step 2: brand direction
  - Step 3: assets + channels
- User submits form.
- Frontend currently calls mock `generateBrandPlan(payload)`.
- Payload + plan are saved into `sessionStorage` key: `vibe-brand-plan`.
- User redirected to `results.html`.

## Results (`results.html`)
- On load, reads `sessionStorage["vibe-brand-plan"]`.
- Shows strategy card.
- User clicks `Approve Plan`.
- Frontend currently calls mock `fetchChannelDeliverables(payload, plan)`.
- Displays channel rollout in vertically stacked sections.

---

## 6) Integration Points (Backend)

These are the two intended API replacement points in `app.js`:

1. `generateBrandPlan(payload)`
2. `fetchChannelDeliverables(payload, plan)`

They are currently mocked and async-delayed.

### Recommended API shape

## A) Generate Plan

- **Endpoint (example):** `POST /api/brand/plan`
- **Input:** intake payload from form
- **Output:**

```json
{
  "businessLabel": "Bloom & Byte (Online bakery)",
  "positioning": "...",
  "marketingBullets": ["...", "..."],
  "assetBullets": ["...", "..."]
}
```

## B) Generate Channel Blueprint

- **Endpoint (example):** `POST /api/brand/channels`
- **Input:** `{ payload, plan }`
- **Output:**

```json
[
  {
    "channel": "LinkedIn",
    "format": "Format: thought leadership carousel + founder voice posts",
    "schedule": [
      "Mon 9:00 AM - ...",
      "Wed 1:00 PM - ...",
      "Fri 10:00 AM - ..."
    ]
  }
]
```

---

## 7) Frontend Data Contract

`collectFormData()` currently builds:

```js
{
  businessName: string,
  businessType: string,
  location: string,
  targetCustomer: string,
  styleVibe: string,
  description: string,
  logo: string,
  images: [{ name, type, size }], // metadata only
  channels: string[]
}
```

### Important

- Uploaded files are captured in memory as `File` objects (`selectedImageFiles`) but only metadata is persisted into `sessionStorage`.
- If your backend needs real binary upload:
  - either upload files immediately on `questions.html` using `FormData`
  - or store temporary upload IDs and include those IDs in payload.

---

## 8) DOM IDs and Elements Used by JS

## Questions page

- `#brandForm`
- `#prevBtn`, `#nextBtn`, `#generateBtn`
- `#progressFill`, `#progressText`
- `#imageDropZone`, `#imageUploadInput`, `#imageList`
- `.question-step` with `data-step`

## Results page

- `#statusMessage`
- `#strategyCard`
- `#approvePlanBtn`, `#regenerateBtn`
- `#channelsSection`
- `#channelStack`
- `#channelStackTemplate`

If these IDs/classes change, `app.js` must be updated.

---

## 9) Session Storage Behavior

Storage key:

- `vibe-brand-plan`

Current stored shape:

```json
{
  "payload": { "...": "..." },
  "plan": { "...": "..." }
}
```

This is used to pass data from `questions.html` to `results.html`.

---

## 10) Design System Notes

- Shared design tokens are in `:root` in `styles.css`.
- Reusable gradient token:
  - `--brand-gradient`
- Logo:
  - `assets/logo-vibe.svg`
- Cursive accent class:
  - `.accent-inline`
- Primary interactive components:
  - `.primary-btn`, `.soft-btn`
  - `.check-item` (full clickable channel chips)
  - `.upload-zone`

---

## 11) Animation Notes

- GSAP + ScrollTrigger are used in `app.js`.
- Motion is intentionally subtle/professional.
- Reduced motion support:
  - checks `prefers-reduced-motion`.

If your team uses a stricter accessibility baseline, keep reduced-motion logic and avoid replacing with heavy decorative motion.

---

## 12) What To Change First For Real Integration

1. Replace mock `generateBrandPlan(payload)` with API call.
2. Replace mock `fetchChannelDeliverables(payload, plan)` with API call.
3. Decide file upload strategy:
   - direct upload on step 3 (recommended), or
   - pre-signed URL flow.
4. Add robust API states:
   - loading, timeout, retry, and user-friendly error banners.
5. Add auth if needed:
   - token or session handling around both endpoints.

---

## 13) Known Limitations (Current Frontend)

- No real backend calls yet.
- No authentication/session management.
- No server-side persistence beyond browser sessionStorage.
- No analytics/telemetry wired.
- No i18n support yet.

---

## 14) Suggested Integration Checklist

- [ ] API contract approved (input/output schemas)
- [ ] File upload flow decided and implemented
- [ ] Errors + retries implemented for both generation calls
- [ ] Session and auth model implemented
- [ ] End-to-end test: Questions -> Results -> Approve -> Channel stack
- [ ] Accessibility pass (keyboard + screen reader + reduced motion)
- [ ] Production env variables and base API URL configured

---

## 15) Contact Surface for Fast Edits

If another developer needs to change behavior quickly:

- Flow logic: `app.js`
- Layout markup: `questions.html`, `results.html`
- Styling/tokens/components: `styles.css`
- Brand asset: `assets/logo-vibe.svg`

