# Photoroom Integration — Mode A (Referral Only)

## What Mode A is

No API key. No backend calls to Photoroom. No embedded processing.

URL2Creative detects image quality issues, shows a contextual panel, and sends users
to Photoroom's web app via a UTM-tagged link. The user enhances their image there,
comes back, and continues with the improved photo.

Ship in hours. Zero dependency on Photoroom API access.

---

## User journey (Mode A only)

```
[URL scraped] → [Hero image extracted]
                      ↓
          [Image QA score runs client-side]
                      ↓
    Score < 75 → Show Photoroom referral panel
    Score ≥ 75 → Show collapsed optional CTA
                      ↓
    User clicks "Open in Photoroom"
    → New tab opens: photoroom.com with UTM params
    → User removes background, fixes lighting, downloads
    → User pastes new image URL back into URL2Creative
                      ↓
    [Pipeline continues with user-supplied image]
                      ↓
    [Angle generation → Generation → Export]
                      ↓
    Export page upsell card appears after download
```

---

## What to build

Five things only:

1. Image QA scoring service
2. Photoroom URL builder + analytics
3. Extraction page referral panel
4. Paste-back image URL input
5. Export page upsell card

That is the complete Mode A scope. Nothing else.

---

## UTM reference

All Photoroom links follow this structure:

```
https://www.photoroom.com
  ?utm_source=url2creative
  &utm_medium=tool
  &utm_campaign=[campaign]
  &utm_content=[content]
```

| Touchpoint | utm_campaign | utm_content |
|---|---|---|
| Extraction panel — main CTA | image-enhancement | extract-referral |
| Extraction panel — collapsed optional | image-enhancement | extract-optional |
| Export page upsell — try free | export-upsell | try-free |
| Export page upsell — explore API | export-upsell | api-link |

---

## Cursor Composer 2 Prompts

> Paste this at the top of every prompt:
> "Read existing files first. Preserve current architecture.
> Return full updated files only. Do not break the generation pipeline."

---

### Prompt 1 — Image QA scoring service

```text
Build a lightweight image quality scoring service for URL2Creative.

This service runs after scraping and scores the hero product image.
The score is used only to decide whether to show the Photoroom referral panel.
There is no API integration — this is client-side analysis only.

Create:
- src/lib/media/image-qa.ts
- src/lib/media/types.ts

The main function scoreImage(imageUrl: string): Promise<ImageQAResult>

Checks to perform:
1. Resolution — fetch image and check dimensions. Below 800×800: flag as low resolution.
2. Background complexity — sample border-region pixels. High variance = complex background.
3. Brightness — average pixel brightness. Below 80 or above 220: flag as too dark or overexposed.
4. Aspect ratio — not close to 1:1: flag as non-standard for listings and ads.

Scoring:
- Return score: number (0–100)
- Return issues: ImageQAIssue[]
  Each issue has: id, label (short, human-readable), severity ('warning' | 'error'), suggestion (one line)
- Return recommendation: 'use_as_is' | 'suggest_enhancement' | 'require_enhancement'
  Thresholds: ≥75 = use_as_is, 50–74 = suggest_enhancement, <50 = require_enhancement

Use the sharp npm package for image processing.

Error handling:
- If image cannot be fetched or processed, return:
  { score: 70, issues: [], recommendation: 'use_as_is', error: true }
- Never throw, never block the pipeline

Types to export from types.ts:
- ImageQAResult
- ImageQAIssue
- ImageQARecommendation

Return complete TypeScript code. No placeholders.
```

---

### Prompt 2 — Photoroom URL builder and analytics

```text
Build the Photoroom URL builder and analytics helpers for URL2Creative.
Mode A only — referral links and click tracking, no API calls.

Create:
- src/lib/photoroom/urls.ts
- src/lib/photoroom/analytics.ts
- src/lib/photoroom/types.ts

urls.ts:
- Export buildPhotoroomUrl(campaign: string, content: string): string
  Returns full UTM-tagged URL:
  https://www.photoroom.com?utm_source=url2creative&utm_medium=tool&utm_campaign=[campaign]&utm_content=[content]
- Export PHOTOROOM_URLS constant with pre-built URLs for each touchpoint:
  extractReferral: buildPhotoroomUrl('image-enhancement', 'extract-referral')
  extractOptional: buildPhotoroomUrl('image-enhancement', 'extract-optional')
  exportTryFree:   buildPhotoroomUrl('export-upsell', 'try-free')
  exportApi:       buildPhotoroomUrl('export-upsell', 'api-link')

analytics.ts:
- Export trackPhotoroom(event: PhotoroomEvent, properties: Record<string, unknown>): void
- Events to support:
  'photoroom_panel_viewed'
  'photoroom_referral_clicked'
  'photoroom_paste_back_used'
  'photoroom_upsell_viewed'
  'photoroom_upsell_clicked'
  'photoroom_upsell_dismissed'
- In development: console.log with readable format
- In production: call window.analytics.track if available, else console.warn
- Never throw, never await

types.ts:
- PhotoroomEvent union type
- PhotoroomTouchpoint: { id, location, url, campaign, content }

Return complete TypeScript code. No placeholders.
```

---

### Prompt 3 — Extraction page referral panel

```text
Update the product extraction review page to include the Photoroom referral panel.
Mode A only — no API calls, referral link only.

Files to update/create:
- src/app/(app)/projects/[pid]/extract/page.tsx (update)
- src/components/photoroom/PhotoroomReferralPanel.tsx (create)
- src/components/photoroom/ImageQAScoreBar.tsx (create)

PhotoroomReferralPanel props:
- qaResult: ImageQAResult
- projectId: string
- onImageUrlOverride: (url: string) => void

Panel behaviour by recommendation:

'require_enhancement':
  - Show warning panel
  - Heading: "This image may reduce your creative quality"
  - Show issues list (label + suggestion per issue)
  - Primary button: "Fix this image in Photoroom"
    Opens PHOTOROOM_URLS.extractReferral in new tab
    Fires photoroom_referral_clicked
  - After clicking: show paste-back input (see Prompt 4)

'suggest_enhancement':
  - Show soft suggestion panel
  - Heading: "Optional: improve this product image"
  - Short body: "Better product photos lead to better creatives."
  - Primary button: "Open in Photoroom"
    Opens PHOTOROOM_URLS.extractReferral in new tab
    Fires photoroom_referral_clicked
  - After clicking: show paste-back input

'use_as_is':
  - Show a collapsed disclosure only
  - Trigger text: "Optional: polish this image in Photoroom ↓"
  - Expanding it reveals the soft suggestion panel content
  - Link fires photoroom_referral_clicked with content=extract-optional

ImageQAScoreBar props:
- score: number
- recommendation: ImageQARecommendation

Renders:
- Horizontal progress bar (0–100)
- Green for ≥75, amber for 50–74, red for <50
- Score number and label "Image Quality Score"

Extraction page changes:
- After hero image is displayed, run scoreImage(heroImageUrl)
- Render ImageQAScoreBar below the image
- Render PhotoroomReferralPanel below the score bar
- Fire photoroom_panel_viewed when panel first renders

The "Continue to Angles →" button must always be enabled.
Photoroom panel never blocks progression.

Match active design system. No hardcoded colours.
Return complete code for all three files.
```

---

### Prompt 4 — Paste-back image URL input

```text
Build the paste-back image URL input for URL2Creative's Photoroom Mode A integration.

This input appears on the extraction page after a user clicks any "Open in Photoroom" button.
It lets them paste back a new image URL after enhancing their product photo in Photoroom.

Create: src/components/photoroom/PasteBackInput.tsx

Props:
- onConfirm: (url: string) => void
- onDismiss: () => void
- projectId: string

Component behaviour:
- Appears as an inline panel directly below the Photoroom referral panel
- Heading: "Paste your enhanced image URL below"
- Subheading: "After saving your image in Photoroom, copy the image URL and paste it here."
- A text input with placeholder: "https://..."
- Validate on change: must be a valid URL starting with http or https
- Primary button: "Use this image" — disabled until URL is valid
- Ghost link: "Skip — use original image"

On confirm:
- Call onConfirm(url) with the pasted URL
- Fire trackPhotoroom('photoroom_paste_back_used', { project_id: projectId })

On dismiss:
- Call onDismiss()
- Panel closes

After confirmation:
- The extraction page replaces the displayed hero image with the pasted URL
- Show a small "Using updated image" success badge next to the hero image
- The updated URL is used downstream for angle generation and creative generation

Use design system tokens only. Keyboard accessible.
Return complete TypeScript code.
```

---

### Prompt 5 — Export page upsell card

```text
Add a Photoroom referral upsell card to the export page.
Mode A only — external link, no API calls.

Update: src/app/(app)/projects/[pid]/export/page.tsx
Create: src/components/photoroom/ExportUpsellCard.tsx

Show this card only after:
- At least one asset has been individually downloaded, OR
- A ZIP export has been triggered

Card content:
- Heading: "Take your product images further"
- Body: "Photoroom turns plain product photos into studio-quality assets — background removal, lighting, scenes, and more."
- Three bullets:
  1. "White-background product photos for listings"
  2. "Scene generation and lifestyle visuals"
  3. "Bulk editing for full product catalogs"
- CTA 1 (primary): "Try Photoroom free"
  Opens PHOTOROOM_URLS.exportTryFree in new tab
  Fires photoroom_upsell_clicked with { content: 'try-free' }
- CTA 2 (ghost): "Explore the Photoroom API"
  Opens PHOTOROOM_URLS.exportApi in new tab
  Fires photoroom_upsell_clicked with { content: 'api-link' }
- X dismiss button top-right
  Fires photoroom_upsell_dismissed
  Dismissed state saved to localStorage key: 'photoroom_upsell_dismissed_{projectId}'
  Does not reappear this session

On first render: fire photoroom_upsell_viewed

Styling:
- Soft card, not glass
- Neutral background, not Photoroom-branded green
- Small "Powered by Photoroom" muted text at bottom right
- All external link buttons include aria-label with "(opens in new tab)"

Match active design system. Return complete code.
```

---

### Prompt 6 — Final Mode A audit

```text
Audit the Mode A Photoroom referral integration in URL2Creative and fix all issues.

Mode A means: no Photoroom API calls anywhere. Referral links and paste-back only.

Check every file touched by the Photoroom integration and verify:

1. No API calls
   There must be zero calls to any Photoroom API endpoint.
   No PHOTOROOM_API_KEY references. No fetch calls to image-api.photoroom.com.
   If any exist, remove them.

2. UTM links
   Every Photoroom link must use buildPhotoroomUrl from urls.ts.
   No raw hardcoded photoroom.com URLs anywhere.
   Verify all four touchpoint URLs are correct.

3. Pipeline integrity
   The "Continue to Angles" button is always enabled regardless of QA score.
   The paste-back input is optional — users can skip it.
   If scoreImage fails, extraction page still loads and shows no error to the user.

4. Analytics
   All five events fire at the correct moments:
   - photoroom_panel_viewed on extraction panel render
   - photoroom_referral_clicked on any Photoroom link click
   - photoroom_paste_back_used on paste-back confirmation
   - photoroom_upsell_viewed on export card render
   - photoroom_upsell_clicked on any export card CTA click
   - photoroom_upsell_dismissed on card dismiss
   No duplicate fires. All include project_id.

5. UX
   All external Photoroom links open in a new tab (target="_blank" rel="noopener noreferrer").
   All external link buttons have aria-label ending in "(opens in new tab)".
   All panels have a visible dismiss or skip option.
   Export upsell does not appear before an asset is exported.
   Dismissed export upsell does not reappear this session.

6. Copy
   "Photoroom" — capital P, no space, every instance.
   Enhancement is always described as optional.

Return: list of issues found, fixes applied, full updated files.
```

---

## Build order

Run prompts in this exact sequence:

1. Prompt 1 — image QA service (foundation for everything)
2. Prompt 2 — URL builder and analytics (needed by all panels)
3. Prompt 3 — extraction page panel (primary touchpoint)
4. Prompt 4 — paste-back input (required by extraction panel)
5. Prompt 5 — export upsell card (lowest-effort, high-value)
6. Prompt 6 — audit (before shipping)

Total: 6 prompts. Can be completed in one Cursor session.

---

## What Mode A does not include

These are deliberately excluded from Mode A:

- Photoroom API background removal
- Photoroom API PhotoFix or reposition
- Image to Video
- Virtual Model or Ghost Mannequin
- Category-aware recommendations
- Any backend Photoroom service
- PHOTOROOM_API_KEY environment variable

All of the above belong to Mode B. Do not add them until the referral layer
is live, tracked, and showing meaningful click-through data.
