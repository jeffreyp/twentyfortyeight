"use strict";

const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const PUBLIC_DIR = path.join(__dirname, "..", "..", "public");
const INDEX_HTML = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8").replace(
  /<script src="game\.js"><\/script>/,
  ""
);
const GAME_SOURCE = fs.readFileSync(path.join(PUBLIC_DIR, "game.js"), "utf8");

// game.js spawns tiles with Math.random(): one call picks which empty cell
// (row-major order) gets the tile, a second picks 2 vs 4. Stubbing it to
// always return 0 makes every spawn land on the first empty cell as a "2",
// which makes the whole game deterministic without touching production code.
const ZERO_RANDOM = () => 0;

/**
 * Loads the real public/index.html + public/game.js into a jsdom window, so
 * tests drive the game the same way a browser would: dispatch key/click
 * events and read the rendered DOM back. No internals are exported or
 * monkey-patched.
 */
function loadGame({ random = ZERO_RANDOM } = {}) {
  const dom = new JSDOM(INDEX_HTML, {
    url: "http://localhost/",
    pretendToBeVisual: true,
    runScripts: "dangerously",
  });
  const window = dom.window;

  window.Math.random = random;
  // Reports "reduced motion" so launchConfetti() short-circuits before
  // touching <canvas>, which jsdom doesn't implement rendering for.
  window.matchMedia = function () {
    return { matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} };
  };

  window.eval(GAME_SOURCE);

  return { dom, window, document: window.document };
}

function pressKey(document, key) {
  document.dispatchEvent(
    new document.defaultView.KeyboardEvent("keydown", { key: key, bubbles: true, cancelable: true })
  );
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readTiles(document) {
  return [...document.querySelectorAll("#tile-container .tile")]
    .map((el) => ({
      value: Number(el.querySelector(".tile-inner").textContent),
      row: Number(el.style.getPropertyValue("--row")),
      col: Number(el.style.getPropertyValue("--col")),
    }))
    .sort((a, b) => a.row - b.row || a.col - b.col);
}

module.exports = { loadGame, pressKey, wait, readTiles };
