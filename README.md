# Kwanzaa Bingo Caller

A self-contained, mobile-friendly web caller app designed to run Kwanzaa Bingo game nights alongside the 25 illustrated printable player cards ([`kwanzaa_bingo_illustrated_25_cards_corrected.pdf`](kwanzaa_bingo_illustrated_25_cards_corrected.pdf)).

## Features

- **Unbiased Cryptographic Shuffling**: Uses `crypto.getRandomValues` with rejection-sampled Fisher–Yates shuffling for every round.
- **24 Illustrated Kwanzaa Squares + Center Free Space**: Includes artwork, English meanings, Swahili pronunciation guides, and *Habari Gani?* callouts for the Seven Principles (Nguzo Saba).
- **4 Win Patterns**: Supports **5 in a Row**, **Four Corners**, **X-Pattern**, and **Blackout**.
- **Instant Card Verification (Cards #1–25)**: Embedded exact 5×5 grids for all 25 printed cards let the caller tap any player's card number to verify a Bingo and highlight the winning cells.
- **Audio & Voice Caller**: Optional Web Audio chime and Web Speech API read-aloud with a Repeat button.
- **Game Night Log**: Tracks winners, winning card numbers, patterns, and call counts across multiple rounds (persisted in `localStorage`).
- **Zero Dependencies / Offline Ready**: Single self-contained [`index.html`](index.html) file that works offline in any modern browser or via GitHub Pages.

## Running Locally

Open `index.html` directly in any browser on a phone, tablet, or computer—no build step or server required.

## Printable Cards

Print [`kwanzaa_bingo_illustrated_25_cards_corrected.pdf`](kwanzaa_bingo_illustrated_25_cards_corrected.pdf) for all 25 illustrated player cards (Cards 1–25) plus the Caller's Reference Sheet (Page 26).
