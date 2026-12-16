// Eliot Hsueh & Kaitlynn Trinh
// hsueh.e@northeastern.edu & trinh.k@northeastern.edu
// ARTG2262/3
// Final Project
// "AQUARI"

let fishs = [], usedWords = new Set(), recentPairs = [];
let firstLetter = "?", lastLetter = "?";
let loadingLetters = true, checking = false, gameOver = false, started = false;
let timerStart = null, timeLimit = 5000, skipCooldown = 0;
let wordInput, skipButton, startButton;

const TIME_LIMIT = 5000, SKIP_TIME_LIMIT = 3000; // ms
const MIN_FREQ = 1, MIN_COMMON_WORDS = 5; // word commonness (per million), common words a pair needs
const FALLBACK_PAIRS = [["s","e"],["t","e"],["c","e"],["b","e"],["s","s"],["p","e"],["r","e"]];
const BOX_WIDTH = 700, BOX_HEIGHT = 400;
const UI_FONT = "font-family:Helvetica, Arial, sans-serif; font-weight:bold";

const getBox = () => ({ x: (width - BOX_WIDTH) / 2, y: 20, w: BOX_WIDTH, h: BOX_HEIGHT });
const randomLetter = () => String.fromCharCode(97 + floor(random(26)));
const wordRegex = (f, l) => new RegExp(`^${f}[a-z]{2,}${l}$`); // 4+ letters, starts with f, ends with l
const label = (str, x, y, size, col = 255) => { fill(col); textSize(size); text(str, x, y); };
const styled = (el, css) => (el.attribute("style", `${css}; ${UI_FONT}`), el);

function createFish() {
  let b = getBox(), s = random(20, 60);
  return {
    x: random(b.x + s, b.x + b.w - s), y: b.y + b.h / 2, vx: random(-3, 3), size: s,
    species: random(["🐟", "🐠", "🐡"]), t: random(1000),
    move() {
      let b = getBox(), half = this.size / 2, range = max(0, b.h / 2 - half);
      this.x += this.vx;
      this.t += 0.005;
      this.y = b.y + b.h / 2 + map(noise(this.t), 0, 1, -range, range);
      if (this.x > b.x + b.w - half) this.vx = -abs(this.vx);
      else if (this.x < b.x + half) this.vx = abs(this.vx);
    },
    display() {
      push();
      textSize(this.size);
      translate(this.x, this.y);
      scale(this.vx < 0 ? 1 : -1, 1);
      text(this.species, 0, 0);
      pop();
    },
  };
}

async function isInDictionary(word) {
  try { // main dictionary
    if ((await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + word)).ok) return true;
  } catch (e) {}
  // fallback: not found there, or the request failed -> ask Datamuse
  let res = await fetch(`https://api.datamuse.com/words?sp=${word}&max=1`);
  if (!res.ok) throw new Error("Dictionary unavailable");
  return (await res.json())[0]?.word === word;
}

async function chooseLetters(limit = TIME_LIMIT) {
  skipCooldown = max(0, skipCooldown - 1);
  loadingLetters = true;
  timerStart = null;
  [firstLetter, lastLetter] = await findLetters(15);
  loadingLetters = false;
  timeLimit = limit;
  timerStart = millis();
}

// returns a [first, last] letter pair that has enough common, unused words
async function findLetters(tries) {
  if (!tries) return random(FALLBACK_PAIRS);

  let f = randomLetter(), l = randomLetter();
  // skip recent pairs, and don't repeat last round's first or last letter
  if (recentPairs.includes(f + l) || f === firstLetter || l === lastLetter) return findLetters(tries);

  try {
    let res = await fetch(`https://api.datamuse.com/words?sp=${f}*${l}&md=f&max=1000`);
    let common = (await res.json())
      .filter((d) => wordRegex(f, l).test(d.word) && parseFloat(d.tags?.[0]?.slice(2)) >= MIN_FREQ && !usedWords.has(d.word))
      .map((d) => d.word);
    let checks = await Promise.all(shuffle(common).slice(0, 5).map((w) => isInDictionary(w).catch(() => false)));
    if (common.length >= MIN_COMMON_WORDS && checks.some(Boolean)) {
      recentPairs = [...recentPairs, f + l].slice(-10);
      return [f, l];
    }
  } catch (e) {}

  await new Promise((r) => setTimeout(r, 300)); // brief pause before retrying
  return findLetters(tries - 1);
}

async function submitWord() {
  let word = wordInput.value().trim().toLowerCase();
  if (gameOver || checking || loadingLetters || usedWords.has(word) || !wordRegex(firstLetter, lastLetter).test(word)) return;

  checking = true;
  try {
    if (await isInDictionary(word)) {
      fishs.push(createFish());
      usedWords.add(word);
      wordInput.value("");
      chooseLetters();
    }
  } catch (e) {}
  checking = false;
}

function skipLetters() {
  if (gameOver || checking || loadingLetters || skipCooldown > 0) return;
  wordInput.value("");
  chooseLetters(SKIP_TIME_LIMIT);
  skipCooldown = 5; // set after chooseLetters so this reset doesn't count
}

function startGame() {
  started = true;
  startButton.hide();
  [wordInput, skipButton].forEach((e) => e.show());
  positionUI(); // position after showing, so widths are measured correctly
  chooseLetters();
}

function setup() {
  createCanvas(windowWidth, windowHeight);

  wordInput = styled(createInput(""), "font-size:16px; padding:5px; width:160px");
  wordInput.attribute("placeholder", "type a word");
  wordInput.attribute("autocomplete", "off");
  wordInput.elt.addEventListener("keydown", (e) => e.key === "Enter" && submitWord());

  skipButton = styled(createButton("new letters"), "font-size:14px; padding:4px 10px");
  skipButton.mousePressed(skipLetters);

  startButton = styled(createButton("start"), "font-size:20px; padding:8px 28px; cursor:pointer");
  startButton.mousePressed(startGame);

  [wordInput, skipButton].forEach((e) => e.hide());
  positionUI();
}

function positionUI() {
  if (!started) return startButton.position(width / 2 - startButton.elt.offsetWidth / 2, height / 2 + 60);
  let b = getBox(), cx = b.x + b.w / 2, y = b.y + b.h + 150;
  wordInput.position(cx - wordInput.elt.offsetWidth / 2, y);
  skipButton.position(cx - skipButton.elt.offsetWidth / 2, y + 36);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  positionUI();
}

function draw() {
  textFont("Helvetica");
  textStyle(BOLD);
  textAlign(CENTER, CENTER);

  // start screen
  if (!started) {
    background(0);
    return label("AQUARI", width / 2, height / 2 - 20, 90);
  }

  background(70);
  let b = getBox(), cx = b.x + b.w / 2, y = b.y + b.h + 60;

  // tank with a bluish gradient
  let g = drawingContext.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  g.addColorStop(0, "#cfe6f7");
  g.addColorStop(1, "#5aa5dc");
  stroke(40);
  strokeWeight(7);
  fill(255); // makes sure fill is on
  drawingContext.fillStyle = g; // swap in the gradient
  rect(b.x, b.y, b.w, b.h);
  noStroke();
  drawingContext.fillStyle = "#ffffff"; // reset so later text is plain white

  for (let fish of fishs) {
    fish.display();
    fish.move();
  }

  // timer
  let remaining = null;
  if (!loadingLetters && timerStart !== null) {
    let elapsed = millis() - timerStart;
    remaining = max(0, ceil((timeLimit - elapsed) / 1000));
    if (elapsed >= timeLimit && !checking && !gameOver) {
      fishs = shuffle(fishs).slice(2); // time's up: remove two random fish
      if (fishs.length === 0 && usedWords.size > 0) {
        gameOver = true;
        [wordInput, skipButton].forEach((e) => e.attribute("disabled", ""));
      } else {
        wordInput.value("");
        chooseLetters(); // new letters, timer restarts
      }
    }
  }

  // lock the "new letters" button during cooldown
  if (!gameOver) {
    skipButton.elt.disabled = skipCooldown > 0;
    let txt = skipCooldown > 0 ? `new letters (${skipCooldown})` : "new letters";
    if (skipButton.elt.textContent !== txt) skipButton.elt.textContent = txt;
  }

  label(loadingLetters ? "?" : firstLetter.toUpperCase(), cx - 80, y, 56);
  label(loadingLetters ? "?" : lastLetter.toUpperCase(), cx + 80, y, 56);
  label("first letter", cx - 80, y + 45, 16);
  label("last letter", cx + 80, y + 45, 16);
  label(remaining ?? "-", cx, y, 40, remaining !== null && remaining <= 3 ? color(255, 80, 80) : 255); // countdown
  label("score: " + fishs.length, cx, b.y + b.h + 251, 24);
  if (gameOver) label("GAME OVER", cx, b.y + b.h / 2, 80, color(255, 0, 0));
}