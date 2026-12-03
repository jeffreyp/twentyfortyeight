"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadGame, pressKey, wait, readTiles } = require("./helpers/load-game");

// public/game.js debounces each move behind a 130ms setTimeout (TRANSITION_MS)
// before it finalizes score/spawn/game-over checks. Tests that trigger a move
// wait past that window with a little slack.
const ANIMATION_WAIT_MS = 200;

test("new game starts with two tiles and a zero score", () => {
  const { document } = loadGame();

  assert.equal(document.getElementById("score").textContent, "0");
  assert.equal(readTiles(document).length, 2);
});

test("a move merges equal tiles, updates score and best score, and spawns a new tile", async () => {
  const { document, window } = loadGame();

  // With Math.random() stubbed to 0, the starting board is always two
  // "2" tiles at (0,0) and (0,1); "left" merges them into a "4".
  pressKey(document, "ArrowLeft");
  await wait(ANIMATION_WAIT_MS);

  assert.deepEqual(readTiles(document), [
    { value: 4, row: 0, col: 0 },
    { value: 2, row: 0, col: 1 },
  ]);
  assert.equal(document.getElementById("score").textContent, "4");
  assert.equal(document.getElementById("best-score").textContent, "4");
  assert.equal(window.localStorage.getItem("2048-best-score"), "4");
});

test("a move that cannot shift or merge any tile is a no-op", async () => {
  const { document } = loadGame();

  const before = readTiles(document);
  // Both starting tiles are already in row 0, so "up" can't move anything.
  pressKey(document, "ArrowUp");
  await wait(ANIMATION_WAIT_MS);

  assert.deepEqual(readTiles(document), before);
  assert.equal(document.getElementById("score").textContent, "0");
});

test("New Game resets the board and score after moves have been made", async () => {
  const { document } = loadGame();

  pressKey(document, "ArrowLeft");
  await wait(ANIMATION_WAIT_MS);
  assert.equal(document.getElementById("score").textContent, "4");

  document.getElementById("new-game").click();

  assert.equal(document.getElementById("score").textContent, "0");
  assert.equal(readTiles(document).length, 2);
  assert.ok(!document.getElementById("game-message").classList.contains("active"));
});

test("switching difficulty resizes the grid and starts a fresh board", () => {
  const { document } = loadGame();

  document.querySelector('.difficulty-button[data-difficulty="hard"]').click();

  assert.equal(document.getElementById("grid-background").style.getPropertyValue("--size"), "3");
  assert.equal(document.querySelectorAll("#grid-background .grid-cell").length, 9);
  assert.equal(readTiles(document).length, 2);
  assert.equal(document.getElementById("score").textContent, "0");
  assert.ok(
    document
      .querySelector('.difficulty-button[data-difficulty="hard"]')
      .classList.contains("active")
  );
});

test("starting a new game while a move is still animating does not let the stale timer corrupt it", async () => {
  // Regression test for the fix in commit 911cda2: move() finalizes a move
  // (score, spawned tile, win/game-over check) inside a 130ms setTimeout.
  // Starting a new game used to leave that timer pending, so it would later
  // fire against the fresh board: adding a phantom tile and bleeding the
  // previous move's score into the reset game.
  const { document } = loadGame();

  // Queues a scoring move (merges the two starting "2" tiles) but don't
  // let its setTimeout fire yet.
  pressKey(document, "ArrowLeft");

  document.getElementById("new-game").click();
  assert.equal(document.getElementById("score").textContent, "0");
  assert.equal(readTiles(document).length, 2);

  // Wait past when the original move's timer would have fired.
  await wait(ANIMATION_WAIT_MS);

  assert.equal(document.getElementById("score").textContent, "0");
  assert.equal(readTiles(document).length, 2);
  assert.ok(!document.getElementById("game-message").classList.contains("active"));

  // The game should still be fully responsive to further moves.
  pressKey(document, "ArrowLeft");
  await wait(ANIMATION_WAIT_MS);
  assert.equal(document.getElementById("score").textContent, "4");
});
