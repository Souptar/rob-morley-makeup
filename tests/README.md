# Site tests

Browser tests (Playwright, headless Chromium) for every design.

## Run

    site/tests/run.sh              # everything
    site/tests/run.sh -g "design D"  # extra arguments go to Playwright

It starts a local server on a free port, runs the tests, stops the server and exits
non-zero if anything fails. Run it from any directory. Playwright is installed once
into `rob-lane/.test-env` (outside `site/`, so it is never published).

- `d-enquiry.spec.js`: the enquiry form, Send to Rob, Copy & open Instagram. Runs for design D and
  every other design with a `#wa-send` button, which must follow D's markup contract.
- `generic.spec.js`: every design at 390px and 1280px (no console errors, no overflow,
  labels, Instagram spelling, no emails). Known failures in other designs are listed in
  `EXPECTED_FAILURES` with the reason.

Tests never reach the real enquiry endpoint: `fixtures.js` fulfils `tunes.jamesjoy.ie`
with a fake response. Keep it that way, because the real one messages a real person.

## Rule

Every new site feature starts with a failing test. Write the test, run it, see it fail
for the right reason, then build the feature until it passes.
