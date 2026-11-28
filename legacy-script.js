import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  set,
  onValue,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAnWiJZNh29LgRsGCIDrw_-cTIVrTUJKts",
  authDomain: "babe-212c0.firebaseapp.com",
  databaseURL: "https://babe-212c0-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "babe-212c0",
  storageBucket: "babe-212c0.firebasestorage.app",
  messagingSenderId: "745932002622",
  appId: "1:745932002622:web:3ede2935c68473dd1a086f",
  measurementId: "G-0CG20H2P01"
};

const firebaseReady = true;
const HEART_ICON = "\u2764\uFE0F";
const SOFT_HEARTS = ["\u2764\uFE0F", "\u2665", "\u2661"];

/* =========================
   DATES
   ========================= */
const anniversaryDate = new Date(`${window.coupleRelationshipStartDate || "2025-03-01"}T00:00:00+05:30`);

/* =========================
   BIRTHDAY WISHES
   ========================= */
let birthdayWishes = Array.isArray(window.coupleBirthdayMessages) ? [...window.coupleBirthdayMessages] : [];
window.addEventListener("couple-messages-updated", () => {
  birthdayWishes = Array.isArray(window.coupleBirthdayMessages) ? [...window.coupleBirthdayMessages] : [];
  updateCurrentBirthdayWish();
});

/* =========================
   DOM
   ========================= */
const annYears = document.getElementById("ann-years");
const annMonths = document.getElementById("ann-months");
const annDays = document.getElementById("ann-days");
const annHours = document.getElementById("ann-hours");
const annMinutes = document.getElementById("ann-minutes");
const annSeconds = document.getElementById("ann-seconds");

const menuriDays = document.getElementById("menuri-days");
const menuriHours = document.getElementById("menuri-hours");
const menuriMinutes = document.getElementById("menuri-minutes");
const menuriSeconds = document.getElementById("menuri-seconds");
const menuriBirthdayLabel = document.getElementById("menuriBirthdayLabel");
const birthdayCounterTitle = document.getElementById("birthdayCounterTitle");
const birthdayLockCopy = document.getElementById("birthdayLockCopy");

const birthdayLocked = document.getElementById("birthdayLocked");
const birthdaySurprise = document.getElementById("birthdaySurprise");
const currentWishTitle = document.getElementById("currentWishTitle");
const currentWishText = document.getElementById("currentWishText");

const galleryGrid = document.getElementById("galleryGrid");
const slideshow = document.getElementById("slideshow");
const gridViewBtn = document.getElementById("gridViewBtn");
const slideViewBtn = document.getElementById("slideViewBtn");
const slideImage = document.getElementById("slideImage");
const prevSlide = document.getElementById("prevSlide");
const nextSlide = document.getElementById("nextSlide");

const songPlayer = document.getElementById("songPlayer");
const songTitle = document.getElementById("songTitle");
const songCounter = document.getElementById("songCounter");
const prevSongBtn = document.getElementById("prevSongBtn");
const nextSongBtn = document.getElementById("nextSongBtn");

const puzzleBoard = document.getElementById("puzzle");
const shuffleBtn = document.getElementById("shuffleBtn");
const resetBtn = document.getElementById("resetBtn");
const puzzleMessage = document.getElementById("puzzleMessage");
const finalMessage = document.getElementById("finalMessage");
const prevPuzzleBtn = document.getElementById("prevPuzzleBtn");
const nextPuzzleBtn = document.getElementById("nextPuzzleBtn");
const puzzlePhotoTitle = document.getElementById("puzzlePhotoTitle");
const puzzlePreview = document.getElementById("puzzlePreview");

const floatingHearts = document.getElementById("floatingHearts");

const heartBurstBtn = document.getElementById("heartBurstBtn");

const actionButtons = document.querySelectorAll(".action-btn");
const firebaseStatus = document.getElementById("firebaseStatus");

const countWantHug = document.getElementById("count-wantHug");
const countWantKiss = document.getElementById("count-wantKiss");
const countWantTo = document.getElementById("count-wantTo");
const countMissYou = document.getElementById("count-missYou");
const countLoveYou = document.getElementById("count-loveYou");
const countKillYou = document.getElementById("count-killYou");

const liveNotification = document.getElementById("liveNotification");
const notificationTitle = document.getElementById("notificationTitle");
const notificationText = document.getElementById("notificationText");
const openHistoryBtn = document.getElementById("openHistoryBtn");
const historyModal = document.getElementById("historyModal");
const closeHistoryModal = document.getElementById("closeHistoryModal");
const historyWeekList = document.getElementById("historyWeekList");

const historyPrevBtn = document.getElementById("historyPrevBtn");
const historyNextBtn = document.getElementById("historyNextBtn");
const historyTodayBtn = document.getElementById("historyTodayBtn");
const historyDateLabel = document.getElementById("historyDateLabel");
const historyWeekView = document.getElementById("historyWeekView");
const historyMonthView = document.getElementById("historyMonthView");
const historyWeekViewBtn = document.getElementById("historyWeekViewBtn");
const historyMonthViewBtn = document.getElementById("historyMonthViewBtn");
const historyYearSelect = document.getElementById("historyYearSelect");
const historyMonthSelect = document.getElementById("historyMonthSelect");
const historyMonthLabel = document.getElementById("historyMonthLabel");
const historyMonthList = document.getElementById("historyMonthList");

const identityModal = document.getElementById("identityModal");
const chooseSasiru = document.getElementById("chooseSasiru");
const chooseMenuri = document.getElementById("chooseMenuri");

const menuToggle = document.getElementById("menuToggle");
const mobileNav = document.getElementById("mobileNav");
const allSections = document.querySelectorAll(".section");

/* =========================
   GENERAL
   ========================= */
const placeholderPhoto = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'%3E%3Cdefs%3E%3ClinearGradient id='g' x2='1' y2='1'%3E%3Cstop stop-color='%232b2442'/%3E%3Cstop offset='1' stop-color='%23784f6a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='600' fill='url(%23g)'/%3E%3Ctext x='400' y='330' text-anchor='middle' font-size='92' fill='%23f6c8bd'%3E%E2%99%A5%3C/text%3E%3C/svg%3E";
const galleryImages = Array.isArray(window.coupleGalleryImages) && window.coupleGalleryImages.length
  ? [...window.coupleGalleryImages]
  : [placeholderPhoto];

let puzzleImages = Array.isArray(window.couplePuzzleImages) && window.couplePuzzleImages.length
  ? [...window.couplePuzzleImages]
  : [...galleryImages];
const songTracks = [
  { title: "Sanda Renu Athi Raaka", file: new URL("./Sanda Renu Athi Raaka.mp3", import.meta.url).href },
  { title: "Api Aye Hamuwela", file: new URL("./Api Aye Hamuwela.mp3", import.meta.url).href },
  { title: "Mata Aye Ona", file: new URL("./Mata Aye Ona.mp3", import.meta.url).href },
  { title: "Me Hitha Sanasa", file: new URL("./Me Hitha Sanasa.mp3", import.meta.url).href }
];

const gridSize = 3;
const totalTiles = gridSize * gridSize;

let currentSlide = 0;
let currentSongIndex = 0;
let songLoadRequestId = 0;
let currentSongObjectUrl = null;
let currentPuzzleImageIndex = 0;
let slideshowInterval = null;
let tilesOrder = [];
let initialTilesOrder = [];
let selectedIndex = null;
let currentUser = localStorage.getItem("coupleSiteUser") || "";
let lastSeenHistoryId = null;
let db = null;
let allHistoryItems = [];
let selectedHistoryDate = new Date();
let selectedHistoryMonth = new Date();
let historyView = "day";

let touchStartX = 0;
let touchEndX = 0;

window.addEventListener("couple-photo-settings-updated", () => {
  const updatedPhotos = Array.isArray(window.couplePuzzleImages) && window.couplePuzzleImages.length
    ? [...window.couplePuzzleImages]
    : [...galleryImages];
  puzzleImages = updatedPhotos;
  currentPuzzleImageIndex = getWrappedIndex(currentPuzzleImageIndex, puzzleImages.length);
  if (puzzleBoard) {
    updatePuzzlePhotoMeta();
    initPuzzleShuffled();
  }
});

/* =========================
   HELPERS
   ========================= */
function setText(element, value) {
  if (element) {
    element.textContent = value;
  }
}

function hasElements(...elements) {
  return elements.every(Boolean);
}

function pad(num) {
  return String(num).padStart(2, "0");
}

function getWrappedIndex(index, arrayLength) {
  if (!arrayLength) {
    return 0;
  }

  if (index < 0) {
    return arrayLength - 1;
  }

  if (index >= arrayLength) {
    return 0;
  }

  return index;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function formatFriendlyTime(ts) {
  const date = new Date(ts);
  const now = new Date();

  const startToday = startOfDay(now);
  const startYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

  const timePart = date.toLocaleTimeString("en-LK", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });

  if (date >= startToday) {
    return `Today ${timePart}`;
  }

  if (date >= startYesterday && date < startToday) {
    return `Yesterday ${timePart}`;
  }

  return date.toLocaleString("en-LK", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
}

function formatOnlyTime(ts) {
  return new Date(ts).toLocaleTimeString("en-LK", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
}

function getHistoryDateLabel(date) {
  const today = startOfDay(new Date());
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

  if (sameDay(date, today)) {
    return "Today";
  }

  if (sameDay(date, yesterday)) {
    return "Yesterday";
  }

  return date.toLocaleDateString("en-LK", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

function getAgeDifference(fromDate, toDate) {
  let years = toDate.getFullYear() - fromDate.getFullYear();
  let months = toDate.getMonth() - fromDate.getMonth();
  let days = toDate.getDate() - fromDate.getDate();
  let hours = toDate.getHours() - fromDate.getHours();
  let minutes = toDate.getMinutes() - fromDate.getMinutes();
  let seconds = toDate.getSeconds() - fromDate.getSeconds();

  if (seconds < 0) {
    seconds += 60;
    minutes--;
  }

  if (minutes < 0) {
    minutes += 60;
    hours--;
  }

  if (hours < 0) {
    hours += 24;
    days--;
  }

  if (days < 0) {
    const prevMonth = new Date(toDate.getFullYear(), toDate.getMonth(), 0);
    days += prevMonth.getDate();
    months--;
  }

  if (months < 0) {
    months += 12;
    years--;
  }

  return { years, months, days, hours, minutes, seconds };
}

function setGalleryButtonState(mode) {
  if (!hasElements(slideViewBtn, gridViewBtn)) {
    return;
  }

  slideViewBtn.classList.toggle("is-active", mode === "slide");
  gridViewBtn.classList.toggle("is-active", mode === "grid");
}

function setMenuOpenState(isOpen) {
  if (!hasElements(menuToggle, mobileNav)) {
    return;
  }

  mobileNav.classList.toggle("show", isOpen);
  menuToggle.classList.toggle("active", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  document.body.classList.toggle("nav-open", isOpen);
}

function closeMobileMenu() {
  setMenuOpenState(false);
}

function setupSectionReveal() {
  if (!allSections.length) {
    return;
  }

  if (!("IntersectionObserver" in window)) {
    allSections.forEach((section) => section.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
      }
    });
  }, { threshold: 0.15 });

  allSections.forEach((section) => observer.observe(section));
}

function updateAnniversaryCounter() {
  if (!hasElements(annYears, annMonths, annDays, annHours, annMinutes, annSeconds)) {
    return;
  }

  const now = new Date();
  const diff = getAgeDifference(anniversaryDate, now);

  setText(annYears, diff.years);
  setText(annMonths, diff.months);
  setText(annDays, diff.days);
  setText(annHours, pad(diff.hours));
  setText(annMinutes, pad(diff.minutes));
  setText(annSeconds, pad(diff.seconds));
}

function getNextBirthdayTarget(monthIndex, day) {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric"
  }).formatToParts(now);
  const year = Number(dateParts.find((part) => part.type === "year").value);
  const month = monthIndex + 1;
  const dayOfMonth = Math.min(day, new Date(Date.UTC(year, month, 0)).getUTCDate());
  const thisYearTarget = new Date(`${year}-${String(month).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}T00:00:00+05:30`);

  if (now < thisYearTarget) {
    return thisYearTarget;
  }

  const nextYear = year + 1;
  const nextDay = Math.min(day, new Date(Date.UTC(nextYear, month, 0)).getUTCDate());
  return new Date(`${nextYear}-${String(month).padStart(2, "0")}-${String(nextDay).padStart(2, "0")}T00:00:00+05:30`);
}

function updateCountdown(targetDate, dayEl, hourEl, minEl, secEl) {
  const now = new Date();
  const diff = targetDate - now;

  if (diff <= 0) {
    setText(dayEl, "0");
    setText(hourEl, "00");
    setText(minEl, "00");
    setText(secEl, "00");
    return;
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  setText(dayEl, days);
  setText(hourEl, pad(hours));
  setText(minEl, pad(minutes));
  setText(secEl, pad(seconds));
}

function updateBirthdayCounter() {
  if (!hasElements(menuriDays, menuriHours, menuriMinutes, menuriSeconds, menuriBirthdayLabel)) {
    return;
  }

  if (typeof window.updateBirthdayPageCountdown === "function") {
    window.updateBirthdayPageCountdown();
    return;
  }

  const birthday = window.coupleProfile?.birthday || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
    updateCountdown(new Date(), menuriDays, menuriHours, menuriMinutes, menuriSeconds);
    setText(menuriBirthdayLabel, "Your birthday countdown is waiting for its date.");
    setText(birthdayCounterTitle, "Your Next Birthday");
    return;
  }

  const [, month, day] = birthday.split("-").map(Number);
  const menuriTarget = getNextBirthdayTarget(month - 1, day);

  updateCountdown(menuriTarget, menuriDays, menuriHours, menuriMinutes, menuriSeconds);

  setText(
    menuriBirthdayLabel,
    `Counting down to ${menuriTarget.toLocaleDateString("en-LK", {
      year: "numeric",
      month: "long",
      day: "numeric"
    })} at 12:00 AM`
  );
  setText(birthdayCounterTitle, `Your Next Birthday`);
}

function updateCurrentBirthdayWish() {
  if (typeof window.updateBirthdayLockedCard === "function") {
    window.updateBirthdayLockedCard();
    return;
  }

  if (!birthdayLocked) return;
  birthdayLocked.classList.remove("hidden");
  birthdaySurprise?.classList.add("hidden");
  setText(birthdayLockCopy, "Your next birthday wish will open at midnight. Opened wishes stay in your history below.");
}

function createHeartBurst(x, y) {
  for (let i = 0; i < 18; i++) {
    const heart = document.createElement("div");
    heart.className = "burst-heart";
    heart.textContent = SOFT_HEARTS[Math.floor(Math.random() * SOFT_HEARTS.length)];
    heart.style.left = `${x}px`;
    heart.style.top = `${y}px`;
    heart.style.setProperty("--x", `${(Math.random() - 0.5) * 260}px`);
    heart.style.setProperty("--y", `${(Math.random() - 0.5) * 260}px`);
    document.body.appendChild(heart);

    setTimeout(() => heart.remove(), 1000);
  }
}

function spawnFloatingHeart() {
  if (!floatingHearts) {
    return;
  }

  const heart = document.createElement("div");
  heart.className = "heart";
  heart.textContent = SOFT_HEARTS[Math.floor(Math.random() * SOFT_HEARTS.length)];
  heart.style.left = `${Math.random() * 100}vw`;
  heart.style.animationDuration = `${6 + Math.random() * 5}s`;
  heart.style.fontSize = `${16 + Math.random() * 16}px`;
  floatingHearts.appendChild(heart);

  setTimeout(() => heart.remove(), 12000);
}

/* =========================
   IDENTITY
   ========================= */
function openIdentityModal() {
  if (!identityModal) {
    return;
  }

  identityModal.classList.remove("hidden");
  identityModal.setAttribute("aria-hidden", "false");
}

function closeIdentityModal() {
  if (!identityModal) {
    return;
  }

  identityModal.classList.add("hidden");
  identityModal.setAttribute("aria-hidden", "true");
}

function setCurrentUser(name) {
  currentUser = name;
  localStorage.setItem("coupleSiteUser", name);
  closeIdentityModal();
}

function ensureIdentity() {
  if (!currentUser) {
    openIdentityModal();
  }
}

/* =========================
   GALLERY
   ========================= */
function showSlide(index) {
  if (!slideImage) {
    return;
  }

  currentSlide = getWrappedIndex(index, galleryImages.length);

  slideImage.src = galleryImages[currentSlide];
  slideImage.alt = `Memory ${currentSlide + 1}`;
}

function startSlideshowAutoPlay() {
  if (!slideshow) {
    return;
  }

  stopSlideshowAutoPlay();
  slideshowInterval = setInterval(() => {
    if (!slideshow.classList.contains("hidden")) {
      showSlide(currentSlide + 1);
    }
  }, 3200);
}

function stopSlideshowAutoPlay() {
  if (slideshowInterval) {
    clearInterval(slideshowInterval);
    slideshowInterval = null;
  }
}

function enableGridView() {
  if (!hasElements(galleryGrid, slideshow)) {
    return;
  }

  galleryGrid.classList.remove("hidden");
  slideshow.classList.add("hidden");
  setGalleryButtonState("grid");
  stopSlideshowAutoPlay();
}

function enableSlideView() {
  if (!hasElements(galleryGrid, slideshow)) {
    return;
  }

  galleryGrid.classList.add("hidden");
  slideshow.classList.remove("hidden");
  setGalleryButtonState("slide");
  showSlide(currentSlide);
  startSlideshowAutoPlay();
}

function handleSwipe() {
  const swipeDistance = touchEndX - touchStartX;

  if (Math.abs(swipeDistance) < 50) {
    return;
  }

  if (swipeDistance < 0) {
    showSlide(currentSlide + 1);
  } else {
    showSlide(currentSlide - 1);
  }
}

/* =========================
   SONG PLAYER
   ========================= */
async function showSong(index, startPlayback = false) {
  if (!hasElements(songPlayer, songTitle, songCounter)) {
    return;
  }

  currentSongIndex = getWrappedIndex(index, songTracks.length);

  const track = songTracks[currentSongIndex];
  const shouldPlay = startPlayback || !songPlayer.paused;
  const playbackStatus = document.getElementById("songPlaybackStatus");
  const requestId = ++songLoadRequestId;

  setText(songTitle, track.title);
  setText(songCounter, `Song ${currentSongIndex + 1} of ${songTracks.length}`);
  setText(playbackStatus, "Loading song…");

  try {
    const response = await fetch(track.file, { cache: "force-cache" });
    if (!response.ok) throw new Error(`The audio request returned ${response.status}.`);
    const audioBytes = await response.arrayBuffer();
    if (requestId !== songLoadRequestId) return;

    const objectUrl = URL.createObjectURL(new Blob([audioBytes], { type: "audio/mpeg" }));
    const previousObjectUrl = currentSongObjectUrl;
    currentSongObjectUrl = objectUrl;
    songPlayer.pause();
    songPlayer.src = objectUrl;

    const metadataReady = new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timeoutId);
        songPlayer.removeEventListener("loadedmetadata", onMetadata);
        songPlayer.removeEventListener("error", onError);
      };
      const onMetadata = () => {
        cleanup();
        if (Number.isFinite(songPlayer.duration) && songPlayer.duration > 0) resolve();
        else reject(new Error("The browser could not read this audio file's duration."));
      };
      const onError = () => {
        cleanup();
        reject(new Error(`The browser reported audio error ${songPlayer.error?.code || "unknown"}.`));
      };
      const timeoutId = setTimeout(() => {
        cleanup();
        reject(new Error("The browser did not finish reading the audio file."));
      }, 30000);
      songPlayer.addEventListener("loadedmetadata", onMetadata, { once: true });
      songPlayer.addEventListener("error", onError, { once: true });
    });
    songPlayer.load();
    if (previousObjectUrl) URL.revokeObjectURL(previousObjectUrl);
    await metadataReady;
    if (requestId !== songLoadRequestId) return;

    setText(playbackStatus, shouldPlay ? "" : "Tap play to listen. Use the arrows to choose a song.");
    if (shouldPlay) {
      try {
        await songPlayer.play();
      } catch (error) {
        console.warn("The selected song could not start playing", error);
        setText(playbackStatus, "Tap play on the audio controls to start this song.");
      }
    }
  } catch (error) {
    if (requestId !== songLoadRequestId) return;
    console.error("Could not load the selected song", error);
    setText(playbackStatus, "This song could not be loaded. Check your connection and try again.");
  }
}

/* =========================
   HISTORY BY DATE
   ========================= */
function renderHistoryDateLabel() {
  if (!historyDateLabel) {
    return;
  }

  const start = getStartOfHistoryWeek(selectedHistoryDate);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const startLabel = start.toLocaleDateString("en-LK", { month: "short", day: "numeric" });
  const endLabel = end.toLocaleDateString("en-LK", { month: "short", day: "numeric", year: "numeric" });
  setText(historyDateLabel, `${startLabel} – ${endLabel}`);
}

function getStartOfHistoryWeek(date) {
  const start = startOfDay(date);
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

function renderHistoryDateSelectors() {
  if (!historyYearSelect || !historyMonthSelect) return;

  const currentYear = new Date().getFullYear();
  const historyYears = allHistoryItems
    .map((item) => new Date(Number(item.timestamp)).getFullYear())
    .filter((year) => Number.isFinite(year) && year >= 1970 && year <= currentYear);
  const firstYear = Math.min(anniversaryDate.getFullYear(), currentYear, ...historyYears);
  historyYearSelect.replaceChildren();
  for (let year = currentYear; year >= firstYear; year -= 1) {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    historyYearSelect.appendChild(option);
  }

  if (!historyMonthSelect.options.length) {
    for (let month = 0; month < 12; month += 1) {
      const option = document.createElement("option");
      option.value = String(month);
      option.textContent = new Intl.DateTimeFormat("en", { month: "long" }).format(new Date(2020, month, 1));
      historyMonthSelect.appendChild(option);
    }
  }

  historyYearSelect.value = String(selectedHistoryMonth.getFullYear());
  historyMonthSelect.value = String(selectedHistoryMonth.getMonth());
  const isCurrentYear = selectedHistoryMonth.getFullYear() === currentYear;
  [...historyMonthSelect.options].forEach((option) => {
    option.disabled = isCurrentYear && Number(option.value) > new Date().getMonth();
  });
}

function selectHistoryMonthOrYear() {
  if (!historyYearSelect || !historyMonthSelect) return;

  const year = Number(historyYearSelect.value);
  let month = Number(historyMonthSelect.value);
  if (year === new Date().getFullYear() && month > new Date().getMonth()) {
    month = new Date().getMonth();
  }
  selectedHistoryMonth = new Date(year, month, 1);
  renderHistoryMonthView();
}

function createHistoryEntry(item) {
  const entry = document.createElement("div");
  entry.className = "history-item";

  const title = document.createElement("div");
  title.className = "history-title";
  title.textContent = `${item.from} ${getHistoryLabel(item.action)}`;

  const time = document.createElement("div");
  time.className = "history-time";
  time.textContent = formatOnlyTime(item.timestamp);
  entry.append(title, time);
  return entry;
}

function renderHistoryCalendarDay(date, parent) {
  const today = startOfDay(new Date());
  const isFuture = startOfDay(date) > today;
  const card = document.createElement("article");
  card.className = "history-month-day";

  const dateHeading = document.createElement("div");
  dateHeading.className = "history-month-date history-week-date";

  const dateText = document.createElement("span");
  dateText.textContent = date.toLocaleDateString("en-LK", { weekday: "long", month: "long", day: "numeric" });
  dateHeading.appendChild(dateText);
  card.appendChild(dateHeading);

  const actions = allHistoryItems
    .filter((item) => sameDay(new Date(item.timestamp), date))
    .sort((a, b) => b.timestamp - a.timestamp);
  if (!actions.length) {
    const empty = document.createElement("p");
    empty.className = "history-month-empty";
    empty.textContent = isFuture ? "No actions yet." : "No love actions on this day.";
    card.appendChild(empty);
  } else {
    const entries = document.createElement("div");
    entries.className = "history-month-entries";
    actions.forEach((item) => entries.appendChild(createHistoryEntry(item)));
    card.appendChild(entries);
  }
  parent.appendChild(card);
}

function renderHistoryWeekView() {
  if (!historyWeekList) return;
  renderHistoryDateLabel();
  historyWeekList.replaceChildren();
  const start = getStartOfHistoryWeek(selectedHistoryDate);
  for (let offset = 0; offset < 7; offset += 1) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    renderHistoryCalendarDay(date, historyWeekList);
  }

  const currentWeek = getStartOfHistoryWeek(new Date());
  const selectedWeek = getStartOfHistoryWeek(selectedHistoryDate);
  const nextDisabled = selectedWeek >= currentWeek;
  if (historyNextBtn) {
    historyNextBtn.disabled = nextDisabled;
    historyNextBtn.style.opacity = nextDisabled ? "0.5" : "1";
    historyNextBtn.style.cursor = nextDisabled ? "not-allowed" : "pointer";
  }
}

function renderHistoryMonthView() {
  if (!historyMonthList || !historyMonthLabel) return;

  renderHistoryDateSelectors();
  const year = selectedHistoryMonth.getFullYear();
  const month = selectedHistoryMonth.getMonth();
  setText(historyMonthLabel, new Intl.DateTimeFormat("en-LK", { month: "long", year: "numeric" }).format(selectedHistoryMonth));
  historyMonthList.replaceChildren();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    renderHistoryCalendarDay(date, historyMonthList);
  }
}

function setHistoryView(view) {
  historyView = view;
  const isMonth = view === "month";
  historyWeekView?.classList.toggle("hidden", isMonth);
  historyMonthView?.classList.toggle("hidden", !isMonth);
  historyWeekViewBtn?.classList.toggle("is-active", !isMonth);
  historyMonthViewBtn?.classList.toggle("is-active", isMonth);
  historyWeekViewBtn?.setAttribute("aria-pressed", String(!isMonth));
  historyMonthViewBtn?.setAttribute("aria-pressed", String(isMonth));

  if (isMonth) {
    selectedHistoryMonth = new Date(selectedHistoryDate.getFullYear(), selectedHistoryDate.getMonth(), 1);
    renderHistoryMonthView();
  } else {
    renderHistoryWeekView();
  }
}

function goToPreviousHistoryDate() {
  if (!historyWeekList) return;

  selectedHistoryDate = new Date(
    selectedHistoryDate.getFullYear(),
    selectedHistoryDate.getMonth(),
    selectedHistoryDate.getDate() - 7
  );
  renderHistoryWeekView();
}

function goToNextHistoryDate() {
  if (!historyWeekList) return;
  const nextDate = new Date(
    selectedHistoryDate.getFullYear(),
    selectedHistoryDate.getMonth(),
    selectedHistoryDate.getDate() + 7
  );

  if (getStartOfHistoryWeek(nextDate) <= getStartOfHistoryWeek(new Date())) {
    selectedHistoryDate = nextDate;
    renderHistoryWeekView();
  }
}

function goToTodayHistory() {
  if (!historyWeekList) return;

  selectedHistoryDate = startOfDay(new Date());
  renderHistoryWeekView();
}

function openHistoryModalPanel() {
  if (!historyModal) {
    return;
  }

  closeMobileMenu();
  document.body.classList.add("history-modal-open");
  historyModal.classList.remove("hidden");
  historyModal.setAttribute("aria-hidden", "false");
  if (historyView === "month") renderHistoryMonthView();
  else renderHistoryWeekView();
}

function closeHistoryModalPanel() {
  if (!historyModal) {
    return;
  }

  document.body.classList.remove("history-modal-open");
  historyModal.classList.add("hidden");
  historyModal.setAttribute("aria-hidden", "true");
}

/* =========================
   PUZZLE
   ========================= */
function updatePuzzlePhotoMeta() {
  if (puzzlePhotoTitle) {
    const number = document.createElement("span");
    number.className = "puzzle-photo-index";
    number.textContent = String(currentPuzzleImageIndex + 1);
    puzzlePhotoTitle.replaceChildren(document.createTextNode("Puzzle Photo "), number);
  }

  if (puzzlePreview) {
    puzzlePreview.src = puzzleImages[currentPuzzleImageIndex];
    puzzlePreview.alt = `Puzzle photo ${currentPuzzleImageIndex + 1}`;
  }
}

function createSolvedOrder() {
  return Array.from({ length: totalTiles }, (_, index) => index);
}

function shuffleArray(arr) {
  const copy = [...arr];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function renderPuzzle() {
  if (!puzzleBoard) {
    return;
  }

  puzzleBoard.innerHTML = "";

  tilesOrder.forEach((pieceIndex, boardIndex) => {
    const tile = document.createElement("div");
    const row = Math.floor(pieceIndex / gridSize);
    const col = pieceIndex % gridSize;

    tile.className = "tile";
    tile.dataset.boardIndex = boardIndex;
    tile.dataset.pieceIndex = pieceIndex;
    tile.setAttribute("role", "button");
    tile.setAttribute("tabindex", "0");
    tile.setAttribute("aria-label", `Puzzle piece ${boardIndex + 1}`);
    tile.setAttribute("aria-pressed", String(selectedIndex === boardIndex));
    tile.style.backgroundImage = `url("${puzzleImages[currentPuzzleImageIndex]}")`;
    tile.style.backgroundPosition = `${col * 50}% ${row * 50}%`;

    if (selectedIndex === boardIndex) {
      tile.classList.add("selected");
    }

    tile.addEventListener("click", () => handleTileClick(boardIndex));
    tile.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleTileClick(boardIndex);
        requestAnimationFrame(() => {
          puzzleBoard.querySelector(`[data-board-index="${boardIndex}"]`)?.focus();
        });
      }
    });

    puzzleBoard.appendChild(tile);
  });
}

function handleTileClick(index) {
  if (!puzzleBoard) {
    return;
  }

  if (selectedIndex === null) {
    selectedIndex = index;
    renderPuzzle();
    return;
  }

  if (selectedIndex === index) {
    selectedIndex = null;
    renderPuzzle();
    return;
  }

  [tilesOrder[selectedIndex], tilesOrder[index]] = [tilesOrder[index], tilesOrder[selectedIndex]];
  selectedIndex = null;
  renderPuzzle();
  checkPuzzleSolved();
}

function checkPuzzleSolved() {
  if (!hasElements(puzzleMessage, finalMessage)) {
    return;
  }

  const solved = tilesOrder.every((value, index) => value === index);

  if (solved) {
    setText(puzzleMessage, "Puzzle completed successfully.");
    finalMessage.classList.remove("hidden");
    createHeartBurst(window.innerWidth / 2, window.innerHeight / 2);
  } else {
    finalMessage.classList.add("hidden");
    setText(puzzleMessage, "Complete the photo puzzle to unlock the sweet message.");
  }
}

function resetPuzzle() {
  if (!puzzleBoard) {
    return;
  }

  tilesOrder = initialTilesOrder.length ? [...initialTilesOrder] : createSolvedOrder();
  selectedIndex = null;

  if (finalMessage) {
    finalMessage.classList.add("hidden");
  }

  setText(puzzleMessage, "Complete the photo puzzle to unlock the sweet message.");
  renderPuzzle();
}

function initPuzzleShuffled() {
  if (!puzzleBoard) {
    return;
  }

  const solved = createSolvedOrder();
  let shuffled = shuffleArray(solved);

  while (shuffled.every((value, index) => value === index)) {
    shuffled = shuffleArray(solved);
  }

  tilesOrder = shuffled;
  initialTilesOrder = [...shuffled];
  selectedIndex = null;

  if (finalMessage) {
    finalMessage.classList.add("hidden");
  }

  setText(puzzleMessage, "Complete the photo puzzle to unlock the sweet message.");
  renderPuzzle();
}

function showPuzzlePhoto(index) {
  if (!puzzleBoard) {
    return;
  }

  currentPuzzleImageIndex = getWrappedIndex(index, puzzleImages.length);
  updatePuzzlePhotoMeta();
  initPuzzleShuffled();
}

/* =========================
   FIREBASE
   ========================= */
function getActionLabel(action) {
  const map = {
    wantHug: `wants a hug ${HEART_ICON}`,
    wantKiss: "wants a kiss",
    wantTo: "wants to cuddle",
    missYou: "misses you",
    loveYou: `loves you ${HEART_ICON}`,
    killYou: "wants to kill"
  };

  return map[action] || action;
}

function getHistoryLabel(action) {
  const map = {
    wantHug: "wanted a hug",
    wantKiss: "wanted a kiss",
    wantTo: "wanted to cuddle",
    missYou: "missed you",
    loveYou: "said love you",
    killYou: "wanted to kill"
  };

  return map[action] || action;
}

function showLiveNotification(title, text) {
  if (!hasElements(liveNotification, notificationTitle, notificationText)) {
    return;
  }

  setText(notificationTitle, title);
  setText(notificationText, text);
  liveNotification.classList.remove("hidden");

  setTimeout(() => {
    liveNotification.classList.add("hidden");
  }, 3500);
}

function renderCounts(counts) {
  setText(countWantHug, counts.wantHug || 0);
  setText(countWantKiss, counts.wantKiss || 0);
  setText(countWantTo, counts.wantTo || 0);
  setText(countMissYou, counts.missYou || 0);
  setText(countLoveYou, counts.loveYou || 0);
  setText(countKillYou, counts.killYou || 0);
}

async function sendLoveAction(action) {
  if (!firebaseReady || !db) {
    alert("Firebase is not configured yet. Add your Firebase config first.");
    return;
  }

  if (!currentUser) {
    openIdentityModal();
    return;
  }

  const historyRef = push(ref(db, "loveHistory"));
  const payload = {
    action,
    from: currentUser,
    timestamp: Date.now()
  };

  await set(historyRef, payload);

  await runTransaction(ref(db, `loveCounts/${action}`), (currentValue) => {
    return (currentValue || 0) + 1;
  });
}

function setupFirebase() {
  const needsFirebase = Boolean(
    actionButtons.length ||
    firebaseStatus ||
    historyWeekList ||
    liveNotification ||
    countWantHug ||
    countWantKiss ||
    countWantTo ||
    countMissYou ||
    countLoveYou ||
    countKillYou
  );

  if (!needsFirebase) {
    return;
  }

  if (!firebaseReady) {
    setText(firebaseStatus, "Firebase status: add your real config in script.js");
    renderCounts({
      wantHug: 0,
      wantKiss: 0,
      wantTo: 0,
      missYou: 0,
      loveYou: 0,
      killYou: 0
    });
    return;
  }

  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  db = getDatabase(app);

  setText(firebaseStatus, "Firebase status: connected");

  onValue(ref(db, "loveCounts"), (snapshot) => {
    const counts = snapshot.val() || {};
    renderCounts(counts);
  });

  onValue(ref(db, "loveHistory"), (snapshot) => {
    const data = snapshot.val() || {};
    allHistoryItems = Object.entries(data).map(([id, value]) => ({ id, ...value }));

    if (historyView === "month") renderHistoryMonthView();
    else renderHistoryWeekView();

    const sorted = [...allHistoryItems].sort((a, b) => b.timestamp - a.timestamp);
    if (!sorted.length) {
      return;
    }

    const newest = sorted[0];

    if (lastSeenHistoryId === null) {
      lastSeenHistoryId = newest.id;
      return;
    }

    if (newest.id !== lastSeenHistoryId) {
      lastSeenHistoryId = newest.id;

      if (newest.from !== currentUser && currentUser) {
        showLiveNotification(
          `${newest.from} ${getActionLabel(newest.action)}`,
          formatFriendlyTime(newest.timestamp)
        );
      }
    }
  });
}

/* =========================
   EVENTS
   ========================= */
function setupEventListeners() {
  if (gridViewBtn) {
    gridViewBtn.addEventListener("click", enableGridView);
  }

  if (slideViewBtn) {
    slideViewBtn.addEventListener("click", enableSlideView);
  }

  if (prevSlide) {
    prevSlide.addEventListener("click", () => showSlide(currentSlide - 1));
  }

  if (nextSlide) {
    nextSlide.addEventListener("click", () => showSlide(currentSlide + 1));
  }

  if (slideImage) {
    slideImage.addEventListener("touchstart", (event) => {
      touchStartX = event.changedTouches[0].screenX;
    }, { passive: true });

    slideImage.addEventListener("touchend", (event) => {
      touchEndX = event.changedTouches[0].screenX;
      handleSwipe();
    }, { passive: true });
  }

  if (prevSongBtn) {
    prevSongBtn.addEventListener("click", () => showSong(currentSongIndex - 1, true));
  }

  if (nextSongBtn) {
    nextSongBtn.addEventListener("click", () => showSong(currentSongIndex + 1, true));
  }

  if (songPlayer) {
    const playbackStatus = document.getElementById("songPlaybackStatus");
    songPlayer.addEventListener("playing", () => setText(playbackStatus, ""));
  }

  if (prevPuzzleBtn) {
    prevPuzzleBtn.addEventListener("click", () => showPuzzlePhoto(currentPuzzleImageIndex - 1));
  }

  if (nextPuzzleBtn) {
    nextPuzzleBtn.addEventListener("click", () => showPuzzlePhoto(currentPuzzleImageIndex + 1));
  }

  if (shuffleBtn) {
    shuffleBtn.addEventListener("click", initPuzzleShuffled);
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", resetPuzzle);
  }

  if (heartBurstBtn) {
    heartBurstBtn.addEventListener("click", (event) => {
      const rect = event.target.getBoundingClientRect();
      createHeartBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
    });
  }

  if (openHistoryBtn) {
    openHistoryBtn.addEventListener("click", openHistoryModalPanel);
  }

  if (closeHistoryModal) {
    closeHistoryModal.addEventListener("click", closeHistoryModalPanel);
  }

  if (historyModal) {
    historyModal.addEventListener("click", (event) => {
      if (event.target === historyModal) {
        closeHistoryModalPanel();
      }
    });
  }

  if (chooseSasiru) {
    chooseSasiru.addEventListener("click", () => setCurrentUser("Sasiru"));
  }

  if (chooseMenuri) {
    chooseMenuri.addEventListener("click", () => setCurrentUser("Menuri"));
  }

  if (historyPrevBtn) {
    historyPrevBtn.addEventListener("click", goToPreviousHistoryDate);
  }

  if (historyNextBtn) {
    historyNextBtn.addEventListener("click", goToNextHistoryDate);
  }

  if (historyTodayBtn) {
    historyTodayBtn.addEventListener("click", goToTodayHistory);
  }

  historyWeekViewBtn?.addEventListener("click", () => setHistoryView("week"));
  historyMonthViewBtn?.addEventListener("click", () => setHistoryView("month"));
  historyYearSelect?.addEventListener("change", selectHistoryMonthOrYear);
  historyMonthSelect?.addEventListener("change", selectHistoryMonthOrYear);

  if (hasElements(menuToggle, mobileNav)) {
    menuToggle.addEventListener("click", () => {
      setMenuOpenState(!mobileNav.classList.contains("show"));
    });

    mobileNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        closeMobileMenu();
      });
    });

    document.addEventListener("click", (event) => {
      if (!mobileNav.classList.contains("show")) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      if (menuToggle.contains(target) || mobileNav.contains(target)) {
        return;
      }

      closeMobileMenu();
    });
  }

  window.addEventListener("resize", () => {
    if (window.innerWidth > 1024) {
      closeMobileMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeHistoryModalPanel();
      closeMobileMenu();
    }

    if (slideshow && !slideshow.classList.contains("hidden")) {
      if (event.key === "ArrowLeft") {
        showSlide(currentSlide - 1);
      }

      if (event.key === "ArrowRight") {
        showSlide(currentSlide + 1);
      }
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopSlideshowAutoPlay();
    } else if (slideshow && !slideshow.classList.contains("hidden")) {
      startSlideshowAutoPlay();
    }
  });

  actionButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await sendLoveAction(button.dataset.action);
      } catch (error) {
        console.error(error);
        alert("Something went wrong while sending the love action.");
      }
    });
  });
}

/* =========================
   INIT
   ========================= */
function init() {
  selectedHistoryDate = startOfDay(new Date());

  setupSectionReveal();

  if (actionButtons.length) {
    ensureIdentity();
  }

  updateAnniversaryCounter();
  updateBirthdayCounter();
  updateCurrentBirthdayWish();
  renderHistoryWeekView();
  setupEventListeners();
  setupFirebase();

  if (slideshow) {
    enableSlideView();
  }

  if (songPlayer) {
    showSong(currentSongIndex);
  }

  if (puzzleBoard) {
    showPuzzlePhoto(currentPuzzleImageIndex);
  }

  if (annYears || menuriDays || birthdayLocked) {
    setInterval(() => {
      updateAnniversaryCounter();
      updateBirthdayCounter();
      updateCurrentBirthdayWish();
    }, 1000);
  }

  if (floatingHearts) {
    setInterval(spawnFloatingHeart, 1100);
  }
}

init();
