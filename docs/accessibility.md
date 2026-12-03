# Accessibility

What the frontend does for accessibility, how it was checked, and what is still
open. Target: WCAG 2.1 AA. Issue #8.

## Summary

- **One stylesheet** (`frontend/src/styles/base.css`, imported once in `main.ts`):
  colour, type, spacing and radius tokens; a system font stack at the browser's
  base size (16px by default); one visible focus ring for everything; the
  `.visually-hidden` utility (previously duplicated in two components).
- **Contrast** is measured by a script, not by eye, and enforced by a test that
  reads the colours from `base.css` (see [Contrast](#contrast)).
- **Status is never colour alone.** Each badge shows the status as text. A
  CSS-drawn mark before the text also differs by shape: a hollow ring for
  Pending, a half-filled ring for In Progress and a filled dot for Completed.
- **Priority (#9) is never colour alone either.** The badge always writes out
  the level and score, e.g. "High · 77". Emphasis adds to it without a new hue,
  so it can't be confused with the status colours: High is filled, Medium is
  outlined, Low is plain muted text. Screen readers hear "High priority, score
  77" instead of the visible text with its middle dot. Completed orders show
  "—" with visually hidden "No priority". The score is a rule-based heuristic
  (docs/api.md, Priority).
- **Targets:** buttons and inputs are at least 44×44 CSS px.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, every transition
  and animation is turned off, including the 1px press nudge on buttons.
- **Responsive:** checked at 320, 375, 768 and 1280px. The page never scrolls
  sideways; the table scrolls inside its own focusable region.
- **Structure:** `<html lang="en">`, the title "Production Order Dashboard", one
  `<h1>` in a `<header>` (banner landmark), `<main>`, an `<h2>` for the form
  ("New order") and one for the list ("Orders"), and `<nav aria-label="Pagination">`.
- **Automated checks:** axe-core runs on the whole app in four states in the
  unit tests (see [Automated checks](#automated-checks)).

### Skip link: not added

The page has 4 tab stops before the orders table: three inputs and the Create
button. The header holds no links. Screen reader users can jump by landmark
(banner, main, the two labelled sections, the pagination nav) and by heading. A
skip link would add a tab stop to save three, so it isn't worth it here. If the
header ever gets navigation, add one.

## Contrast

Ratios use the WCAG 2.2 relative-luminance formula
(`frontend/src/styles/contrast.ts`). `contrast.test.ts` reads every colour from
`base.css` and fails if a pair drops below its minimum:
- 4.5:1 for text (all text here is normal size, so the large-text 3:1 rule isn't
  used)
- 3:1 for control borders, status marks and the focus ring (WCAG 1.4.11
  non-text contrast)

To regenerate the list: `cd frontend && npx vitest run src/styles/contrast.test.ts --reporter=verbose`.

| Use | Foreground | Background | Ratio | Needs |
|---|---|---|---|---|
| Body text on panel | `#1b2430` | `#ffffff` | 15.65:1 | 4.5 |
| Body text on page | `#1b2430` | `#f3f5f7` | 14.32:1 | 4.5 |
| Body text on hovered row | `#1b2430` | `#f7f9fb` | 14.83:1 | 4.5 |
| Muted text on panel | `#56616e` | `#ffffff` | 6.30:1 | 4.5 |
| Muted text on page | `#56616e` | `#f3f5f7` | 5.77:1 | 4.5 |
| Table header text | `#56616e` | `#eef1f4` | 5.56:1 | 4.5 |
| App bar title | `#ffffff` | `#16324d` | 13.15:1 | 4.5 |
| App bar sign-in text and button (#14) | `#ffffff` | `#16324d` | 13.15:1 | 4.5 |
| App bar button text, hover (#14) | `#ffffff` | `#0e2236` | 16.14:1 | 4.5 |
| App bar button border (#14) | `#ffffff` | `#16324d` | 13.15:1 | 3 |
| Primary button text | `#ffffff` | `#1f5ea8` | 6.51:1 | 4.5 |
| Primary button text (hover) | `#ffffff` | `#184c88` | 8.65:1 | 4.5 |
| Secondary button text and links | `#1f5ea8` | `#ffffff` | 6.51:1 | 4.5 |
| Secondary button text (hover) | `#184c88` | `#eaf1fa` | 7.60:1 | 4.5 |
| Disabled button text | `#56616e` | `#e7ebef` | 5.26:1 | 4.5 |
| Input and secondary button border | `#7a8592` | `#ffffff` | 3.75:1 | 3 |
| Error alert text | `#8c1c1c` | `#fdeeee` | 8.11:1 | 4.5 |
| Field error text | `#8c1c1c` | `#ffffff` | 9.14:1 | 4.5 |
| Invalid input border | `#c2373a` | `#ffffff` | 5.38:1 | 3 |
| Error alert border | `#c2373a` | `#fdeeee` | 4.78:1 | 3 |
| Pending badge text | `#6a4a00` | `#fcf1d6` | 7.21:1 | 4.5 |
| Pending badge mark and border | `#a87500` | `#fcf1d6` | 3.59:1 | 3 |
| In Progress badge text | `#123f73` | `#e3edf9` | 8.94:1 | 4.5 |
| In Progress badge mark and border | `#1f5ea8` | `#e3edf9` | 5.50:1 | 3 |
| Completed badge text | `#1b5530` | `#e2f1e6` | 7.52:1 | 4.5 |
| Completed badge mark and border | `#2f7a45` | `#e2f1e6` | 4.50:1 | 3 |
| High priority text | `#ffffff` | `#16324d` | 13.15:1 | 4.5 |
| Medium priority text | `#1b2430` | `#ffffff` | 15.65:1 | 4.5 |
| Medium priority border | `#7a8592` | `#ffffff` | 3.75:1 | 3 |
| Low priority text on panel | `#56616e` | `#ffffff` | 6.30:1 | 4.5 |
| Low priority text on hovered row | `#56616e` | `#f7f9fb` | 5.97:1 | 4.5 |
| High priority badge edge on panel | `#16324d` | `#ffffff` | 13.15:1 | 3 |
| Focus ring on panel | `#1f5ea8` | `#ffffff` | 6.51:1 | 3 |
| Focus ring on page | `#1f5ea8` | `#f3f5f7` | 5.96:1 | 3 |
| Focus ring on table header | `#1f5ea8` | `#eef1f4` | 5.74:1 | 3 |
| Focus ring in error alert | `#1f5ea8` | `#fdeeee` | 5.78:1 | 3 |
| Focus ring on app bar (#14) | `#ffffff` | `#16324d` | 13.15:1 | 3 |
| Focus ring on app bar button, hover (#14) | `#ffffff` | `#0e2236` | 16.14:1 | 3 |

Notes:
- **Focus ring:** 3px solid `#1f5ea8` with a 2px offset, so it is drawn on the
  background around the control, not on the control itself. The app bar has
  nothing focusable, so no dark-background ring is needed.
- **Disabled buttons:** WCAG exempts inactive controls, but their text still meets
  4.5:1 here.
- **Decorative lines** (`--color-border`, `#d5dbe2`: panel edges and row dividers)
  aren't needed to identify a control, so they aren't held to 3:1.
- The test was checked to fail: changing the muted text to `#9aa3ad` failed three
  pairs (2.25–2.56:1).

## Responsive widths

Checked in headless Chrome (the installed browser, driven over the DevTools
protocol by a throwaway script; nothing installed) at 320, 375, 768 and 1280px
with the seeded data:

| Width | Page scrolls sideways | Table scrolls in its region | Controls under 44px |
|---|---|---|---|
| 320 | no | yes | 0 |
| 375 | no | yes | 0 |
| 768 | no | yes (the Actions column) | 0 |
| 1280 | no | no (fits) | 0 |

"Page scrolls sideways" means `document.documentElement.scrollWidth` is greater
than its `clientWidth`.

Layout:
- **Form:** stacked below 640px, with a full-width Create button. From 640px it
  uses two columns: name on its own row, then quantity and due date. From
  1024px it is one row, with the button aligned to the inputs.
- **Table:** keeps its columns at every width and scrolls inside
  `.table-scroll`. That region is focusable (`tabindex="0"`), named "Production
  orders" and has a visible border.
- **Pagination:** below 480px the range sits on its own line and the two buttons
  share the row below it.

The first 320px check found the page 731px wide. The table's visually hidden
"No actions" text was positioned against the page instead of the scroll
region. Making the region `position: relative` fixed it.

## Keyboard

**Tab order** (1280px, 6 seeded orders on one page):
1. Product Name, Quantity, Due Date. Chrome's date input has inner stops for day,
   month, year and the calendar button.
2. Create order.
3. "Sort by" (#9), next to the Orders heading.
4. The table region, so the table can be scrolled with the arrow keys.
5. Each row's action buttons, in row order. Completed rows have none.
6. Previous and Next, when enabled.

The list above was checked in Chrome for #8. Step 3 was added in #9 and follows
from the DOM order.

There are no keyboard traps. Tab passed through every stop in order, and after
the last one headless Chrome wrapped back to the first input. Shift+Tab wasn't
checked separately. The status cells have `tabindex="-1"`. They receive focus
from code (see below) but aren't Tab stops.

**Focus ring:** a 3px ring with a 2px offset on every stop, checked in Chrome
with keyboard Tab presses. Chrome's date input didn't show it on its calendar
button: with that part focused, the input matches neither `:focus-visible` nor
`:focus`. Inputs now also get the ring on `:focus-within`.

**Focus after each action:**

| Action | Focus goes to | Why |
|---|---|---|
| Create, invalid (browser-side or server 400) | The first invalid field | Errors are listed under each field and linked with `aria-describedby`. |
| Create, success | Product Name (form cleared) | Ready for the next order; "Order N created" is announced. |
| Create, server error or no connection | Stays on Create order | The button is `aria-disabled` while saving, not `disabled`, so focus isn't dropped. The alert is announced. |
| Status button (Start, Complete, Back to Pending) | That row's status cell | Never the next action button. Completed is final, so a quick second Enter must not complete the order. Tab from the cell reaches the row's first button. |
| Status change rejected (409) and the row left the page | The table region | The row is gone; the region is the nearest stable place. |
| Sort by: choose Due date or Priority | Stays on the select | Page 1 reloads with the new sort. The live region announces "Loaded N of M orders, sorted by priority" (or "by due date"). |
| Next or Previous | Stays on the pressed button | While loading, the buttons are `aria-disabled`, not `disabled`. A second press is ignored. |
| Next to the last page or Previous to the first | The other paging button | The pressed button is now disabled. The other one is next to it, and its action is reversible. The table region would move the user further from what they were doing. |
| Paging with both buttons disabled afterwards (the total shrank) | The table region | No paging button is left. |
| The user moved focus while a page loaded | Left where the user put it | |
| Sign in (app bar, New order panel or the Orders hint) (#14) | Username in the sign-in form | The form opens in the New order panel. |
| Sign in, empty fields | The first empty field | Errors are linked with `aria-describedby`. |
| Sign in, wrong credentials | Username (password cleared) | The alert is announced and linked to both fields. |
| Sign in, success | The "New order" heading | A neutral place, not a button. "Signed in as <name>" is announced. |
| Cancel on the sign-in form | The panel's Sign in button | The button that opened the form is no longer on the page. |
| Sign out | The signed-out message | "Signed out" is announced. |
| A create or status change gets 401 (token expired) | The signed-out message | "Your session has expired. Please sign in again." is announced. The status-cell focus is skipped, because the buttons are gone. |

Every row has a unit test. The create and status-button rows were added in #6;
the paging rows and "stays on Create order" were added in #8. The sign-in rows
were added in #14 and are covered by unit tests only: they haven't been checked
in a browser or with VoiceOver yet.

## Errors and announcements

- **List loading:** a polite live region (`role="status"`) says "Loading
  orders…", then "Loaded N of M orders" or "No orders yet".
- **Errors** use `role="alert"` with a full border and a tinted background. The
  colour isn't the only cue: the alert's text says what went wrong.
- **Connection problems** show "Can't reach the server. Check your connection
  and try again.":
  - when the request fails
  - on 502, 503 and 504, unless the body is our API's error shape
  - on a 500 whose body isn't JSON

  The Vite dev proxy answers an unreachable backend with an empty 502. A JSON 500
  from our API keeps its own message.
- **Empty list:** "No orders yet" plus the hint "Create one with the New order
  form above."

## Automated checks

`frontend/src/a11y.test.ts` runs **axe-core** (devDependency, MPL-2.0, test-only)
on the whole document after mounting the app. It uses the real page's `lang` and
`title` from `index.html`. States covered:
- orders in all three statuses
- empty list
- load error
- the form with all three field errors

Each state must have no serious or critical violations. The orders state must
have no violations of any impact. All pass.

Limits of these checks:
- They run in jsdom, so axe can't check colour contrast (turned off;
  `contrast.test.ts` covers it) or anything that depends on layout.
- axe hasn't been run in a real browser.
- The test was checked to fail: removing the Quantity label's `for` attribute
  produced `label: Form elements must have labels`.

The same file has cheap structure checks:
- `lang` and the title in `index.html`
- one `<h1>`, the two `<h2>`s, and the header, main and nav landmarks
- a visible label for every input
- the table region is focusable and named

`frontend/src/styles/base.test.ts` checks the CSS rules that jsdom can't measure:
- the 16px base size
- the focus ring, including `input:focus-within`
- 44px targets
- the reduced-motion block

## Screen reader (VoiceOver)

Tested on 2026-12-04 with VoiceOver on macOS in Chrome on the
local build. Results:
- Page title and headings are announced; headings navigation works.
- Form fields are announced with their labels; submitting the empty form
  announces the field errors.
- Table cells are read with their column headers.
- Status buttons are announced with the order, e.g. "Start order 4:
  Conveyor drive shaft, button".
- After a status change, the live region announces e.g. "Order 4 is now
  In Progress".
- Priority badges are read as e.g. "High priority, score 77".
- The Sort by control is announced with its label.

No issues found. Not tested: other screen readers (NVDA, JAWS).

## Known gaps

- **A completed order doesn't move when sorted by priority.** Its row updates
  in place (the #6 behaviour) and shows "No priority", but it moves to the end
  only on the next load (paging, changing the sort, or a create). Moving it at
  once would pull the row away from the focused status cell. Start and Back to
  Pending don't change the score.

- **Only VoiceOver has been tested** (#13, no issues found; see
  [Screen reader (VoiceOver)](#screen-reader-voiceover)). Other screen readers
  (NVDA, JAWS) haven't been tested.
- **"Try again" drops focus.** The button sits inside the error alert. When the
  retry succeeds, the alert is removed and focus falls to `<body>`. This was
  out of scope for #8 (no behaviour changes beyond the listed fixes). A fix
  would move focus to the table region or the Orders heading.
- **The submit focus test can't fail in jsdom.** jsdom doesn't blur a button
  when it becomes disabled. What guards against a regression is the test
  asserting `aria-disabled` and never `disabled`.
- **Contrast covers the design tokens only.** Browser-drawn parts aren't
  measured: the date input's text and calendar icon, scrollbars, and the
  selection highlight.
- **Not tested:** Windows forced-colours mode, browser zoom above 100% (the
  320px check is the WCAG reflow width, the same as 400% zoom at 1280px), and
  browsers other than Chrome.
- **Scrolling the table at 768px and below:** the Actions column is off-screen
  until you scroll the region. The cut-off row and the region's border are the
  only cues; there is no "more columns" hint.
