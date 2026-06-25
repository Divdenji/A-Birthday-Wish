"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  currentPage: "welcome",
  soundOn: false,
  audioContext: null,
  ambientNodes: [],
  synthPlaying: false,
  synthStartedAt: 0,
  synthOffset: 0,
  songDuration: 24,
  songTimer: null,
  popped: 0,
  balloonTimer: null,
  candlesLit: false,
  candlesBlown: false,
  cakeCut: false,
  micStream: null,
};

const pages = $$(".page");
const loader = $("#loader");
const transitionOverlay = $("#transitionOverlay");
const soundToggle = $("#soundToggle");
const musicCard = $(".music-card");
const favoriteSong = $("#favoriteSong");
const songProgress = $("#songProgress");
const songCurrent = $("#songCurrent");
const songPlay = $("#songPlay");

// --------------------------
// Small visual utilities
// --------------------------
function createAmbient(container, symbols, amount = 24) {
  if (!container) return;
  for (let i = 0; i < amount; i += 1) {
    const item = document.createElement("span");
    item.className = "floaty";
    item.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    item.style.left = `${Math.random() * 100}%`;
    item.style.fontSize = `${12 + Math.random() * 21}px`;
    item.style.setProperty("--duration", `${7 + Math.random() * 9}s`);
    item.style.setProperty("--drift", `${-60 + Math.random() * 120}px`);
    item.style.animationDelay = `${-Math.random() * 12}s`;
    container.appendChild(item);
  }
}

function createPetals() {
  const layer = $(".petal-layer");
  if (!layer || layer.children.length) return;
  for (let i = 0; i < 22; i += 1) {
    const petal = document.createElement("span");
    petal.className = "petal";
    petal.style.left = `${Math.random() * 100}%`;
    petal.style.setProperty("--size", `${8 + Math.random() * 13}px`);
    petal.style.setProperty("--duration", `${8 + Math.random() * 10}s`);
    petal.style.setProperty("--drift", `${-100 + Math.random() * 240}px`);
    petal.style.animationDelay = `${-Math.random() * 15}s`;
    layer.appendChild(petal);
  }
}

function sparkleAt(x, y, count = 8) {
  const symbols = ["✦", "✧", "·", "♡"];
  for (let i = 0; i < count; i += 1) {
    const sparkle = document.createElement("span");
    sparkle.textContent = symbols[i % symbols.length];
    sparkle.style.cssText = `
      position:fixed; z-index:220; left:${x}px; top:${y}px; pointer-events:none;
      color:${i % 2 ? "#fff" : "#ed799e"}; font-size:${10 + Math.random() * 12}px;
      text-shadow:0 0 8px white; transition:transform 700ms ease-out, opacity 700ms ease;
    `;
    document.body.appendChild(sparkle);
    requestAnimationFrame(() => {
      const angle = (Math.PI * 2 * i) / count;
      const distance = 30 + Math.random() * 45;
      sparkle.style.transform = `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px) rotate(160deg)`;
      sparkle.style.opacity = "0";
    });
    setTimeout(() => sparkle.remove(), 750);
  }
}

function confetti(count = 70, originX = 50) {
  const layer = $("#confettiLayer");
  const colors = ["#f18baa", "#a98be0", "#85d2ee", "#ffd17c", "#fff", "#f3a98f"];
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.style.left = `${originX + (Math.random() - 0.5) * 30}%`;
    piece.style.setProperty("--confetti-color", colors[i % colors.length]);
    piece.style.setProperty("--fall-time", `${1.8 + Math.random() * 2.4}s`);
    piece.style.setProperty("--x", `${-45 + Math.random() * 90}vw`);
    piece.style.setProperty("--r", `${-720 + Math.random() * 1440}deg`);
    piece.style.animationDelay = `${Math.random() * 0.45}s`;
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 4700);
  }
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(el.hideTimer);
  el.hideTimer = setTimeout(() => el.classList.remove("show"), 2800);
}

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

// --------------------------
// Page navigation
// --------------------------
async function goToPage(id, transition = true) {
  if (state.currentPage === id) return;

  if (transition) {
    transitionOverlay.classList.add("show");
    await new Promise((resolve) => setTimeout(resolve, 560));
  }

  pages.forEach((page) => {
    const isTarget = page.id === id;
    page.hidden = !isTarget;
    page.classList.toggle("current", isTarget);
  });

  state.currentPage = id;
  $$(".progress-dot").forEach((dot) => dot.classList.toggle("active", dot.dataset.page === id));

  if (id === "balloons") startBalloonGame();
  if (id === "letter") createPetals();

  window.scrollTo(0, 0);

  if (transition) {
    await new Promise((resolve) => setTimeout(resolve, 160));
    transitionOverlay.classList.remove("show");
  }
}

// --------------------------
// Audio: generated ambience + song fallback
// --------------------------
function ensureAudioContext() {
  if (!state.audioContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    state.audioContext = new AudioCtx();
  }
  if (state.audioContext.state === "suspended") state.audioContext.resume();
  return state.audioContext;
}

function playAmbient() {
  const ctx = ensureAudioContext();
  if (!ctx || state.ambientNodes.length) return;

  const master = ctx.createGain();
  master.gain.value = 0.035;
  master.connect(ctx.destination);

  [261.63, 329.63, 392, 493.88].forEach((frequency, index) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = index % 2 ? "sine" : "triangle";
    oscillator.frequency.value = frequency / (index > 1 ? 2 : 1);
    gain.gain.value = 0.14 / (index + 1);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start();
    state.ambientNodes.push(oscillator);
  });
  state.ambientNodes.push(master);
}

function stopAmbient() {
  state.ambientNodes.forEach((node) => {
    try {
      if (typeof node.stop === "function") node.stop();
      node.disconnect();
    } catch {
      // Node may already be stopped.
    }
  });
  state.ambientNodes = [];
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundToggle.classList.toggle("muted", !state.soundOn);
  soundToggle.setAttribute("aria-pressed", String(state.soundOn));
  soundToggle.setAttribute("aria-label", state.soundOn ? "Mute background music" : "Unmute background music");
  if (state.soundOn) {
    playAmbient();
    toast("A little music is playing ♪");
  } else {
    stopAmbient();
    toast("Music muted");
  }
}

function playSynthSong(offset = 0) {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  stopSynthSong(false);
  state.synthPlaying = true;
  state.synthStartedAt = ctx.currentTime;
  state.synthOffset = offset;
  musicCard.classList.add("playing");

  const notes = [
    261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23,
    329.63, 392, 493.88, 392, 293.66, 349.23, 440, 392,
  ];
  const startNote = Math.floor(offset / 1.5);
  notes.slice(startNote).forEach((frequency, index) => {
    const start = ctx.currentTime + index * 1.5;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.045, start + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 1.25);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + 1.3);
  });

  state.songTimer = setInterval(updateSongProgress, 100);
}

function stopSynthSong(reset = false) {
  state.synthPlaying = false;
  clearInterval(state.songTimer);
  musicCard.classList.remove("playing");
  if (reset) {
    state.synthOffset = 0;
    songProgress.value = 0;
    songCurrent.textContent = "0:00";
  } else if (state.audioContext) {
    state.synthOffset += state.audioContext.currentTime - state.synthStartedAt;
  }
}

function updateSongProgress() {
  if (!state.synthPlaying || !state.audioContext) return;
  const elapsed = state.synthOffset + state.audioContext.currentTime - state.synthStartedAt;
  songProgress.value = Math.min(100, (elapsed / state.songDuration) * 100);
  songCurrent.textContent = formatTime(elapsed);
  if (elapsed >= state.songDuration) {
    stopSynthSong(true);
    musicNotesTransition();
  }
}

function toggleSong() {
  if (favoriteSong.readyState >= 1 && Number.isFinite(favoriteSong.duration)) {
    if (favoriteSong.paused) {
      favoriteSong.volume = 0.2;
      favoriteSong.play();
      musicCard.classList.add("playing");
    } else {
      favoriteSong.pause();
      musicCard.classList.remove("playing");
    }
    return;
  }

  if (state.synthPlaying) {
    stopSynthSong(false);
  } else {
    if (state.synthOffset >= state.songDuration) state.synthOffset = 0;
    playSynthSong(state.synthOffset);
  }
}

function musicNotesTransition() {
  favoriteSong.pause();
  const layer = $(".music-notes");
  for (let i = 0; i < 22; i += 1) {
    const note = document.createElement("span");
    note.className = "note-float";
    note.textContent = ["♪", "♫", "♡", "♩"][i % 4];
    note.style.left = `${15 + Math.random() * 70}%`;
    note.style.setProperty("--x", `${-120 + Math.random() * 240}px`);
    note.style.animationDelay = `${Math.random() * 0.35}s`;
    layer.appendChild(note);
  }
  setTimeout(() => {
    stopSynthSong(true);
    goToPage("balloons");
  }, 850);
}

// --------------------------
// Balloon game
// --------------------------
function makeBalloon() {
  if (state.popped >= 5 || state.currentPage !== "balloons") return;
  const field = $("#balloonField");
  const balloon = document.createElement("button");
  const colors = [
    "linear-gradient(145deg, #ff91b4, #e95e90)",
    "linear-gradient(145deg, #b9a1ee, #8d6ed0)",
    "linear-gradient(145deg, #83d8f3, #55add7)",
    "linear-gradient(145deg, #ffd27e, #f2a75f)",
    "linear-gradient(145deg, #a7dfb2, #64bc84)",
  ];
  balloon.className = "balloon";
  balloon.setAttribute("aria-label", "Pop this balloon");
  balloon.style.left = `${5 + Math.random() * 86}%`;
  balloon.style.setProperty("--size", `${52 + Math.random() * 30}px`);
  balloon.style.setProperty("--speed", `${8 + Math.random() * 4.5}s`);
  balloon.style.setProperty("--balloon-color", colors[Math.floor(Math.random() * colors.length)]);
  // A normal click works across mouse, touch, keyboard, and assistive technology.
  balloon.addEventListener("click", popBalloon, { once: true });
  balloon.addEventListener("animationend", () => balloon.remove());
  field.appendChild(balloon);
}

function startBalloonGame() {
  clearInterval(state.balloonTimer);
  const field = $("#balloonField");
  field.innerHTML = "";
  state.popped = 0;
  $("#balloonCount").textContent = "0";
  $("#gameSuccess").classList.remove("show");
  $("#gameSuccess").setAttribute("aria-hidden", "true");
  for (let i = 0; i < 5; i += 1) setTimeout(makeBalloon, i * 350);
  state.balloonTimer = setInterval(makeBalloon, 850);
}

function popBalloon(event) {
  const balloon = event.currentTarget;
  const rect = balloon.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;

  balloon.style.animation = "none";
  balloon.style.transition = "transform 180ms ease, opacity 180ms ease";
  balloon.style.transform = "scale(1.45)";
  balloon.style.opacity = "0";

  const ring = document.createElement("span");
  ring.className = "pop-ring";
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.setProperty("--pop-color", getComputedStyle(balloon).backgroundColor || "#ed799e");
  document.body.appendChild(ring);

  const heart = document.createElement("span");
  heart.className = "pop-heart";
  heart.textContent = "♥";
  heart.style.left = `${x}px`;
  heart.style.top = `${y}px`;
  document.body.appendChild(heart);

  sparkleAt(x, y, 9);
  playPopSound();
  setTimeout(() => {
    balloon.remove();
    ring.remove();
    heart.remove();
  }, 850);

  state.popped += 1;
  $("#balloonCount").textContent = String(state.popped);
  if (state.popped >= 5) finishBalloonGame();
}

function playPopSound() {
  if (!state.soundOn) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(240, ctx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.12);
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start();
  oscillator.stop(ctx.currentTime + 0.15);
}

function finishBalloonGame() {
  clearInterval(state.balloonTimer);
  $$(".balloon").forEach((balloon) => balloon.remove());
  confetti(120);
  const success = $("#gameSuccess");
  success.classList.add("show");
  success.setAttribute("aria-hidden", "false");
  setTimeout(() => goToPage("cake"), 3000);
}

// --------------------------
// Cake interactions
// --------------------------
function makeDraggable(element, onMove, onDrop) {
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  element.addEventListener("pointerdown", (event) => {
    dragging = true;
    const rect = element.getBoundingClientRect();
    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;
    element.classList.add("dragging");
    element.setPointerCapture(event.pointerId);
    sparkleAt(event.clientX, event.clientY, 5);
  });

  element.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const stageRect = $("#cakeStage").getBoundingClientRect();
    element.style.right = "auto";
    element.style.bottom = "auto";
    element.style.left = `${event.clientX - stageRect.left - offsetX}px`;
    element.style.top = `${event.clientY - stageRect.top - offsetY}px`;
    onMove?.(event, element);
  });

  const finish = (event) => {
    if (!dragging) return;
    dragging = false;
    element.classList.remove("dragging");
    onDrop?.(event, element);
  };

  element.addEventListener("pointerup", finish);
  element.addEventListener("pointercancel", finish);
}

function overlaps(a, b, padding = 0) {
  const ar = a.getBoundingClientRect();
  const br = b.getBoundingClientRect();
  return !(
    ar.right < br.left - padding ||
    ar.left > br.right + padding ||
    ar.bottom < br.top - padding ||
    ar.top > br.bottom + padding
  );
}

function lightCandles() {
  if (state.candlesLit) return;
  state.candlesLit = true;
  $(".candles").classList.add("lit");
  $("#lighter").hidden = true;
  $("#cakeTitle").textContent = "Make a wish...";
  $("#cakeInstruction").textContent = "Close your eyes, wish for something beautiful, and blow.";
  $("#blowControls").hidden = false;
  confetti(25, 50);
}

async function listenForBlow() {
  const status = $("#micStatus");
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = "Microphone isn’t available here—use the button below instead.";
    return;
  }

  try {
    status.textContent = "Listening... now blow gently! ✨";
    state.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = ensureAudioContext();
    const source = ctx.createMediaStreamSource(state.micStream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    let loudFrames = 0;
    const start = performance.now();

    const detect = () => {
      analyser.getByteFrequencyData(data);
      const average = data.reduce((sum, value) => sum + value, 0) / data.length;
      loudFrames = average > 34 ? loudFrames + 1 : Math.max(0, loudFrames - 1);
      if (loudFrames > 5) {
        stopMic();
        blowCandles();
      } else if (performance.now() - start > 9000) {
        stopMic();
        status.textContent = "I didn’t quite hear it—try again, or use the button below ♡";
      } else {
        requestAnimationFrame(detect);
      }
    };
    detect();
  } catch {
    status.textContent = "No microphone access—tap the button below and we’ll imagine the perfect blow ♡";
  }
}

function stopMic() {
  state.micStream?.getTracks().forEach((track) => track.stop());
  state.micStream = null;
}

function blowCandles() {
  if (state.candlesBlown) return;
  state.candlesBlown = true;
  stopMic();
  $(".candles").classList.remove("lit");
  $("#cakeWrap").classList.add("blown");
  $("#blowControls").hidden = true;
  $("#cakeTitle").textContent = "Wish sent to the stars ✨";
  $("#cakeInstruction").textContent = "Now cut your birthday cake!";
  $("#knife").hidden = false;
  confetti(80);
}

function cutCake() {
  if (state.cakeCut) return;
  state.cakeCut = true;
  $("#knife").hidden = true;
  $("#cakeObject").classList.add("cut");
  confetti(130);
  setTimeout(() => {
    $("#cakeFinal").classList.add("show");
    $("#cakeFinal").setAttribute("aria-hidden", "false");
  }, 900);
  setTimeout(() => goToPage("letter"), 5900);
}

// --------------------------
// Letter and countdown
// --------------------------
function revealPhoto() {
  const photo = $("#photoReveal");
  if (photo.classList.contains("revealed")) return;
  photo.classList.add("revealed");
  const rect = photo.getBoundingClientRect();
  sparkleAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 18);
  setTimeout(() => {
    $("#loveLetter").classList.add("show");
    $("#loveLetter").setAttribute("aria-hidden", "false");
    $("#loveYou").classList.add("show");
    $("#loveYou").setAttribute("aria-hidden", "false");
    $("#ending").classList.add("show");
    $("#ending").setAttribute("aria-hidden", "false");
    setTimeout(() => $("#loveLetter").scrollIntoView({ behavior: "smooth", block: "start" }), 500);
  }, 900);
}

function getNextBirthday() {
  // Customize the birthday month/day here. JavaScript months are zero-based (0 = January).
  const birthdayMonth = 5; // June
  const birthdayDay = 26;
  const now = new Date();
  let target = new Date(now.getFullYear(), birthdayMonth, birthdayDay, 0, 0, 0);
  if (target <= now) target = new Date(now.getFullYear() + 1, birthdayMonth, birthdayDay, 0, 0, 0);
  return target;
}

function updateCountdown() {
  const distance = Math.max(0, getNextBirthday() - new Date());
  const days = Math.floor(distance / 86400000);
  const hours = Math.floor((distance % 86400000) / 3600000);
  const minutes = Math.floor((distance % 3600000) / 60000);
  const seconds = Math.floor((distance % 60000) / 1000);
  $("#days").textContent = String(days).padStart(3, "0");
  $("#hours").textContent = String(hours).padStart(2, "0");
  $("#minutes").textContent = String(minutes).padStart(2, "0");
  $("#seconds").textContent = String(seconds).padStart(2, "0");
}

// --------------------------
// Event setup and boot
// --------------------------
function setupInteractions() {
  soundToggle.classList.add("muted");
  soundToggle.addEventListener("click", toggleSound);

  $("#startJourney").addEventListener("click", (event) => {
    sparkleAt(event.clientX, event.clientY, 16);
    confetti(55);
    goToPage("song");
  });

  songPlay.addEventListener("click", toggleSong);
  songProgress.addEventListener("input", () => {
    const target = (Number(songProgress.value) / 100) * state.songDuration;
    if (favoriteSong.readyState >= 1 && Number.isFinite(favoriteSong.duration)) {
      favoriteSong.currentTime = (Number(songProgress.value) / 100) * favoriteSong.duration;
      return;
    }
    stopSynthSong(true);
    state.synthOffset = target;
    songCurrent.textContent = formatTime(target);
    if (target < state.songDuration) playSynthSong(target);
  });
  $("#continueSong").addEventListener("click", musicNotesTransition);

  favoriteSong.addEventListener("loadedmetadata", () => {
    state.songDuration = favoriteSong.duration;
    $("#songDuration").textContent = formatTime(favoriteSong.duration);
  });
  favoriteSong.addEventListener("timeupdate", () => {
    if (!Number.isFinite(favoriteSong.duration)) return;
    songProgress.value = (favoriteSong.currentTime / favoriteSong.duration) * 100;
    songCurrent.textContent = formatTime(favoriteSong.currentTime);
  });
  favoriteSong.addEventListener("pause", () => {
    if (!favoriteSong.ended) musicCard.classList.remove("playing");
  });
  favoriteSong.addEventListener("ended", musicNotesTransition);

  const lighter = $("#lighter");
  makeDraggable(
    lighter,
    () => {
      if (overlaps(lighter, $(".candles"), 25)) lightCandles();
    },
    () => {
      if (overlaps(lighter, $(".candles"), 25)) lightCandles();
    }
  );

  const knife = $("#knife");
  makeDraggable(
    knife,
    () => {
      if (overlaps(knife, $("#cakeObject"), -15)) cutCake();
    },
    () => {
      if (overlaps(knife, $("#cakeObject"), -15)) cutCake();
    }
  );

  lighter.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") lightCandles();
  });
  knife.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") cutCake();
  });

  $("#micButton").addEventListener("click", listenForBlow);
  $("#fallbackBlow").addEventListener("click", blowCandles);
  $("#photoReveal").addEventListener("click", revealPhoto);

  document.addEventListener("pointermove", (event) => {
    const cursor = $(".cursor-heart");
    cursor.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%)`;
  });

  document.addEventListener("pointerover", (event) => {
    document.body.classList.toggle(
      "hovering",
      Boolean(event.target.closest("button, input, [role='button']"))
    );
  });

  document.addEventListener("click", (event) => {
    if (event.target.closest("button")) sparkleAt(event.clientX, event.clientY, 5);
  });
}

function boot() {
  createAmbient($(".welcome-ambient"), ["♥", "♡", "✿", "✦", "୨୧"], 30);
  setupInteractions();
  updateCountdown();
  setInterval(updateCountdown, 1000);

  setTimeout(() => {
    loader.classList.add("done");
    document.body.classList.add("loaded");
    const previewPage = new URLSearchParams(window.location.search).get("page");
    const validPages = ["welcome", "song", "balloons", "cake", "letter"];
    if (previewPage && validPages.includes(previewPage) && previewPage !== "welcome") {
      goToPage(previewPage, false);
    } else {
      $("#welcome").classList.add("current");
      setTimeout(() => {
        $(".slide-one").classList.remove("active");
        $(".slide-two").classList.add("active");
      }, 5000);
    }
  }, 3000);
}

document.addEventListener("DOMContentLoaded", boot);
