import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";

function loadAppLogic(initialStorage = {}) {
  const htmlPath = path.resolve(import.meta.dirname, "../../index.html");
  const html = fs.readFileSync(htmlPath, "utf8");
  const scriptMatch = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(scriptMatch, "index.html must contain an inline <script> block");

  const fullScript = scriptMatch[1];
  const cutoffMarker = "const nextGameModal = document.getElementById";
  const cutoffIdx = fullScript.indexOf(cutoffMarker);
  assert.ok(cutoffIdx > 0, `Could not find logic boundary marker: ${cutoffMarker}`);

  const pureLogicSource = `
${fullScript.slice(0, cutoffIdx)}
globalThis.__EXPORTS__ = {
  TILE_IMAGES,
  PRINTED_CARDS,
  SQUARES,
  SQUARE_BY_ID,
  VALID_TABS,
  PATTERN_LABELS,
  STORAGE_KEY,
  cryptoRandInt,
  createShuffledDeck,
  isValidDeckState,
  loadState,
  saveState,
  evaluateCard,
  getState: () => state
};
`;

  const storageMap = new Map(Object.entries(initialStorage));
  const localStorage = {
    getItem: key => (storageMap.has(key) ? storageMap.get(key) : null),
    setItem: (key, val) => storageMap.set(key, String(val)),
    removeItem: key => storageMap.delete(key)
  };

  const sandbox = {
    window: { crypto: webcrypto },
    localStorage,
    Uint32Array,
    Set,
    Array,
    Object,
    Number,
    Boolean,
    String,
    JSON,
    Math
  };

  vm.createContext(sandbox);
  vm.runInContext(pureLogicSource, sandbox, { filename: "index.html" });
  return { ...sandbox.__EXPORTS__, storageMap };
}

test("embedded SQUARES and TILE_IMAGES are complete and consistent", () => {
  const { SQUARES, TILE_IMAGES } = loadAppLogic();

  assert.equal(SQUARES.length, 24);
  const ids = new Set(SQUARES.map(s => s.id));
  assert.equal(ids.size, 24);

  const principleDays = Array.from(
    SQUARES.filter(s => s.day !== null).map(s => s.day)
  ).sort((a, b) => a - b);
  assert.deepEqual(principleDays, [1, 2, 3, 4, 5, 6, 7]);

  assert.ok(typeof TILE_IMAGES["FREE SPACE"] === "string" && TILE_IMAGES["FREE SPACE"].startsWith("data:image/"));
  for (const sq of SQUARES) {
    assert.ok(
      typeof TILE_IMAGES[sq.id] === "string" && TILE_IMAGES[sq.id].startsWith("data:image/"),
      `Missing data URI tile image for ${sq.id}`
    );
  }
});

test("all 25 PRINTED_CARDS are unique valid 5x5 grids with center FREE SPACE", () => {
  const { PRINTED_CARDS, SQUARES } = loadAppLogic();
  const validSquareIds = new Set(SQUARES.map(s => s.id));

  assert.equal(PRINTED_CARDS.length, 25);

  const cardSignatures = new Set();
  PRINTED_CARDS.forEach((grid, idx) => {
    assert.equal(grid.length, 5, `Card #${idx + 1} must have 5 rows`);
    const seen = new Set();
    for (let r = 0; r < 5; r++) {
      assert.equal(grid[r].length, 5, `Card #${idx + 1} row ${r} must have 5 cols`);
      for (let c = 0; c < 5; c++) {
        const cell = grid[r][c];
        if (r === 2 && c === 2) {
          assert.equal(cell, "FREE SPACE", `Card #${idx + 1} center must be FREE SPACE`);
        } else {
          assert.ok(validSquareIds.has(cell), `Card #${idx + 1} has unknown square "${cell}"`);
          assert.ok(!seen.has(cell), `Card #${idx + 1} has duplicate square "${cell}"`);
          seen.add(cell);
        }
      }
    }
    assert.equal(seen.size, 24, `Card #${idx + 1} must contain all 24 unique squares`);
    cardSignatures.add(JSON.stringify(grid));
  });

  assert.equal(cardSignatures.size, 25, "All 25 printed cards must be distinct");
});

test("cryptoRandInt and createShuffledDeck produce valid unbiased outputs", () => {
  const { cryptoRandInt, createShuffledDeck, SQUARES } = loadAppLogic();

  assert.equal(cryptoRandInt(1), 0);
  for (let i = 0; i < 200; i++) {
    const val = cryptoRandInt(24);
    assert.ok(Number.isInteger(val) && val >= 0 && val < 24);
  }

  const deckA = createShuffledDeck();
  const deckB = createShuffledDeck();
  assert.equal(deckA.length, SQUARES.length);
  assert.equal(new Set(deckA).size, SQUARES.length);
  assert.notDeepEqual(deckA, deckB);
});

test("isValidDeckState accepts valid splits and rejects corrupted state", () => {
  const { isValidDeckState, SQUARES } = loadAppLogic();
  const allIds = SQUARES.map(s => s.id);

  assert.equal(isValidDeckState(allIds, []), true);
  assert.equal(isValidDeckState(allIds.slice(5), allIds.slice(0, 5)), true);
  assert.equal(isValidDeckState([], allIds), true);

  // Reject missing, duplicate, unknown, or non-array inputs
  assert.equal(isValidDeckState(allIds.slice(1), []), false);
  assert.equal(isValidDeckState([...allIds.slice(0, 23), allIds[0]], []), false);
  assert.equal(isValidDeckState([...allIds.slice(0, 23), "NOT_A_SQUARE"], []), false);
  assert.equal(isValidDeckState(null, []), false);
  assert.equal(isValidDeckState(allIds, "bad"), false);
});

test("evaluateCard detects line, corners, x, and blackout patterns accurately", () => {
  const { evaluateCard, PRINTED_CARDS, SQUARES } = loadAppLogic();
  const card0 = PRINTED_CARDS[0];

  // Empty call set never wins
  for (const pattern of ["line", "corners", "x", "blackout"]) {
    const res = evaluateCard(0, new Set(), pattern);
    assert.equal(res.isBingo, false);
    assert.equal(res.winCells.size, 0);
  }

  // Horizontal row through center FREE SPACE only needs 4 called squares
  const midRowCalled = new Set([card0[2][0], card0[2][1], card0[2][3], card0[2][4]]);
  const rowWin = evaluateCard(0, midRowCalled, "line");
  assert.equal(rowWin.isBingo, true);
  assert.equal(rowWin.winCells.size, 5);

  // Diagonal win
  const diagCalled = new Set([card0[0][0], card0[1][1], card0[3][3], card0[4][4]]);
  assert.equal(evaluateCard(0, diagCalled, "line").isBingo, true);

  // Four Corners requires all 4 corners
  const threeCorners = new Set([card0[0][0], card0[0][4], card0[4][0]]);
  assert.equal(evaluateCard(0, threeCorners, "corners").isBingo, false);
  const fourCorners = new Set([card0[0][0], card0[0][4], card0[4][0], card0[4][4]]);
  const cornersWin = evaluateCard(0, fourCorners, "corners");
  assert.equal(cornersWin.isBingo, true);
  assert.equal(cornersWin.winCells.size, 4);

  // X-Pattern requires both diagonals (8 non-free cells + center FREE SPACE)
  const xWithoutOne = new Set([
    card0[0][0], card0[1][1], card0[3][3], card0[4][4],
    card0[0][4], card0[1][3], card0[3][1]
  ]);
  assert.equal(evaluateCard(0, xWithoutOne, "x").isBingo, false);
  const fullX = new Set([...xWithoutOne, card0[4][0]]);
  const xWin = evaluateCard(0, fullX, "x");
  assert.equal(xWin.isBingo, true);
  assert.equal(xWin.winCells.size, 9);

  // Blackout requires all 24 squares
  const all24 = new Set(SQUARES.map(s => s.id));
  const missingOne = new Set(SQUARES.slice(1).map(s => s.id));
  assert.equal(evaluateCard(0, missingOne, "blackout").isBingo, false);
  const blackoutWin = evaluateCard(0, all24, "blackout");
  assert.equal(blackoutWin.isBingo, true);
  assert.equal(blackoutWin.winCells.size, 25);
});

test("loadState sanitizes corrupted localStorage values safely", () => {
  const { STORAGE_KEY, SQUARES } = loadAppLogic();
  const validIds = SQUARES.map(s => s.id);

  const corrupted = {
    gameNumber: -3,
    pattern: "invalid_pattern",
    deck: ["BAD"],
    called: [],
    history: [null, { gameNumber: "bad" }, { gameNumber: 1, winner: "Player 1", calls: 8, pattern: "5 in a Row" }],
    soundOn: "yes",
    voiceOn: true,
    activeTab: "evil_tab",
    selectedCard: 999
  };

  const app = loadAppLogic({ [STORAGE_KEY]: JSON.stringify(corrupted) });
  app.loadState();
  const s = app.getState();

  assert.equal(s.gameNumber, 1);
  assert.equal(s.pattern, "line");
  assert.equal(s.deck.length, validIds.length);
  assert.equal(s.called.length, 0);
  assert.equal(s.history.length, 1);
  assert.equal(s.soundOn, true);
  assert.equal(s.voiceOn, true);
  assert.equal(s.activeTab, "caller");
  assert.equal(s.selectedCard, null);
});
