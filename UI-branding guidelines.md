# Vixu — Tool UI & Cursor AI implementation prompts

This document describes the **Vixu tool UI** visual language for **Vixu** (product URL → marketing visuals). Use it as the single source of truth for colours, type, and interaction patterns when extending the app.

## Implementation in this repo (current)

| Area | Where it lives |
|------|----------------|
| Product name | **Vixu** — metadata title, shell logo, marketing header, login copy |
| Colour tokens (hex in Tailwind `@theme`) | `src/app/globals.css` |
| Extra CSS variables (surfaces, shadows) | `src/styles/tokens.css` |
| Fonts (`next/font/google`) | `src/app/layout.tsx` — **Plus Jakarta Sans** only (body, UI, and marketing headings) |
| Brand heading utility | `src/app/globals.css` — `.font-heading` (same family, tighter letter-spacing) |
| App shell | `src/components/layout/app-shell.tsx` |
| Theme | Light tool UI by default (no `dark` class on `<html>`) |

**Typography note:** Long-form prompts below may mention a display serif (Boska / Cormorant) for narrative consistency. The shipped app uses **Plus Jakarta Sans** for everything. To swap typefaces, change the font import in `src/app/layout.tsx` and the `--font-sans` entry in `globals.css` `@theme inline`.

---

## Design System Reference

Before running any prompt, pin this reference in your Cursor context.

### Core tokens (authoritative)

```
Page background:     #f3f3f3
Ink (text / chrome): #282622

Soft surface A:      #e9eeea   (muted fills, secondary rows)
Soft surface B:      #ebeeea   (cards / panels)

Brand / primary:     #eefa94   (main CTAs, default buttons, badges, focus ring, charts, sidebar chrome)
Neutral secondary: #ffffff   (outline / secondary buttons: white fill, ink label, border + soft shadow)

Popover / crisp UI:  #ffffff   (menus when a flat white reads cleaner than sage)

Borders / dividers:  #d4dcd6   (tune only in @theme / tokens — keep derived from palette)

Text muted:          #5c665f
Text faint:          #8a9590

Error:               #dc2626
Success:             #16a34a
Warning:             #ca8a04

Typeface:            Plus Jakarta Sans — body, UI, and headings

Radius:              generous steps in @theme (~10px–24px)

Shadow sm–lg:        soft lift, rgba(40, 38, 34, …)

Transition:         150ms cubic-bezier(0.16, 1, 0.3, 1)
```

**shadcn mapping:** `--color-background` → `#f3f3f3`; `--color-foreground` → `#282622`; `--color-card` → `#ebeeea`; `--color-muted` → `#e9eeea`; `--color-primary` and `--color-accent` → **`#eefa94`** (brand); `--color-primary-foreground` / `--color-accent-foreground` → `#282622`; `--color-secondary` → **`#ffffff`** (neutral pills); `--color-ring` → `#eefa94` (with ink outline in global `:focus-visible` for contrast).

---

## Prompt 1 — Design system and global styles

Run this first. Everything else builds on top of it.

```text
Create the complete design system for a SaaS app called Vixu.

The aesthetic is **Vixu tool UI** — a light, calm creative-tool look: sage-tinted
surfaces (#e9eeea / #ebeeea), page canvas #f3f3f3, ink #282622 for type and chrome,
and **#eefa94 as the main brand colour** (primary buttons, badges, rings, charts,
sidebar highlights). **White #ffffff** is reserved for neutral / secondary actions
(outline or secondary variant). Generous radius and soft shadows (ink-tinted
rgba(40, 38, 34, …)), not heavy black drops.

Create the following files:

1. src/styles/tokens.css
   Include all CSS custom properties for:
   - Colour tokens aligned to: #f3f3f3, #282622, #e9eeea, #ebeeea, #eefa94, #ffffff
   - Spacing tokens (4px base unit, --space-1 through --space-32)
   - Typography tokens (fluid clamp() scale, --text-xs through --text-xl only)
   - Radius tokens (generous; match @theme in globals.css)
   - Shadow tokens (soft, ink-tinted for light UI)
   - Transition token (150ms cubic-bezier(0.16,1,0.3,1))

   Exact values to use (names may vary; semantics must match):
   --color-bg: #f3f3f3
   --color-surface: #ebeeea
   --color-surface-2: #e9eeea
   --color-surface-hover: #e9eeea
   --color-divider / --color-border: #d4dcd6 (or equivalent)
   --color-text: #282622
   --color-text-muted: #5c665f
   --color-text-faint: #8a9590
   --color-text-inverse: #f3f3f3
   --color-accent-butter / --color-primary / --color-accent in @theme: #eefa94
   --color-secondary (neutral button): #ffffff
   --color-primary-hover: color-mix(in srgb, #eefa94 88%, #282622 12%)
   --color-primary-active: color-mix(in srgb, #eefa94 78%, #282622 22%)
   --color-primary-highlight: color-mix(in srgb, #eefa94 ~58%, transparent)
   --color-error: #dc2626
   --color-success: #16a34a
   --color-warning: #ca8a04

2. src/styles/base.css (optional if folded into globals)
   Reset + body on --color-bg, strong selection tint from #eefa94, :focus-visible ink outline + soft brand halo.

3. src/styles/typography.css (optional)
   Plus Jakarta Sans as --font-sans; tabular-nums on numerics.

4. src/styles/components.css (optional if using shadcn primitives)
   Buttons: default = #eefa94 + ink text; secondary / outline = white #ffffff + border; ghost hovers can use light #eefa94 wash.

5. src/app/layout.tsx + src/app/globals.css
   - next/font/google: Plus Jakarta Sans
   - Tailwind @theme inline in globals.css mirroring shadcn semantic colours above
   - Light theme on <html> (no forced dark class)
   - Proper meta tags and viewport

Return all files with complete code. No placeholders.
```

---

## Prompt 2 — App shell layout

```text
Build the main app shell for Vixu using the Vixu tool UI design system.

Requirements:

Sidebar (src/components/layout/Sidebar.tsx):
- Fixed left sidebar, 220px wide on desktop, collapses to 48px icon-only on tablet
- Background: --color-surface with a right border using --color-divider
- Logo at top: inline SVG mark (abstract U-arrow shape) + "Vixu" in Cormorant 16px, accent colour
- Nav sections: Main (Dashboard, Projects), Workspace (Brand Kit, Members), Account (Settings, Billing)
- Nav items: 36px height, 14px Plus Jakarta Sans, muted text, 4px radius hover with --color-surface-hover
- Active item: accent text, --color-primary-highlight background
- Icon + label layout using Lucide icons (folder, layout-grid, palette, users, settings, credit-card)
- Collapse toggle button at bottom of sidebar
- No nested dropdowns in MVP

Top bar (src/components/layout/TopBar.tsx):
- 52px tall, full width minus sidebar, --color-surface background, bottom border using --color-divider
- Left: breadcrumb in muted 13px Plus Jakarta Sans
- Right: notification bell icon, avatar circle with user initials, workspace switcher dropdown

App layout (src/app/(app)/layout.tsx):
- Sidebar + TopBar + main content area
- Main area: --color-bg background, overflow-y-auto, padding var(--space-6)
- Responsive: sidebar collapses at 1024px, hidden at 768px with hamburger

All components must:
- Use TypeScript with proper prop types
- Use CSS custom properties from tokens.css — no hardcoded hex values
- Use Lucide React for all icons
- Be fully keyboard accessible
- Include loading skeleton variants
```

---

## Prompt 3 — Dashboard page

```text
Build the Dashboard page for Vixu (src/app/(app)/dashboard/page.tsx).

Vixu tool UI aesthetic: light sage surfaces, ink type, accent #eefa94 used sparingly,
Plus Jakarta Sans for the page title and body (Cormorant optional if you add a display font later).

Requirements:

Page header:
- H1 "Projects" in Cormorant --text-xl, --color-text
- Subtitle "Your recent generations" in Plus Jakarta Sans --text-sm, --color-text-muted
- "New project" button (btn-primary) pinned to the right

Stats row (3 KPI cards):
- Total Projects, Assets Generated, Exports This Month
- Each card: --color-surface background, thin --color-border border, 8px radius
- Number in Cormorant --text-xl with tabular-nums, accent colour for the number
- Label below in Plus Jakarta Sans --text-xs muted

Projects grid:
- 3-column responsive grid (2 at 1024px, 1 at 768px)
- Each project card:
  - --color-surface background, --color-border border, 8px radius
  - Hover: border transitions to accent at 0.3 opacity, shadow-md lifts
  - Top area: 160px thumbnail — mosaic of up to 4 generated asset thumbnails, --color-surface-2 placeholder with a grid icon if empty
  - Body: product title in Plus Jakarta Sans 14px medium, source domain in 12px muted
  - Footer: status badge, creation date, asset count, 3-dot menu
- Status badges: "Ready" (success colour), "Generating" (accent, pulsing dot), "Failed" (error colour)

Empty state (no projects yet):
- Centred illustration: large accent U-arrow SVG icon
- Heading "No projects yet" in Cormorant --text-xl
- Body "Paste a product URL to generate your first marketing visuals" in muted
- "New project" btn-primary

Loading state:
- Shimmer skeleton cards matching the card layout exactly
- Shimmer uses --color-surface-hover at 50% and --color-surface-2 at 100% cycling

Use mock data for now. Mark API calls with TODO comments.
Return complete code for the page and any sub-components it needs.
```

---

## Prompt 4 — New project form

```text
Build the new project page for Vixu.
Route: src/app/(app)/projects/new/page.tsx

Vixu tool UI aesthetic throughout.

The page is a single focused form — no sidebar distractions.
It should feel like a premium command input, not a generic form.

Layout:
- Centred card, max-width 640px, --color-surface background, 8px radius, shadow-lg
- Cormorant heading "Start from a product URL" at --text-xl
- Muted subheading "We'll scrape the page, extract the product data, and generate marketing visuals."

Form fields (in order):

1. URL input
   - Full-width .input with a chain-link Lucide icon on the left
   - Placeholder: "https://yourstore.com/products/..."
   - Real-time URL validation with Zod (show error inline, not toast)
   - On valid URL: show a small green checkmark icon on the right

2. Output types (multi-select chip group)
   - Label: "What do you need?"
   - Options: "Ad Creatives", "Social Posts", "Listing Images"
   - Each chip: pill shape, --color-surface-2 background, --color-border border, 13px Plus Jakarta Sans
   - Selected: accent background, inverse text, no border
   - At least one must be selected

3. Platforms (multi-select chip group)
   - Label: "Platforms"
   - Options: Instagram, Facebook, TikTok, Amazon, Shopify, Pinterest
   - Same chip style as above

4. Brand tone (single select, styled radio group)
   - Label: "Brand tone"
   - Options: Minimal, Premium, Playful, Bold, Luxury, Clean
   - Each option is a small card: 2-column grid
   - Selected: accent left border (2px), --color-primary-highlight background
   - Unselected: --color-surface-2, muted text

5. Brand kit (optional)
   - Simple select dropdown listing saved brand kits
   - "None" as default option
   - "+ Create brand kit" link in muted text below

Submit button:
- Full-width btn-primary "Generate visuals →"
- Disabled until URL is valid and at least one output type is selected
- Loading state: accent spinner replacing arrow icon, text "Scraping product page…"

After submit:
- Call a server action to create the project and kick off the scrape job
- Redirect to /projects/[id] with a toast "Project created — scraping your product page"

Validation:
- Use react-hook-form + Zod
- All validation messages appear inline below the relevant field
- No full-page error states

Return complete code including the server action, Zod schema, and all sub-components.
```

---

## Prompt 5 — Project detail and pipeline status

```text
Build the project detail page for Vixu.
Route: src/app/(app)/projects/[pid]/page.tsx

This is the hub page showing the full pipeline status for one project.
Vixu tool UI aesthetic.

Top section — project header:
- Product title in Cormorant --text-xl
- Source URL in --text-xs muted with an external link icon
- Status badge (large version) showing current pipeline stage
- Row of action buttons: "View assets", "Export", "Duplicate", "Delete"

Pipeline progress tracker:
- Horizontal stepper with 5 steps: Scrape → Extract → Angles → Generate → Done
- Each step: circle icon + label
- Completed steps: accent filled circle with checkmark
- Current step: accent pulsing ring animation
- Pending steps: --color-border circle, muted text
- Failed step: error red circle with X icon

Four content panels below the stepper (shown/hidden based on status):

Panel 1 — Product snapshot (visible once extraction is done):
- Left column: hero product image, gallery thumbnails (up to 6)
- Right column: extracted product JSON displayed as readable key-value pairs
  (product name, price, category, key features as chips, benefits as chips)
- "Re-extract" button in ghost style
- "Edit manually" expands a textarea with the raw JSON

Panel 2 — Marketing angles (visible once angles are generated):
- Grid of angle cards (2 columns)
- Each card: angle name in Plus Jakarta Sans 14px medium, hook in 13px, audience tag, channel chips
- Selected angles: accent top border (2px), --color-primary-highlight tint
- "Regenerate angles" ghost button
- "Generate visuals →" primary button (disabled until ≥1 angle selected)

Panel 3 — Generation queue (visible once generation is queued):
- List of generation jobs grouped by angle
- Each row: concept name, format type, aspect ratio badge, status chip, progress bar
- Completed rows: small asset thumbnail preview on the right
- "View all assets" link when all jobs are done

Panel 4 — Quick asset preview (visible once any assets exist):
- Horizontal scroll strip of the top 6 assets by QA score
- Each: aspect-ratio-correct thumbnail, hover shows headline overlay
- "Open studio" button

Polling behaviour:
- While status is scraping/extracting/generating, poll /api/projects/[pid] every 3 seconds
- Stop polling when status is "done" or "failed"
- Use React state, not SWR or React Query (keep dependencies minimal for MVP)

Return complete code. Use TODO comments for real API calls.
```

---

## Prompt 6 — Editing studio

```text
Build the editing studio page for Vixu.
Route: src/app/(app)/projects/[pid]/studio/page.tsx

This is the most important screen — where users review, tweak, and approve assets.
It must feel like a focused, professional creative workspace.

Layout (two-panel, no top navigation):
- Left panel (320px fixed): control rail
- Right panel (fills remaining width): canvas / preview area
- A thin divider between them using --color-divider
- Full viewport height, no scroll outside the panels

Left panel — control rail:
- Section: "Assets" — vertical list of generated asset cards
  Each: small thumbnail, concept name in 12px, aspect ratio badge, selected state
  Selected item: accent left border (2px), --color-primary-highlight background
- Section: "Format" — aspect ratio switcher (1:1, 4:5, 9:16, 16:9 buttons)
  Active: accent background, inverse text; Inactive: ghost style
- Section: "Edit copy" — three inputs:
  - Headline (single line, max 60 chars, character counter)
  - Subheadline (single line, max 90 chars)
  - CTA label (single line, max 20 chars)
  All pre-populated from the selected asset's data
- Section: "Options" — three toggles:
  - Show badge
  - Show CTA chip
  - Show logo (only if brand kit has a logo)
- Button row: "Regenerate image" (ghost), "Save changes" (primary accent)

Right panel — canvas:
- Centred preview of the selected asset at actual aspect ratio
- Max preview size: fit within available space with padding
- Thick checkerboard background pattern behind the image to show transparency
- Asset image fills the preview exactly
- Below the image: download button (PNG), copy prompt button (icon), QA score chip

Top bar above the two-panel layout:
- Back link "← Projects / [Product Name]"
- "Export selected" button (primary accent) — disabled until ≥1 asset is selected
- Select-all checkbox

Keyboard shortcuts:
- Arrow keys: navigate between assets
- R: trigger regenerate
- S: save changes
- E: open export

Return complete TypeScript code with mock asset data.
Use TODO comments for API calls.
Include keyboard shortcut listener hook as a separate file.
```

---

## Prompt 7 — Export page

```text
Build the export page for Vixu.
Route: src/app/(app)/projects/[pid]/export/page.tsx

Vixu tool UI aesthetic. This page should feel like the satisfying final step
— professional, clear, and rewarding.

Layout:
- Page title "Export assets" in Cormorant --text-xl
- Subtitle showing project name and total asset count in muted text

Asset selection grid:
- 4-column grid of asset thumbnails
- Each: aspect-ratio-correct image, hover reveals a checkbox in top-left corner
- Selected state: accent border (2px), accent checkmark badge in corner
- Group filter tabs above the grid: "All", "Ads", "Social", "Listings"
- Sort options: "Best score", "Newest", "By angle"

Export options panel (right sidebar, 280px):
- Section "Format":
  - PNG (default, selected)
  - JPG with quality slider (80–100)
- Section "Naming convention":
  - Custom prefix input
  - Checkbox: "Include angle name"
  - Checkbox: "Include aspect ratio"
  - Preview: shows a sample filename like "mybrand_premium-feel_1x1.png"
- Section "Bundle":
  - "Download ZIP" primary accent button
  - Shows file count and estimated size before download
  - "Copy to clipboard" for single selected assets

Download state:
- "Download ZIP" button transitions to: accent spinner → "Preparing…" → "Download ready" → triggers file save
- Progress bar during ZIP creation

Success state:
- Full-width success banner: accent background, inverse text, checkmark icon
- "Download again", "Back to project", "Start new project" links

Return complete code with mock asset data.
Mark the ZIP generation call with a TODO.
```

---

## Prompt 8 — Brand kit settings

```text
Build the brand kit settings page for Vixu.
Route: src/app/(app)/workspace/[wid]/brand/[bid]/page.tsx

Vixu tool UI aesthetic.

Page structure:
- Page title "Brand Kit" in Cormorant --text-xl, with the kit name editable inline (click to edit)
- Autosave indicator top-right: "Saved" in muted green, "Saving…" in accent, "Unsaved changes" in accent

Form sections (use card panels with --color-surface and --color-border):

Section 1 — Identity:
- Brand name: .input full width
- Brand tone: same styled radio group from the new project form
- Notes/guidelines: textarea, 4 rows, same muted .input styling (sage / ink tokens)

Section 2 — Logo:
- Upload zone: dashed --color-border border, 8px radius, centered icon + "Drop logo here or click to upload"
- Accepted: SVG, PNG (transparent recommended)
- After upload: show logo preview on ink (#282622) background + on page background (#f3f3f3) side by side
- Remove button in destructive ghost style

Section 3 — Colours:
- Primary colour: colour swatch + hex input side by side
- Secondary colour: same
- Each swatch: 40px × 40px square, 4px radius, clicking opens a native colour picker
- Below: live preview strip showing the two colours together as a small brand badge

Section 4 — Typography:
- Heading font: text input with a font name preview below it (render "Heading Font" in the entered font name if loaded via Google Fonts)
- Body font: same
- Note below: "These are used in text overlay compositing. Standard web fonts only."

Section 5 — Reference images (optional):
- Grid of uploaded reference images (style guides, mood board)
- Upload zone at the end of the grid
- Each image: 120px thumbnail, remove button on hover

Save behaviour:
- Autosave with 800ms debounce on all inputs
- "Save brand kit" explicit button at bottom for manual save
- Dirty state tracked via react-hook-form formState.isDirty

Return complete code with TypeScript types and server action for saving.
```

---

## Prompt 9 — Micro-interactions and polish pass

Run this after all pages are built.

```text
Polish the Vixu app with Vixu tool UI micro-interactions.

Go through every interactive element across all pages and apply these rules:

Buttons:
- All buttons: transition background/border/shadow using var(--transition-interactive) (150ms)
- .btn-primary on hover: accent brightens to --color-primary-hover
- .btn-primary on active: scale(0.98), --color-primary-active
- .btn-ghost on hover: --color-surface-hover background fades in
- All buttons: no instant state changes — everything transitions

Inputs:
- On focus: border transitions from --color-border to --color-primary (accent) over 150ms
- Error state: border transitions to --color-error, shake animation (3 cycles, 4px horizontal)

Cards:
- Project cards: box-shadow transitions from --shadow-sm to --shadow-md on hover over 200ms
- Border opacity increases on hover using a CSS variable trick
- Transform: none — do not lift cards with translateY (too heavy, use shadow only)

Nav items:
- Background fades in using --color-surface-hover on hover
- Active state text transitions to accent over 100ms

Asset thumbnails in studio:
- Checkbox fades in on hover (opacity 0 → 1, 120ms)
- Selected state: border transitions to accent over 100ms

Pipeline stepper:
- Completed step: fill animation when a step completes (scale 0.5 → 1, 200ms spring)
- Active step: pulsing accent ring using @keyframes pulse-ring

Status badges:
- "Generating" badge: pulsing accent dot using @keyframes pulse (opacity 1 → 0.4 → 1, 1.5s infinite)

Page transitions:
- On route change: content area fades in (opacity 0 → 1, 150ms) using Next.js layout animation
- No slide or scale transitions — only opacity

Numbers/metrics:
- Dashboard KPI numbers: count-up animation when they first come into view
  Use a simple vanilla JS counter with requestAnimationFrame, no library needed

Empty states:
- The accent SVG icon in empty states has a subtle float animation (translateY -6px → 0, 3s ease-in-out infinite)

Respect prefers-reduced-motion:
- Wrap all animations in @media (prefers-reduced-motion: no-preference) blocks
- All transitions remain but durations drop to 1ms for reduce-motion users

Return updated CSS and any new animation files needed.
Do not change any existing layout, spacing, or colour decisions.
Polish only — no redesigns.
```

---

## Prompt 10 — Accessibility and QA audit

Run this last before beta.

```text
Perform a full accessibility and QA audit of the Vixu app.

Check every page and component for the following and fix all issues found:

Semantic HTML:
- Every page has exactly one <h1>
- Heading levels are sequential (no skipping from h1 to h3)
- Nav uses <nav> with aria-label
- Main content wrapped in <main>
- Sidebar wrapped in <aside> with aria-label="Sidebar navigation"
- All lists use <ul>/<ol> with <li>
- No <div> where a semantic element would be correct

Keyboard navigation:
- Every interactive element is reachable via Tab
- Focus order is logical (top-left to bottom-right)
- All dropdowns and modals can be dismissed with Escape
- The editing studio keyboard shortcuts (arrow keys, R, S, E) do not interfere with input fields

Focus indicators:
- :focus-visible outline is visible on every interactive element
- Ink (#282622) 2px outline with 3px offset on all buttons, inputs, and links
- No element has outline: none without a replacement

Icon buttons:
- Every icon-only button has aria-label
- Every icon-only button has a tooltip on hover showing the label
- The collapse sidebar toggle, notification bell, avatar, and 3-dot menus all have aria-labels

Form accessibility:
- Every input has an associated <label> (not just placeholder)
- Error messages use aria-describedby linking input to error
- Required fields are marked with aria-required="true"
- The chip/radio groups use role="group" and aria-labelledby

Colour contrast:
- Verify --color-text (#282622) on --color-bg (#f3f3f3): must be ≥ 4.5:1
- Verify --color-text-muted (#5c665f) on --color-surface (#ebeeea): must be ≥ 4.5:1
- Verify --color-primary-foreground (#282622) on --color-primary (#eefa94): must be ≥ 4.5:1
- Verify ink text on --color-accent (#eefa94) and on --color-primary-highlight (mixed accent)
- Fix any combination that fails

Touch targets:
- All buttons, nav items, and links: minimum 44x44px tap area
- Add padding where the visual size is smaller than 44px

Images:
- Every <img> has alt text
- Decorative images: alt=""
- Asset thumbnails: alt describes the concept name and format

Loading states:
- Every data-loading area has a skeleton or spinner
- No area shows blank space during loading

Return a list of every issue found and the fixed code for each one.
```

---

## Suggested Cursor workflow

Use this order when running the prompts in Cursor:

1. Open a fresh Next.js 15 project (e.g. `npx create-next-app@latest vixu --typescript --tailwind --app --src-dir`) or continue in this repo
2. Run **Prompt 1** to establish the design system — commit this before moving on
3. Run **Prompt 2** to get the app shell — verify it looks right in the browser
4. Run **Prompt 3** (Dashboard) and **Prompt 4** (New Project) together in one session
5. Run **Prompt 5** (Project detail) — this is the most complex, give it a fresh context window
6. Run **Prompt 6** (Studio) — also needs its own context window
7. Run **Prompt 7** (Export) and **Prompt 8** (Brand kit) together
8. Run **Prompt 9** (Polish) across the whole codebase once all pages are done
9. Run **Prompt 10** (Accessibility audit) last

### Tips for better Cursor output

- Always paste the token reference table at the top of this document into the Cursor context before each session
- If a prompt produces a component that uses hardcoded hex colours, follow up with: "Replace all hardcoded colours with CSS custom properties from tokens.css"
- For long pages, run Cursor in Agent mode with the instruction: "Do not truncate any file — return the complete file every time"
- Keep each page in its own Cursor session to prevent context drift
- After each prompt, run: "Check that no component uses hardcoded hex values, hardcoded font sizes in px, or system fonts as primary fonts"
