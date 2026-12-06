# How the site is built and published

The site is plain static HTML on GitHub Pages. Each design lives in its own folder (`a/`, `b/`, `c/`, `d/` ...) with one `index.html`. All media is shared in `/media` (see LIBRARY.md). Each design folder also has `design.json`: `{"title": "Rob Morley <Name>", "blurb": "one plain sentence on the idea"}`. The front page (`/index.html`) is generated from those files by Monty's code: never edit it.

## Page rules
- A full HTML document: `<!doctype html>`, `<html lang="en-IE">`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `<meta name="robots" content="noindex, nofollow">` (it's a draft), a short `<title>`.
- Self-contained: CSS and JS inline in the page. Fonts only from Google Fonts with fallback stacks. No other remote scripts, images, iframes, embeds, trackers or analytics.
- Media only from `../media/...`. Never hotlink Instagram. Check each path exists in LIBRARY.md.
- Video: `<video muted playsinline loop autoplay preload="metadata" poster="...">`. Background video sits behind text with a scrim so text stays readable (contrast 4.5:1). Respect `prefers-reduced-motion` (show the poster, no autoplay). Pause offscreen videos with IntersectionObserver.
- Works at 390px phone width with no sideways page scroll; 16px minimum side gutter with safe-area insets. Sideways galleries use native scroll-snap with Prev/Next buttons.
- Complete at rest: nothing hidden waiting for scroll animation. Visible keyboard focus. Every form control has an id and a label.
- Links to other sites: `target="_blank" rel="noopener"`.
- localStorage only for conveniences, wrapped in try/catch.

## Content rules
- Never invent prices, reviews, testimonials, client names, phone numbers, email addresses or credentials. Prices say "Price on enquiry" until Rob gives real ones. Only use credits in BRIEF.md or that Rob states himself (FEEDBACK.md).
- Never publish Rob's phone number or any email address.
- Booking: use design D's booking section (#enquire) as the contract: same steps, ids, names, classes, button labels and status messages, restyled to the design. Fields: service, date, time of day, number of faces, name, Instagram handle (optional), phone or email, where, notes. The last step builds the enquiry text and offers "Send to Rob" (the main button: POSTs to https://tunes.jamesjoy.ie/rob-enquiry, which reaches Rob straight away) and "Copy & open Instagram" (secondary, https://ig.me/m/makeupartist_robmorley). Never mention WhatsApp on the page. tests/d-enquiry.spec.js checks every design that has a #wa-send button.
- Copy: warm, short sentences, Irish/UK spelling (colour, enquiry), written for a woman in Cork booking her wedding or a night out. No em-dash asides.

## Taste
- Rob's own direction: clean, minimal, easy to navigate, a colour story built from foundation shades. Feedback on the first designs (2 December 2026): more muted, more luxury (the first round looked "semi cheap" to him), video as background imagery instead of flat colour blocks, italic and whimsical type, keep the category sections, and soften image edges so images blend into the page.
- Avoid generic template looks: cream + terracotta + serif, near-black + neon accent, purple gradients, emoji markers, everything centred, rounded corners on everything.
