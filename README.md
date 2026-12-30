# NEET Prep

A study desk for NEET preparation built from the attached Botany question bank and Physics handwritten notes.

## What is included

- Botany: 2162 NCERT line-by-line MCQs across 17 chapters, with diagram crops where the source paper uses a figure.
- Physics: 9 handwritten note packs (100 pages) with structured notes, formula sheets, flashcards and a page-by-page viewer of the original scans.
- Ecology: Population Growth (7 handwritten pages) and Population Interactions (6 pages) with structured notes, key facts, flashcards and the original page viewer. The Organisms and Populations MCQ bank has 108 questions with answer keys, explanations and diagram crops.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Joshi Studies

```bash
npm run build:neet
```

This build uses the `/neet/` base path and the same Study Buddy passcode check. A correct Study Buddy passcode does not open NEET Prep unless that sign-in is the granted NEET user. Other signed-in users see a no-access message. NEET progress is stored in the `neetProgress` Firestore collection, separate from Study Buddy's `sessions` data. Add the matches in `firestore.neet.rules` to the existing rules. Do not replace the Study Buddy rules.
