# Rider's Story | Local customer website review

[Open the local site](http://localhost:3120/) · [All captures](redesign-review/v2/)

## Comparison

| Viewport | Before | Local redesign | Public reference |
|---|---|---|---|
| 1920px | [before](redesign-review/v2/before1920.jpg) | [after](redesign-review/v2/after1920.jpg) | [reference](redesign-review/v2/reference1920.jpg) |
| 1440px | [before](redesign-review/v2/before1440.jpg) | [after](redesign-review/v2/after1440.jpg) | [reference](redesign-review/v2/reference1440.jpg) |
| 1366px | [before](redesign-review/v2/before1366.jpg) | [after](redesign-review/v2/after1366.jpg) | [reference](redesign-review/v2/reference1366.jpg) |
| 1280px | [before](redesign-review/v2/before1280.jpg) | [after](redesign-review/v2/after1280.jpg) | [reference](redesign-review/v2/reference1280.jpg) |
| 768px | [before](redesign-review/v2/before768.jpg) | [after](redesign-review/v2/after768.jpg) | [reference](redesign-review/v2/reference768.jpg) |
| 430px | [before](redesign-review/v2/before430.jpg) | [after](redesign-review/v2/after430.jpg) | [reference](redesign-review/v2/reference430.jpg) |
| 390px | [before](redesign-review/v2/before390.jpg) | [after](redesign-review/v2/after390.jpg) | [reference](redesign-review/v2/reference390.jpg) |
| 375px | [before](redesign-review/v2/before375.jpg) | [after](redesign-review/v2/after375.jpg) | [reference](redesign-review/v2/reference375.jpg) |

The previous full-width vehicle image and oversized left-aligned headline dominated the first screen. The [Zoomcar homepage](https://www.zoomcar.com/) showed a centered two-line headline, angled travel photographs, overlapping search controls, compact car filters and a dark footer. At 1440px its heading was 48px and its search action was 176 by 52px. The new layout uses a 48px desktop headline, 52px search action, 1200px content limit, white desktop navigation and a 60px green mobile header. Photography, copy, inventory and pickup types belong to Rider's Story.

A promotion obscured the reference mobile view. Reference date and city controls did not expose complete selectors in the captures. Separate results, authenticated booking, host, login and account flows were not verified on Zoomcar. Local search stays visible on mobile. Three pickup options replace unrelated rental products. The existing fleet grid, quote requests and account workflow remain. No reference assets are served by the application.

## Implementation and visual review

- app/store.tsx updates the header and homepage with a Gujarat photo strip and city, airport and railway selection.
- app/pickers.tsx adds grouped pickup options with a searchable all-locations view. Selection still updates the original trip.
- app/journey.css updates customer navigation, buttons, forms, cards, filters, dates, dialogs, account panels, typography, responsive grids and footer. Inter and Plus Jakarta Sans remain in use. Green actions, neutral backgrounds and restrained borders replace the oversized hero treatment.

Pass one compared the search layout with the reference. Pass two corrected logo contrast, the car crop, heading proportions, field alignment and secondary action contrast. Pass three compared [reference discovery](redesign-review/v2/ref-discover.jpg) with [local discovery](redesign-review/v2/discovery-1440.jpg), refined category buttons and darkened the [footer](redesign-review/v2/footer-1440.jpg).

Shared styles cover Home, fleet search, vehicle details, booking, login, signup, OTP, account dashboard, booking history, saved cars, profile, support, hosting, About, Contact, blog and articles, legal pages and city, airport and railway landing pages. Representative captures follow.

| Screen | Desktop | Tablet | Phone |
|---|---|---|---|
| cities | [1440](redesign-review/v2/cities-1440.jpg) | [768](redesign-review/v2/cities-768.jpg) | [390](redesign-review/v2/cities-390.jpg) |
| calendar | [1440](redesign-review/v2/calendar-1440.jpg) | [768](redesign-review/v2/calendar-768.jpg) | [390](redesign-review/v2/calendar-390.jpg) |
| fleet | [1440](redesign-review/v2/fleet-1440.jpg) | [768](redesign-review/v2/fleet-768.jpg) | [390](redesign-review/v2/fleet-390.jpg) |
| filters | [1440](redesign-review/v2/filters-1440.jpg) | [768](redesign-review/v2/filters-768.jpg) | [390](redesign-review/v2/filters-390.jpg) |
| details | [1440](redesign-review/v2/details-1440.jpg) | [768](redesign-review/v2/details-768.jpg) | [390](redesign-review/v2/details-390.jpg) |
| auth | [1440](redesign-review/v2/auth-1440.jpg) | [768](redesign-review/v2/auth-768.jpg) | [390](redesign-review/v2/auth-390.jpg) |
| signup | [1440](redesign-review/v2/signup-1440.jpg) | [768](redesign-review/v2/signup-768.jpg) | [390](redesign-review/v2/signup-390.jpg) |
| otp | [1440](redesign-review/v2/otp-1440.jpg) | [768](redesign-review/v2/otp-768.jpg) | [390](redesign-review/v2/otp-390.jpg) |
| summary | [1440](redesign-review/v2/summary-1440.jpg) | [768](redesign-review/v2/summary-768.jpg) | [390](redesign-review/v2/summary-390.jpg) |
| account | [1440](redesign-review/v2/account-1440.jpg) | [768](redesign-review/v2/account-768.jpg) | [390](redesign-review/v2/account-390.jpg) |
| location | [1440](redesign-review/v2/location-1440.jpg) | [768](redesign-review/v2/location-768.jpg) | [390](redesign-review/v2/location-390.jpg) |
| host | [1440](redesign-review/v2/host-1440.jpg) | [768](redesign-review/v2/host-768.jpg) | [390](redesign-review/v2/host-390.jpg) |
| contact | [1440](redesign-review/v2/contact-1440.jpg) | [768](redesign-review/v2/contact-768.jpg) | [390](redesign-review/v2/contact-390.jpg) |
| about | [1440](redesign-review/v2/about-1440.jpg) | [768](redesign-review/v2/about-768.jpg) | [390](redesign-review/v2/about-390.jpg) |
| blogs | [1440](redesign-review/v2/blogs-1440.jpg) | [768](redesign-review/v2/blogs-768.jpg) | [390](redesign-review/v2/blogs-390.jpg) |

## Regression checks

- Production compilation and build-time lint and type checks passed. No separate lint script exists.
- Existing npm test passed route and image checks and both WhatsApp draft formats. No messages were sent.
- City, airport and station selection passed at 320, 768 and 1440px. Surat Airport, pickup time, return time and two-day duration carried through to results.
- Synthetic CRM and portal tests passed signup, booking summary, request submission, history, profile, staff isolation, role switching and logout. Simulated signup conflicts passed.
- Mock SMTP tests passed rejection, resend, retry, expiry, invalid code, replay and role checks. Google sign-in opened and invalid tokens were rejected. No real Gmail delivery, completed Google sign-in, password recovery email or production transaction was tested.
- Seven routes showed no page-level horizontal overflow across 27 widths from 320 to 3840px. Final discovery and footer checks passed at 320, 390, 768 and 1440px. Physical devices, screen-reader testing and field INP remain unverified.

Comparison with the local pre-redesign app snapshot found only the three frontend files listed above changed. No changes to the stack, dependencies, backend, APIs, database, schema, authentication, Gmail OTP, session handling, permissions, CRM, admin dashboard, analytics, SEO infrastructure, environment files or Render configuration. No deployment or GitHub push. Review artifacts and local QA scripts are separate from the application.

## Local Lighthouse measurements

[Measured homepage data](redesign-review/v2/lab.json) from Lighthouse 12.8.2 on the local production build.

| Device | Performance | Accessibility | Best practices | SEO | LCP | CLS | Blocking time |
|---|---|---|---|---|---|---|---|
| Desktop | 99 | 100 | 100 | 100 | 0.89 s | 0.0017 | 0 ms |
| Mobile | 94 | 100 | 100 | 100 | 3.12 s | 0 | 45.5 ms |

Mobile LCP exceeded the 2.5-second goal. The automated homepage audit found no scored accessibility failures. These results do not establish site-wide compliance.
