# Features

These Gherkin features (the table below counts them) describe Scythe from a debater's side: cards and the words in them first, then what Scythe reads in the language, then sources, then organizing and team work. They are the spec the app is built and tested against.

## Two registers

- **The steps are technical.** They name what really happens:
  - spaCy tokens and `char_span(alignment_mode="expand")`
  - span labels and offsets
  - `cards/<n>.md` front matter and the blob sha a save is pinned to
  - the 409 and `theirs`
  - NSDA topic slugs
  An engineer can test against every line.
- **The screens speak debate.** Any text a debater sees, quoted in a `see` / `sees` step, must be plain debate language. The server's checks fail if a quoted on-screen string uses repo, commit, issue, spaCy, sha, API, server, rebase, main, markdown, token or entities.

Technical words still on screen today, and the debate words they become:

| Today on screen | Where | Production copy |
| --- | --- | --- |
| "committing…", "at 1a2b3c4" | the card's label bar (`CardPage.tsx`) | "saving…", and "who changed what" in the card's history |
| "Each change is a commit." | the card's hint (`CardPage.tsx`) | "Every change is saved, with your name, in the card's history." |
| "It's saved as a topic issue in the repo." | the topic picker (`TopicPicker.tsx`) | "It's saved for your team." |
| condensed / "read" mode | a card's views (`CardView.tsx`) | read-aloud |
| md mode | a card's views | plain text |

Already in debate words: "Checking words…" / "Words checked" for spaCy's processing, card and source numbers rather than issue numbers, and "the team's evidence" for the record (each team's own server; nothing is on GitHub).

## Status tags

Each scenario carries exactly one status tag. An outline can tag its Examples tables separately.

| Tag | Meaning | In the test run |
| --- | --- | --- |
| `@built` | Works today, as written. | Must pass. |
| `@partly` | The behavior exists only in part: wrong copy, a known bug, or only on the local API. A `# today:` comment says what happens now. | Must fail. |
| `@missing` | Not built. | Must fail. |

`@partly` and `@missing` scenarios still run, driving the debate-language screen they describe, and are marked as expected failures. When one starts passing, the run reports it as "unexpectedly passed": retag it `@built`.

## `@mvp`: the landing page's promises, and what server checks run

`@mvp` marks the `@built` scenarios that guard a promise the landing page (joegr/scythe-landing) makes: a card is the author's exact words, marks cover whole words, no one's work is overwritten, every card has a resolution, everything prints, members only by invite, the card and source limits, and each step of "How it works". A scenario for a new promise on the landing page gets `@mvp`; a second way to do the same thing doesn't.

Pull request checks run only `@mvp`. Every feature file runs before a release: see *Releases*.

## Releases

Each release publishes the features with it: every `.feature` file, this README and `scythe-features-<tag>.zip` are attached to the GitHub release, with the "Where things stand" table in its notes. A release is cut only after every scenario but `@slow` passes.

Other tags:
- `@signed-in`: the scenario needs a signed-in debater.
- `@phone`: runs only in the phone project, a Pixel 7 in Chrome whose camera sees a printed card (e2e/fixtures/card.mjpeg); every other scenario runs on a desktop browser. It's the web app on a phone, not the iPhone app.
- `@two-debaters`: two browsers on the same card.
- `@slow`: waits on background work or a live article fetch, usually 1–5 minutes.
- `@practice`: debates the practice service (joegr/db8), so it needs a checkout of it beside the server. The rounds are against canned debaters: no model, and nothing sent anywhere. A release's run has it; pull request checks and the live run leave it out.
- `@iphone`: only the iPhone and iPad app does this (joegr/scythe-ios). The browser run leaves it out, and the app's own tests cover it.
- `@ocr`: reads a real picture, so it needs the shared OCR service (joegr/scythe-ocr) as well as a team server. Server checks skip it; the live run against a deployed team runs it, and the OCR service is tested on its own.

## Where things stand

The table is rebuilt on `main` after every merge (`.github/workflows/features-table.yml` runs `node features/table.mjs`), so pull requests leave it alone.

| Feature | Built | Partly | Missing |
| --- | ---: | ---: | ---: |
| `01_cutting_a_card.feature` | 11 | 0 | 0 |
| `02_marking_up_words.feature` | 12 | 0 | 0 |
| `03_tag_and_cite.feature` | 7 | 0 | 0 |
| `04_reading_a_card.feature` | 4 | 0 | 1 |
| `05_signing_in.feature` | 13 | 0 | 0 |
| `06_scythe_reads_the_card.feature` | 5 | 0 | 0 |
| `07_names_places_and_dates.feature` | 3 | 0 | 0 |
| `08_suggested_highlights.feature` | 5 | 0 | 0 |
| `09_opening_an_article_by_link.feature` | 7 | 0 | 0 |
| `10_pasting_an_article.feature` | 6 | 0 | 0 |
| `11_finding_a_copied_passage.feature` | 4 | 0 | 0 |
| `12_the_source_shelf.feature` | 6 | 0 | 0 |
| `13_choosing_the_resolution.feature` | 8 | 0 | 0 |
| `14_files_blocks_and_approval.feature` | 6 | 0 | 0 |
| `15_answering_and_linking_cards.feature` | 7 | 0 | 0 |
| `16_card_history_and_removing.feature` | 5 | 0 | 0 |
| `17_two_debaters_one_card.feature` | 6 | 0 | 0 |
| `18_searching_printing_and_copying.feature` | 12 | 0 | 0 |
| `19_scanning_a_card.feature` | 9 | 1 | 0 |
| `20_writing_a_case.feature` | 12 | 0 | 0 |
| `21_joining_a_team.feature` | 8 | 0 | 0 |
| `22_scanning_a_brief.feature` | 4 | 0 | 0 |
| `23_who_a_card_names.feature` | 8 | 0 | 0 |
| `24_reading_in_your_own_browser.feature` | 8 | 0 | 0 |
| `25_timing_a_round.feature` | 14 | 0 | 1 |
| **All 25** | **190** | **1** | **2** |

## Running them

The server's checks run these features in a browser against a throwaway server of their own. `@partly` and `@missing` scenarios are expected to fail; one that starts passing fails the run until it's retagged `@built`.
