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

This build uses the `/neet/` base path and a phone-plus-passcode sign-in against the separate `neet-prep-joshi` Firebase project. Enable Anonymous Auth, then publish `firestore.rules` in that project only.

`npm run build:neet` splits the Botany question bank by chapter, code-splits JavaScript, and fails if any output file is 150,000 bytes or larger. A library file that is still one module after code-splitting is stored as smaller parts. A small service worker joins those parts again when the browser requests the original script. The Cloudflare upload path used for joshistudies.in stores larger files as empty.
