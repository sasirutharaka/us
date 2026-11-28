import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  getDatabase,
  ref,
  get,
  set,
  update,
  push,
  remove,
  onValue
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

const relationshipStartDate = "2025-03-01";
const coupleTimeZone = "Asia/Colombo";
const coupleMidnightOffset = "+05:30";
window.coupleRelationshipStartDate = relationshipStartDate;

const firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getDatabase(firebaseApp);
const loginForm = document.getElementById("loginForm");
const logoutBtn = document.getElementById("logoutBtn");
const loginMessage = document.getElementById("loginMessage");
const featuredPhotoLimit = 3;
const maxPhotoFileBytes = 12 * 1024 * 1024;
const maxPhotoDataChars = 1_250_000;
const placeholderPhoto = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'%3E%3Cdefs%3E%3ClinearGradient id='g' x2='1' y2='1'%3E%3Cstop stop-color='%232b2442'/%3E%3Cstop offset='1' stop-color='%23784f6a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='600' fill='url(%23g)'/%3E%3Ctext x='400' y='330' text-anchor='middle' font-size='92' fill='%23f6c8bd'%3E%E2%99%A5%3C/text%3E%3C/svg%3E";

let context = null;
let authRequestInProgress = false;
let legacyLoaded = false;
let savedMessageRefreshTimer = null;
let sharedPhotoSettingsUnsubscribe = null;
let sharedMemoriesUnsubscribe = null;

function getMessageDemoMode() {
  const mode = new URLSearchParams(window.location.search).get("demo");
  return ["locked", "unlocked", "history"].includes(mode) ? mode : null;
}

function setMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("form-message-error", isError);
  element.classList.toggle("form-message-success", !isError && Boolean(message));
}

function setBusy(form, busy) {
  if (!form) return;
  form.querySelectorAll("button, input, select, textarea").forEach((control) => {
    control.disabled = busy;
  });
}

function explainAuthError(error) {
  const code = error?.code || "";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return "That email and password did not match. Check them and try again.";
  }
  if (code.includes("email-already-in-use")) return "An account already uses that email. Try signing in instead.";
  if (code.includes("weak-password")) return "Choose a password with at least 6 characters.";
  if (code.includes("invalid-email")) return "Enter a valid email address.";
  if (code.includes("network-request-failed")) return "You appear to be offline. Check your connection and try again.";
  return "That request could not be completed. Check your details and try again.";
}

async function getMember(uid) {
  const memberSnapshot = await get(ref(db, `coupleMembers/${uid}`));
  if (!memberSnapshot.exists()) return null;

  const member = memberSnapshot.val();
  if (!member.partnerUid || !member.profileName) return null;
  const partnerSnapshot = await get(ref(db, `coupleMembers/${member.partnerUid}`));
  if (!partnerSnapshot.exists()) return null;
  const partner = partnerSnapshot.val();
  if (partner.partnerUid !== uid) return null;

  return { member, partner };
}

async function routeSignedInUser(user, messageElement = loginMessage) {
  try {
    const pair = await getMember(user.uid);
    if (!pair) {
      await signOut(auth);
      setMessage(messageElement, "This account is not linked to the two profiles yet. Finish the setup steps in README.md.", true);
      return false;
    }
    window.location.replace("index.html");
    return true;
  } catch (error) {
    console.error("Could not check profile access", error);
    setMessage(messageElement, "Could not read your linked profile from Firebase. Check the Realtime Database rules and connection, then try again.", true);
    return false;
  }
}

function setupLoginPage() {
  const reason = new URLSearchParams(window.location.search).get("reason");
  if (reason === "not-linked") {
    setMessage(loginMessage, "This account is not linked to either profile yet. Finish the account setup in README.md.", true);
  } else if (reason === "database-error") {
    setMessage(loginMessage, "Your account signed in, but Firebase blocked a profile-data read. Publish the current database.rules.json rules in Realtime Database, then sign in again.", true);
  }

  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (authRequestInProgress) return;
    const email = document.getElementById("loginEmail")?.value.trim();
    const password = document.getElementById("loginPassword")?.value;
    authRequestInProgress = true;
    setBusy(loginForm, true);
    setMessage(loginMessage, "Signing in…");

    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      await routeSignedInUser(credential.user);
    } catch (error) {
      setMessage(loginMessage, explainAuthError(error), true);
    } finally {
      authRequestInProgress = false;
      setBusy(loginForm, false);
    }
  });

  onAuthStateChanged(auth, async (user) => {
    if (user && !authRequestInProgress) await routeSignedInUser(user);
  });
}

function asList(value) {
  return value && typeof value === "object" ? Object.entries(value).map(([key, item]) => ({ id: key, ...item })) : [];
}

function normalizeMessages(value, type) {
  return asList(value)
    .filter((item) => item && item.body && /^\d{4}-\d{2}-\d{2}$/.test(item.unlockDate || ""))
    .map((item) => {
      const parsedUnlockAt = item.unlockAt ? Number(item.unlockAt) : sharedMidnightFromDateKey(item.unlockDate);
      return {
        ...item,
        type: item.messageType || type,
        text: item.body,
        title: item.title || "A message from your person",
        unlockAt: parsedUnlockAt,
        hasUnlockAt: Number.isFinite(Number(item.unlockAt)) && Number(item.unlockAt) > 0
      };
    })
    .filter((item) => Number.isFinite(item.unlockAt))
    .sort((a, b) => String(a.unlockDate).localeCompare(String(b.unlockDate)));
}

async function readProfile(uid, displayName, createIfMissing = true) {
  const profileRef = ref(db, `coupleProfiles/${uid}`);
  const snapshot = await get(profileRef);
  if (snapshot.exists()) return { ...snapshot.val(), displayName: snapshot.val().displayName || displayName };

  const emptyProfile = { displayName, birthday: "", featuredPhotoIds: [], updatedAt: Date.now() };
  if (!createIfMissing) return emptyProfile;
  await set(profileRef, emptyProfile);
  return emptyProfile;
}

async function readOptionalValue(databaseRef) {
  try {
    return await get(databaseRef);
  } catch (error) {
    if (isPermissionDenied(error)) return null;
    throw error;
  }
}

async function readUnlockedMilestoneMessages(collection, editorUid, recipientUid, type, birthday) {
  const currentYear = Number(getCoupleDateParts(new Date()).year);
  let firstYear;
  let month;
  let day;

  if (type === "birthday") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday || "")) return [];
    [firstYear, month, day] = birthday.split("-").map(Number);
  } else {
    [firstYear, month, day] = relationshipStartDate.split("-").map(Number);
  }

  const now = Date.now();
  const dateKeys = [];
  for (let year = firstYear; year <= currentYear; year += 1) {
    const occasion = birthdayDateInYear(year, month, day);
    if (occasion.getTime() <= now) dateKeys.push(dateToLocalIso(occasion));
  }

  const results = await Promise.allSettled(dateKeys.map((date) =>
    get(ref(db, `${collection}/${editorUid}/${recipientUid}/${date}`))
  ));
  const readFailure = results.find((result) => result.status === "rejected" && !isPermissionDenied(result.reason));
  if (readFailure) throw readFailure.reason;
  return results.flatMap((result) =>
    result.status === "fulfilled" && result.value.exists()
      ? normalizeMessages({ [result.value.key]: result.value.val() }, type)
      : []
  );
}

function isPermissionDenied(error) {
  const details = `${error?.code || ""} ${error?.message || ""}`.toLowerCase();
  return details.includes("permission_denied") || details.includes("permission denied");
}

function normalizeIdList(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (value && typeof value === "object") return Object.values(value).filter(Boolean);
  return [];
}

async function loadContext(user) {
  const pair = await getMember(user.uid);
  if (!pair) return null;

  const { member, partner } = pair;
  const demoMode = getMessageDemoMode();
  const isBirthdayPage = Boolean(document.getElementById("birthdayMessageShelf"));
  const isAnniversaryPage = Boolean(document.getElementById("anniversaryMessageShelf"));
  const needsBirthdayMessages = Boolean(document.getElementById("menuri-days") || isBirthdayPage) && !(demoMode && isBirthdayPage);
  const needsAnniversaryMessages = isAnniversaryPage && !demoMode;
  const needsOutgoingMessages = Boolean(document.getElementById("birthdayMessageForm"));
  const needsMemories = Boolean(
    document.getElementById("galleryGrid") ||
    document.getElementById("photoManagerGrid") ||
    document.getElementById("puzzle") ||
    document.querySelector(".photo-collage")
  );
  const needsPartnerProfile = needsOutgoingMessages || needsMemories;
  const coupleSettingsUid = [user.uid, member.partnerUid].sort()[0];
  const profile = await readProfile(user.uid, member.profileName);
  const [partnerProfile, incomingBirthdayMessages, outgoingBirthdaySnapshot, incomingAnniversaryMessages, outgoingAnniversarySnapshot, memoriesSnapshot, coupleSettingsSnapshot] = await Promise.all([
    needsPartnerProfile
      ? readProfile(member.partnerUid, partner.profileName, false)
      : Promise.resolve({ displayName: partner.profileName, birthday: "", featuredPhotoIds: [] }),
    needsBirthdayMessages
      ? readUnlockedMilestoneMessages("birthdayMessages", member.partnerUid, user.uid, "birthday", profile.birthday)
      : Promise.resolve([]),
    needsOutgoingMessages ? get(ref(db, `birthdayMessages/${user.uid}/${member.partnerUid}`)) : Promise.resolve(null),
    needsAnniversaryMessages
      ? readUnlockedMilestoneMessages("anniversaryMessages", member.partnerUid, user.uid, "anniversary")
      : Promise.resolve([]),
    needsOutgoingMessages ? readOptionalValue(ref(db, `anniversaryMessages/${user.uid}/${member.partnerUid}`)) : Promise.resolve(null),
    needsMemories ? get(ref(db, "memories")) : Promise.resolve(null),
    needsMemories ? readOptionalValue(ref(db, `coupleSettings/${coupleSettingsUid}`)) : Promise.resolve(null)
  ]);

  const memories = asList(memoriesSnapshot?.val()).filter((item) => item.thumbnailData);
  const savedPhotoSettings = coupleSettingsSnapshot?.val() || {};
  const legacyFeaturedIds = normalizeIdList(profile.featuredPhotoIds).length
    ? normalizeIdList(profile.featuredPhotoIds)
    : normalizeIdList(partnerProfile.featuredPhotoIds);
  profile.featuredPhotoIds = normalizeIdList(profile.featuredPhotoIds);
  partnerProfile.featuredPhotoIds = normalizeIdList(partnerProfile.featuredPhotoIds);
  context = {
    user,
    member,
    partner,
    profile,
    partnerProfile,
    coupleSettingsUid,
    coupleSettings: {
      featuredPhotoIds: savedPhotoSettings.featuredPhotoIds !== undefined
        ? normalizeIdList(savedPhotoSettings.featuredPhotoIds)
        : legacyFeaturedIds,
      puzzlePhotoIds: normalizeIdList(savedPhotoSettings.puzzlePhotoIds)
    },
    photoSettingsLoaded: needsMemories,
    incomingBirthdayMessages,
    incomingAnniversaryMessages,
    outgoingMessages: [
      ...normalizeMessages(outgoingBirthdaySnapshot?.val(), "birthday"),
      ...normalizeMessages(outgoingAnniversarySnapshot?.val(), "anniversary")
    ],
    memories
  };

  localStorage.setItem("coupleSiteUser", member.profileName);
  window.coupleProfile = profile;
  window.couplePartnerProfile = partnerProfile;
  window.coupleBirthdayMessages = context.incomingBirthdayMessages;
  window.coupleAnniversaryMessages = context.incomingAnniversaryMessages;
  window.coupleGalleryImages = memories.map((item) => item.thumbnailData);
  refreshGlobalPhotoSelections();
  document.querySelectorAll("#navProfileName").forEach((element) => {
    element.textContent = profile.displayName || member.profileName;
  });
  document.querySelectorAll("#profilePageGreeting").forEach((element) => {
    if (element.matches("h1")) element.textContent = `${profile.displayName || member.profileName}'s space`;
    else element.textContent = `${profile.displayName || member.profileName}'s private love journal`;
  });
  return context;
}

function getCoupleDateParts(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: coupleTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map(({ type, value }) => [type, value]));
}

function dateToLocalIso(date) {
  const { year, month, day } = getCoupleDateParts(date);
  return `${year}-${month}-${day}`;
}

function birthdayDateInYear(year, month, day) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const date = `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
  return new Date(`${date}T00:00:00${coupleMidnightOffset}`);
}

function sharedMidnightFromDateKey(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return Number.NaN;
  const [year, month, day] = date.split("-").map(Number);
  return birthdayDateInYear(year, month, day).getTime();
}

function addCalendarMonthsToDateKey(dateKey, months) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey || "")) return "";
  const [year, month, day] = dateKey.split("-").map(Number);
  const monthIndex = year * 12 + month - 1 + months;
  const targetYear = Math.floor(monthIndex / 12);
  const targetMonth = (monthIndex % 12) + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  return dateToLocalIso(birthdayDateInYear(targetYear, targetMonth, Math.min(day, lastDay)));
}

function getLatestOccasionDateKey(type, now = Date.now()) {
  let year;
  let month;
  let day;
  if (type === "birthday") {
    const birthday = context?.profile?.birthday || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return "";
    [year, month, day] = birthday.split("-").map(Number);
  } else {
    [year, month, day] = relationshipStartDate.split("-").map(Number);
  }

  const currentYear = Number(getCoupleDateParts(new Date(now)).year);
  let occasion = birthdayDateInYear(currentYear, month, day);
  if (occasion.getTime() > now) occasion = birthdayDateInYear(currentYear - 1, month, day);
  if (type === "anniversary" && occasion.getTime() < birthdayDateInYear(year, month, day).getTime()) return "";
  if (type === "birthday" && occasion.getTime() < birthdayDateInYear(year, month, day).getTime()) return "";
  return dateToLocalIso(occasion);
}

function getCurrentOccasionWish(type) {
  if (context?.messageDemo?.type === type) {
    return context.messageDemo.mode === "unlocked" ? context.messageDemo.message : null;
  }
  const now = Date.now();
  const dateKey = getLatestOccasionDateKey(type, now);
  if (!dateKey) return null;
  const hideAt = sharedMidnightFromDateKey(addCalendarMonthsToDateKey(dateKey, 7));
  if (now >= hideAt) return null;
  const messages = type === "anniversary" ? context.incomingAnniversaryMessages : context.incomingBirthdayMessages;
  return messages.find((item) => item.unlockDate === dateKey && item.unlockAt <= now) || null;
}

function createMessageDemoSample(type, mode) {
  const now = Date.now();
  const latestDate = getLatestOccasionDateKey(type, now) || dateToLocalIso(new Date(now));
  let unlockDate = latestDate;
  if (mode === "history") {
    const [year, month, day] = latestDate.split("-").map(Number);
    unlockDate = dateToLocalIso(birthdayDateInYear(year - 1, month, day));
  }

  const isBirthday = type === "birthday";
  return {
    id: `demo-${type}-${mode}`,
    editorUid: context.member.partnerUid,
    recipientUid: context.user.uid,
    messageType: type,
    type,
    title: isBirthday ? "A little birthday surprise" : "Another year with you",
    body: isBirthday
      ? "Happy birthday, my love. You make ordinary days feel special, and I’m grateful for every moment we share. I hope your day is full of smiles, warmth, and all the love you deserve."
      : "Another year of choosing each other, making memories, and growing closer. I’m so lucky to share this story with you. Happy anniversary, my love. Here’s to every chapter still ahead of us. ",
    unlockDate,
    unlockAt: sharedMidnightFromDateKey(unlockDate),
    updatedAt: now,
    hasUnlockAt: true
  };
}

function renderMessageDemoBanner(type, mode) {
  const page = document.querySelector(".page-shell");
  if (!page) return;

  const banner = document.createElement("aside");
  banner.className = "message-demo-banner";
  banner.setAttribute("role", "status");

  const copy = document.createElement("p");
  copy.textContent = `Sample ${type} wish preview · nothing is written to Firebase.`;
  banner.appendChild(copy);

  const controls = document.createElement("div");
  controls.className = "message-demo-controls";
  [
    ["locked", "Locked"],
    ["unlocked", "Unlocked"],
    ["history", "History"]
  ].forEach(([stage, label]) => {
    const link = document.createElement("a");
    link.href = `${window.location.pathname}?demo=${stage}`;
    link.textContent = label;
    if (stage === mode) {
      link.setAttribute("aria-current", "page");
    }
    controls.appendChild(link);
  });

  const close = document.createElement("a");
  close.href = window.location.pathname;
  close.textContent = "Exit demo";
  controls.appendChild(close);
  banner.appendChild(controls);
  page.prepend(banner);
}

function applyMessageDemo() {
  const mode = getMessageDemoMode();
  const type = document.getElementById("birthdayMessageShelf")
    ? "birthday"
    : (document.getElementById("anniversaryMessageShelf") ? "anniversary" : null);
  if (!mode || !type) return;

  const message = mode === "locked" ? null : createMessageDemoSample(type, mode);
  context.messageDemo = { mode, type, message };
  const sampleMessages = message ? [message] : [];
  if (type === "birthday") context.incomingBirthdayMessages = sampleMessages;
  else context.incomingAnniversaryMessages = sampleMessages;

  window.coupleBirthdayMessages = context.incomingBirthdayMessages;
  window.coupleAnniversaryMessages = context.incomingAnniversaryMessages;
  renderMessageDemoBanner(type, mode);
}

function nextDateForMonthDay(month, day) {
  const now = new Date();
  const today = getCoupleDateParts(now);
  let date = birthdayDateInYear(Number(today.year), month, day);
  if (date.getTime() <= now.getTime()) date = birthdayDateInYear(Number(today.year) + 1, month, day);
  return date;
}

function birthdayOrdinal(age) {
  const remainder100 = age % 100;
  const suffix = remainder100 >= 11 && remainder100 <= 13
    ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" }[age % 10] || "th");
  return `${age}${suffix}`;
}

function displayDate(date) {
  return new Date(`${date}T00:00:00${coupleMidnightOffset}`).toLocaleDateString("en-LK", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: coupleTimeZone
  });
}

function getNextBirthdaySchedule(birthday) {
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return null;
  const [birthYear, month, day] = birthday.split("-").map(Number);
  const date = nextDateForMonthDay(month, day);
  const dateValue = dateToLocalIso(date);
  const age = Number(dateValue.slice(0, 4)) - birthYear;
  return {
    type: "birthday",
    date: dateValue,
    unlockAt: date.getTime(),
    label: `${birthdayOrdinal(age)} birthday · ${displayDate(dateValue)}`
  };
}

function getNextAnniversarySchedule() {
  const [startYear, month, day] = relationshipStartDate.split("-").map(Number);
  const date = nextDateForMonthDay(month, day);
  const dateValue = dateToLocalIso(date);
  const anniversaryNumber = Number(dateValue.slice(0, 4)) - startYear;
  return {
    type: "anniversary",
    date: dateValue,
    unlockAt: date.getTime(),
    label: `${birthdayOrdinal(anniversaryNumber)} anniversary · ${displayDate(dateValue)}`
  };
}

function getNextMessageSchedule(type) {
  if (type === "anniversary") return getNextAnniversarySchedule();
  return getNextBirthdaySchedule(context.partnerProfile.birthday);
}

function messageMilestoneLabel(type, date, birthday = context.partnerProfile.birthday) {
  if (type === "birthday" && /^\d{4}-\d{2}-\d{2}$/.test(birthday || "") && date.slice(5) === birthday.slice(5)) {
    const age = Number(date.slice(0, 4)) - Number(birthday.slice(0, 4));
    if (age > 0) return `${birthdayOrdinal(age)} birthday · ${displayDate(date)}`;
  }
  if (type === "anniversary") {
    const anniversaryNumber = Number(date.slice(0, 4)) - Number(relationshipStartDate.slice(0, 4));
    if (anniversaryNumber > 0) return `${birthdayOrdinal(anniversaryNumber)} anniversary · ${displayDate(date)}`;
  }
  return `${type === "anniversary" ? "Anniversary" : "Birthday"} · ${displayDate(date)}`;
}

function updateMessageSchedulePreview() {
  const typeSelect = document.getElementById("birthdayMessageTypeInput");
  const preview = document.getElementById("birthdayMessageSchedulePreview");
  const hint = document.getElementById("birthdayMessageScheduleHint");
  const form = document.getElementById("birthdayMessageForm");
  if (!typeSelect || !preview || !form) return null;

  const type = typeSelect.value;
  const schedule = getNextMessageSchedule(type);
  form.dataset.scheduledType = type;
  form.dataset.scheduledDate = schedule?.date || "";
  form.dataset.scheduledAt = schedule?.unlockAt ? String(schedule.unlockAt) : "";

  if (!schedule) {
    preview.textContent = "Set your person's birthday before scheduling this message.";
    if (hint) hint.textContent = "The message will unlock automatically at midnight on their birthday.";
    return null;
  }

  preview.textContent = schedule.label;
  if (hint) {
    hint.textContent = type === "anniversary"
      ? "This uses your next anniversary and unlocks at 12:00 AM."
      : "This uses their next birthday and unlocks at 12:00 AM.";
  }
  return schedule;
}

function updateHomeBirthdayCountdown() {
  const countGrid = document.getElementById("homeBirthdayCount");
  const label = document.getElementById("homeBirthdayLabel");
  const birthday = context?.profile?.birthday;
  if (!countGrid || !label) return;
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
    countGrid.classList.add("hidden");
    label.textContent = "Your birthday countdown will appear here.";
    return;
  }

  const schedule = getNextBirthdaySchedule(birthday);
  if (!schedule) return;
  const now = Date.now();
  const remaining = Math.max(0, schedule.unlockAt - now);
  const totalSeconds = Math.floor(remaining / 1000);
  document.getElementById("homeBirthdayDays").textContent = Math.floor(totalSeconds / 86400);
  document.getElementById("homeBirthdayHours").textContent = String(Math.floor((totalSeconds % 86400) / 3600)).padStart(2, "0");
  document.getElementById("homeBirthdayMinutes").textContent = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  document.getElementById("homeBirthdaySeconds").textContent = String(totalSeconds % 60).padStart(2, "0");
  countGrid.classList.remove("hidden");
  label.textContent = `Counting down to ${displayDate(schedule.date)}.`;
}

function makePhotoCard(memory) {
  const card = document.createElement("article");
  card.className = "photo-manager-card";

  const image = document.createElement("img");
  image.src = memory.thumbnailData;
  image.alt = memory.title ? `Memory: ${memory.title}` : "Shared couple memory";
  image.loading = "lazy";
  image.classList.add("memory-open-trigger");
  image.addEventListener("click", () => openMemory(memory));
  card.appendChild(image);

  const actions = document.createElement("div");
  actions.className = "photo-manager-actions";

  if (memory.ownerUid === context.user.uid) {
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "btn btn-danger btn-small";
    deleteButton.textContent = "Remove photo";
    deleteButton.addEventListener("click", () => deleteMemory(memory.id));
    actions.appendChild(deleteButton);
  }
  card.appendChild(actions);

  return card;
}

function renderGallery() {
  const galleryGrid = document.getElementById("galleryGrid");
  const galleryEmpty = document.querySelector(".gallery-empty");
  const slideImage = document.getElementById("slideImage");
  if (slideImage) {
    slideImage.src = context.memories[0]?.thumbnailData || placeholderPhoto;
    slideImage.classList.add("memory-open-trigger");
    if (!slideImage.dataset.memoryPreviewBound) {
      slideImage.dataset.memoryPreviewBound = "true";
      slideImage.addEventListener("click", () => {
        const memory = context.memories.find((item) => item.thumbnailData === slideImage.src);
        if (memory) openMemory(memory);
      });
    }
  }
  if (galleryGrid) {
    galleryGrid.innerHTML = "";
    context.memories.forEach((memory) => {
      const tile = document.createElement("figure");
      tile.className = "memory-tile";
      const image = document.createElement("img");
      image.src = memory.thumbnailData;
      image.alt = memory.title ? `Memory: ${memory.title}` : "Shared couple memory";
      image.loading = "lazy";
      image.classList.add("memory-open-trigger");
      image.addEventListener("click", () => openMemory(memory));
      tile.appendChild(image);
      galleryGrid.appendChild(tile);
    });
  }
  if (galleryEmpty) galleryEmpty.classList.toggle("hidden", context.memories.length > 0);
}

function renderHomeFeatured() {
  const selectedIds = context.coupleSettings.featuredPhotoIds || [];
  const selected = selectedIds.map((id) => context.memories.find((memory) => memory.id === id)).filter(Boolean).slice(0, featuredPhotoLimit);
  const collage = document.querySelector(".photo-collage");
  if (collage) {
    collage.innerHTML = "";
    if (!selected.length) {
      const placeholder = document.createElement("div");
      placeholder.className = "photo-collage-placeholder";
      placeholder.textContent = "Your favorite moments will find a home here.";
      collage.appendChild(placeholder);
    } else {
      selected.slice(0, 3).forEach((memory, index) => {
        const figure = document.createElement("figure");
        figure.className = index === 0 ? "photo-card photo-main" : `photo-card photo-small photo-${index === 1 ? "top" : "bottom"}`;
        const image = document.createElement("img");
        image.src = memory.thumbnailData;
        image.alt = memory.title ? `Featured memory: ${memory.title}` : "Featured shared memory";
        image.classList.add("memory-open-trigger");
        image.addEventListener("click", () => openMemory(memory));
        figure.appendChild(image);
        collage.appendChild(figure);
      });
    }
  }
}

function ensureMemoryLightbox() {
  let modal = document.getElementById("memoryLightbox");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "memoryLightbox";
  modal.className = "modal hidden";
  modal.setAttribute("aria-hidden", "true");
  modal.innerHTML = `
    <div class="modal-content memory-lightbox-content" role="dialog" aria-modal="true" aria-label="Shared photo">
      <button class="close-btn" type="button" aria-label="Close photo">&#10005;</button>
      <img class="memory-lightbox-image" alt="Shared couple memory" />
    </div>
  `;
  document.body.appendChild(modal);

  const close = () => {
    modal.classList.add("hidden");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("memory-modal-open");
  };
  modal.querySelector(".close-btn").addEventListener("click", close);
  modal.addEventListener("click", (event) => { if (event.target === modal) close(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  return modal;
}

async function openMemory(memory) {
  const modal = ensureMemoryLightbox();
  const image = modal.querySelector(".memory-lightbox-image");
  modal.dataset.currentMemoryId = memory.id;
  image.src = memory.thumbnailData;
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("memory-modal-open");

  try {
    const imageSnapshot = await get(ref(db, `memoryImages/${memory.id}`));
    const imageRecord = imageSnapshot.val();
    if (imageRecord?.imageData && modal.dataset.currentMemoryId === memory.id && !modal.classList.contains("hidden")) {
      image.src = imageRecord.imageData;
    }
  } catch (error) {
    console.error("Could not load the full-size photo", error);
  }
}

async function saveBirthdayMessage(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.getElementById("birthdayMessageSaveMessage");
  const type = document.getElementById("birthdayMessageTypeInput").value;
  const schedule = getNextMessageSchedule(type);
  const title = document.getElementById("birthdayMessageTitleInput").value.trim() || (type === "anniversary" ? "Happy Anniversary, my love" : "Happy Birthday, my love");
  const body = document.getElementById("birthdayMessageBodyInput").value.trim();
  const unlockDate = schedule?.date || "";
  const unlockAt = schedule?.unlockAt || 0;
  if (!body || !unlockDate) {
    setMessage(message, body ? "Set your person's birthday before scheduling a birthday message." : "Write a message first.", true);
    return;
  }

  const targetMessage = context.outgoingMessages.find((item) => item.type === type && item.unlockDate === unlockDate);
  if (targetMessage) {
    setMessage(message, `A message is already saved for ${schedule.label}. Edit it from Upcoming messages below.`, true);
    return;
  }

  const collection = type === "anniversary" ? "anniversaryMessages" : "birthdayMessages";
  const recipientPath = `${collection}/${context.user.uid}/${context.member.partnerUid}`;
  const record = {
    editorUid: context.user.uid,
    recipientUid: context.member.partnerUid,
    messageType: type,
    title,
    body,
    unlockDate,
    unlockAt,
    updatedAt: Date.now()
  };

  setBusy(form, true);
  try {
    await update(ref(db, recipientPath), { [unlockDate]: record });
    await refreshOutgoingMessages();
    renderSavedBirthdayMessages();
    scheduleSavedMessageRefresh();
    form.reset();
    updateMessageSchedulePreview();
    setMessage(message, `Saved for ${schedule.label}. It will unlock at 12:00 AM.`);
  } catch (error) {
    console.error("Could not save birthday message", error);
    setMessage(message, "Could not save that message. Publish the current database.rules.json rules in Firebase and try again.", true);
  } finally {
    setBusy(form, false);
  }
}

async function refreshOutgoingMessages() {
  const [birthdaySnapshot, anniversarySnapshot] = await Promise.all([
    get(ref(db, `birthdayMessages/${context.user.uid}/${context.member.partnerUid}`)),
    readOptionalValue(ref(db, `anniversaryMessages/${context.user.uid}/${context.member.partnerUid}`))
  ]);
  context.outgoingMessages = [
    ...normalizeMessages(birthdaySnapshot.val(), "birthday"),
    ...normalizeMessages(anniversarySnapshot?.val(), "anniversary")
  ];
}

async function migratePendingLegacyMessages() {
  const now = Date.now();
  const legacyMessages = context.outgoingMessages.filter((item) => !item.hasUnlockAt && sharedMidnightFromDateKey(item.unlockDate) > now);
  if (!legacyMessages.length) return;

  await Promise.all(legacyMessages.map((item) => {
    const unlockAt = sharedMidnightFromDateKey(item.unlockDate);
    const collection = item.type === "anniversary" ? "anniversaryMessages" : "birthdayMessages";
    const record = {
      editorUid: context.user.uid,
      recipientUid: context.member.partnerUid,
      messageType: item.type,
      title: item.title || (item.type === "anniversary" ? "Happy Anniversary, my love" : "Happy Birthday, my love"),
      body: item.body,
      unlockDate: item.unlockDate,
      unlockAt,
      updatedAt: now
    };
    return update(ref(db, `${collection}/${context.user.uid}/${context.member.partnerUid}/${item.unlockDate}`), record);
  }));
  await refreshOutgoingMessages();
  renderSavedBirthdayMessages();
  scheduleSavedMessageRefresh();
}

function renderSavedBirthdayMessages() {
  const list = document.getElementById("savedBirthdayMessageList");
  const empty = document.getElementById("savedBirthdayMessageEmpty");
  if (!list || !empty) return;

  list.replaceChildren();
  const now = Date.now();
  const messages = [...context.outgoingMessages]
    .filter((item) => item.unlockAt > now)
    .sort((a, b) => a.unlockAt - b.unlockAt);
  empty.classList.toggle("hidden", messages.length > 0);

  messages.forEach((item) => {
    const card = document.createElement("article");
    card.className = "birthday-message-card";

    const heading = document.createElement("h4");
    heading.className = "birthday-message-title";
    heading.textContent = item.title || "A message for your person";

    const occasion = document.createElement("p");
    occasion.className = "birthday-message-occasion";
    occasion.textContent = messageMilestoneLabel(item.type, item.unlockDate);

    const body = document.createElement("p");
    body.className = "birthday-message-preview";
    body.textContent = item.body;

    const actions = document.createElement("div");
    actions.className = "birthday-message-actions";

    if (item.hasUnlockAt) {
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "btn btn-secondary btn-small";
      editButton.dataset.action = "toggle-editor";
      editButton.dataset.messageKey = `${item.type}:${item.unlockDate}`;
      editButton.textContent = "Edit message";
      editButton.setAttribute("aria-expanded", "false");

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "btn btn-danger btn-small";
      deleteButton.dataset.action = "delete";
      deleteButton.dataset.messageKey = `${item.type}:${item.unlockDate}`;
      deleteButton.textContent = "Delete";

      actions.append(editButton, deleteButton);
    } else {
      const note = document.createElement("p");
      note.className = "small-text";
      note.textContent = "This older message is kept as saved and cannot be edited.";
      actions.appendChild(note);
    }

    const editor = document.createElement("form");
    editor.className = "stacked-form message-inline-editor hidden";
    editor.addEventListener("submit", (event) => saveScheduledMessageEdit(event, item, card, actions.querySelector('[data-action="toggle-editor"]')));

    const titleLabel = document.createElement("label");
    titleLabel.textContent = "Message title";
    const titleInput = document.createElement("input");
    titleInput.name = "title";
    titleInput.maxLength = 80;
    titleInput.value = item.title || "";
    titleLabel.appendChild(titleInput);

    const bodyLabel = document.createElement("label");
    bodyLabel.textContent = "Your message";
    const bodyInput = document.createElement("textarea");
    bodyInput.name = "body";
    bodyInput.rows = 4;
    bodyInput.maxLength = 3000;
    bodyInput.required = true;
    bodyInput.value = item.body || "";
    bodyLabel.appendChild(bodyInput);

    const editorActions = document.createElement("div");
    editorActions.className = "birthday-message-form-actions";
    const updateButton = document.createElement("button");
    updateButton.type = "submit";
    updateButton.className = "btn btn-primary btn-small";
    updateButton.textContent = "Save changes";
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "btn btn-secondary btn-small";
    cancelButton.textContent = "Cancel";
    cancelButton.addEventListener("click", () => {
      editor.classList.add("hidden");
      actions.querySelector('[data-action="toggle-editor"]')?.setAttribute("aria-expanded", "false");
    });
    editorActions.append(updateButton, cancelButton);

    const editorMessage = document.createElement("p");
    editorMessage.className = "form-message";
    editorMessage.setAttribute("role", "status");
    editorMessage.setAttribute("aria-live", "polite");
    editor.append(titleLabel, bodyLabel, editorActions, editorMessage);

    card.append(heading, occasion, body, actions, editor);
    list.appendChild(card);
  });
}

function scheduleSavedMessageRefresh() {
  clearTimeout(savedMessageRefreshTimer);
  if (!document.getElementById("savedBirthdayMessageList")) return;
  const now = Date.now();
  const nextUnlock = context.outgoingMessages
    .map((item) => item.unlockAt)
    .filter((unlockAt) => unlockAt > now)
    .sort((a, b) => a - b)[0];
  if (!nextUnlock) return;
  savedMessageRefreshTimer = setTimeout(() => {
    renderSavedBirthdayMessages();
    scheduleSavedMessageRefresh();
  }, Math.min(nextUnlock - now + 100, 2_147_000_000));
}

async function saveScheduledMessageEdit(event, item, card, editButton) {
  event.preventDefault();
  if (!item.hasUnlockAt || item.unlockAt <= Date.now()) return;
  const form = event.currentTarget;
  const status = form.querySelector(".form-message");
  const title = form.elements.title.value.trim();
  const body = form.elements.body.value.trim();
  if (!body) {
    setMessage(status, "Write a message first.", true);
    return;
  }

  const collection = item.type === "anniversary" ? "anniversaryMessages" : "birthdayMessages";
  const messageRef = ref(db, `${collection}/${context.user.uid}/${context.member.partnerUid}/${item.unlockDate}`);
  setBusy(form, true);
  setMessage(status, "Saving changes…");
  try {
    await update(messageRef, { title, body, updatedAt: Date.now() });
    item.title = title || (item.type === "anniversary" ? "Happy Anniversary, my love" : "Happy Birthday, my love");
    item.body = body;
    card.querySelector(".birthday-message-title").textContent = item.title;
    card.querySelector(".birthday-message-preview").textContent = body;
    form.classList.add("hidden");
    editButton?.setAttribute("aria-expanded", "false");
  } catch (error) {
    console.error("Could not update scheduled message", error);
    setMessage(status, "Could not save changes. Check the Firebase rules and try again.", true);
  } finally {
    setBusy(form, false);
  }
}

async function deleteBirthdayMessage(item) {
  if (!item.hasUnlockAt || item.unlockAt <= Date.now()) return;
  const title = item.title || "this scheduled message";
  if (!window.confirm(`Delete “${title}” for ${messageMilestoneLabel(item.type, item.unlockDate)}?`)) return;

  const collection = item.type === "anniversary" ? "anniversaryMessages" : "birthdayMessages";
  const branch = `${collection}/${context.user.uid}/${context.member.partnerUid}`;
  try {
    await remove(ref(db, `${branch}/${item.unlockDate}`));
    context.outgoingMessages = context.outgoingMessages.filter((message) => message.type !== item.type || message.unlockDate !== item.unlockDate);
    renderSavedBirthdayMessages();
    scheduleSavedMessageRefresh();
    setMessage(document.getElementById("birthdayMessageSaveMessage"), "Scheduled message deleted.");
  } catch (error) {
    console.error("Could not delete scheduled message", error);
    setMessage(document.getElementById("birthdayMessageSaveMessage"), "Could not delete that message. Check the database setup and try again.", true);
  }
}

function setupSavedBirthdayMessageActions(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const [type, date] = (button.dataset.messageKey || "").split(":");
  const item = context.outgoingMessages.find((message) => message.type === type && message.unlockDate === date);
  if (!item) return;
  if (button.dataset.action === "toggle-editor") {
    const editor = button.closest(".birthday-message-card")?.querySelector(".message-inline-editor");
    const isOpen = editor?.classList.toggle("hidden") === false;
    button.setAttribute("aria-expanded", String(isOpen));
  }
  if (button.dataset.action === "delete") deleteBirthdayMessage(item);
}

function fillSettings() {
  const partnerName = context.partnerProfile.displayName || context.partner.profileName || context.member.partnerName || "your person";
  const recipientName = document.getElementById("birthdayMessageEditorFor");
  if (recipientName) recipientName.textContent = partnerName;
  updateMessageSchedulePreview();
  renderSavedBirthdayMessages();
  scheduleSavedMessageRefresh();
  renderPhotoManager();
}

function renderIncomingMessageShelf(type) {
  const listId = type === "anniversary" ? "anniversaryMessageShelf" : "birthdayMessageShelf";
  const emptyId = type === "anniversary" ? "anniversaryMessageShelfEmpty" : "birthdayMessageShelfEmpty";
  const list = document.getElementById(listId);
  const empty = document.getElementById(emptyId);
  if (!list || !empty) return;

  const messages = type === "anniversary" ? context.incomingAnniversaryMessages : context.incomingBirthdayMessages;
  const now = Date.now();
  const sorted = [...messages]
    .filter((item) => {
      if (context.messageDemo?.type === type) {
        return context.messageDemo.mode === "history" && item.id === context.messageDemo.message?.id;
      }
      return item.unlockAt <= now && now >= sharedMidnightFromDateKey(addCalendarMonthsToDateKey(item.unlockDate, 7));
    })
    .sort((a, b) => b.unlockAt - a.unlockAt);
  list.replaceChildren();
  empty.classList.toggle("hidden", sorted.length > 0);

  sorted.forEach((item) => {
    const unlocked = item.unlockAt <= now;
    const card = document.createElement("article");
    card.className = "received-message-card";

    const title = document.createElement("h3");
    title.textContent = unlocked ? (item.title || "A message from your person") : `A ${type} wish is waiting`;

    const date = document.createElement("p");
    date.className = "birthday-message-occasion";
    const referenceBirthday = type === "birthday" ? context.profile.birthday : undefined;
    date.textContent = `${unlocked ? "Opened" : "Opens"} · ${messageMilestoneLabel(type, item.unlockDate, referenceBirthday)}`;

    card.append(title, date);
    if (unlocked) {
      const body = document.createElement("p");
      body.className = "received-message-body";
      body.textContent = item.body;
      card.appendChild(body);
    } else {
      const locked = document.createElement("p");
      locked.className = "small-text";
      locked.textContent = "This message will appear here at 12:00 AM on the occasion.";
      card.appendChild(locked);
    }
    list.appendChild(card);
  });
}

function updateBirthdayLockedCard() {
  const locked = document.getElementById("birthdayLocked");
  const surprise = document.getElementById("birthdaySurprise");
  if (!locked) return;

  const currentWish = getCurrentOccasionWish("birthday");
  if (currentWish && surprise) {
    locked.classList.add("hidden");
    surprise.classList.remove("hidden");
    const title = document.getElementById("currentWishTitle");
    const body = document.getElementById("currentWishText");
    if (title) title.textContent = currentWish.title || "Happy Birthday, my love";
    if (body) body.textContent = currentWish.body;
    const letter = document.getElementById("loveLetterText");
    if (letter) letter.textContent = currentWish.body;
    const windowCopy = document.getElementById("birthdayCurrentWishWindow");
    if (windowCopy) {
      const historyDate = addCalendarMonthsToDateKey(currentWish.unlockDate, 7);
      windowCopy.textContent = `This wish stays here until ${displayDate(historyDate)} at midnight, then it moves into your history below.`;
    }
    return;
  }

  const schedule = getNextBirthdaySchedule(context?.profile?.birthday);
  const title = locked.querySelector("h3");
  const copy = document.getElementById("birthdayLockCopy");
  if (title) title.textContent = schedule ? "Your Next Birthday Wish Is Locked" : "Your Birthday Wish Is Waiting";
  if (copy) {
    copy.textContent = schedule
      ? `Next up: ${schedule.label}. Any wish for this birthday opens here at 12:00 AM. Opened wishes stay in your history below.`
      : "Add your birthday in your profile to see the next birthday wish date. Opened wishes stay in your history below.";
  }

  locked.classList.remove("hidden");
  surprise?.classList.add("hidden");
}
window.updateBirthdayLockedCard = updateBirthdayLockedCard;

let incomingMessageRefreshTimer = null;

async function refreshIncomingMilestoneMessages(type) {
  const isAnniversary = type === "anniversary";
  const messages = await readUnlockedMilestoneMessages(
    isAnniversary ? "anniversaryMessages" : "birthdayMessages",
    context.member.partnerUid,
    context.user.uid,
    type,
    context.profile.birthday
  );
  if (isAnniversary) context.incomingAnniversaryMessages = messages;
  else context.incomingBirthdayMessages = messages;
  window.coupleBirthdayMessages = context.incomingBirthdayMessages;
  window.coupleAnniversaryMessages = context.incomingAnniversaryMessages;
  window.dispatchEvent(new Event("couple-messages-updated"));
  renderIncomingMessageShelf(type);
  if (isAnniversary) updateAnniversaryCurrentWish();
  else updateBirthdayLockedCard();
}

function scheduleIncomingMessageRefresh(type) {
  clearTimeout(incomingMessageRefreshTimer);
  if (context?.messageDemo) return;
  const schedule = type === "anniversary"
    ? getNextAnniversarySchedule()
    : getNextBirthdaySchedule(context.profile.birthday);
  if (!schedule) return;
  const currentWish = getCurrentOccasionWish(type);
  const historyTransitionAt = currentWish
    ? sharedMidnightFromDateKey(addCalendarMonthsToDateKey(currentWish.unlockDate, 7))
    : Number.POSITIVE_INFINITY;
  const nextTransitionAt = Math.min(schedule.unlockAt, historyTransitionAt);
  const delay = nextTransitionAt - Date.now() + 100;
  incomingMessageRefreshTimer = setTimeout(async () => {
    if (Date.now() < nextTransitionAt) {
      scheduleIncomingMessageRefresh(type);
      return;
    }
    try {
      await refreshIncomingMilestoneMessages(type);
    } catch (error) {
      console.error(`Could not refresh ${type} messages`, error);
    }
    scheduleIncomingMessageRefresh(type);
  }, Math.min(Math.max(delay, 100), 2_147_000_000));
}

function updateAnniversaryCountdown() {
  const schedule = getNextAnniversarySchedule();
  const label = document.getElementById("anniversaryDateLabel");
  if (!schedule || !label) return;
  const totalSeconds = Math.max(0, Math.floor((schedule.unlockAt - Date.now()) / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  document.getElementById("anniversaryDays").textContent = days;
  document.getElementById("anniversaryHours").textContent = String(hours).padStart(2, "0");
  document.getElementById("anniversaryMinutes").textContent = String(minutes).padStart(2, "0");
  document.getElementById("anniversarySeconds").textContent = String(seconds).padStart(2, "0");
  label.textContent = `Counting down to ${schedule.label} at 12:00 AM.`;
}

function updateAnniversaryCurrentWish() {
  const locked = document.getElementById("anniversaryLocked");
  const surprise = document.getElementById("anniversarySurprise");
  if (!locked || !surprise) return;

  const currentWish = getCurrentOccasionWish("anniversary");
  if (currentWish) {
    locked.classList.add("hidden");
    surprise.classList.remove("hidden");
    document.getElementById("anniversaryWishTitle").textContent = currentWish.title || "Happy Anniversary, my love";
    document.getElementById("anniversaryWishText").textContent = currentWish.body;
    const windowCopy = document.getElementById("anniversaryCurrentWishWindow");
    if (windowCopy) {
      const historyDate = addCalendarMonthsToDateKey(currentWish.unlockDate, 7);
      windowCopy.textContent = `This wish stays here until ${displayDate(historyDate)} at midnight, then it moves into your history below.`;
    }
    return;
  }

  const schedule = getNextAnniversarySchedule();
  const title = locked.querySelector("h2");
  const copy = document.getElementById("anniversaryLockCopy");
  if (title) title.textContent = "Your Next Anniversary Wish Is Locked";
  if (copy) {
    copy.textContent = `Next up: ${schedule.label}. Any wish for this anniversary opens here at 12:00 AM. Opened wishes stay in your history below.`;
  }
  locked.classList.remove("hidden");
  surprise.classList.add("hidden");
}

function setupAnniversaryPage() {
  if (!document.getElementById("anniversaryMessageShelf")) return;
  updateAnniversaryCountdown();
  updateAnniversaryCurrentWish();
  renderIncomingMessageShelf("anniversary");
  scheduleIncomingMessageRefresh("anniversary");
  setInterval(updateAnniversaryCountdown, 1000);
}

function renderPhotoManager() {
  const grid = document.getElementById("photoManagerGrid");
  if (grid) {
    grid.replaceChildren();
    if (!context.memories.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "No photos yet. Add one above, or upload the photos already in your project from your phone or computer.";
      grid.appendChild(empty);
    } else {
      context.memories.forEach((memory) => grid.appendChild(makePhotoCard(memory)));
    }
  }
  renderPhotoChoices("featured");
  renderPhotoChoices("puzzle");
}

function refreshGlobalPhotoSelections() {
  if (!context) return;
  window.coupleGalleryImages = context.memories.map((item) => item.thumbnailData);
  const selectedPuzzleMemories = (context.coupleSettings.puzzlePhotoIds || [])
    .map((id) => context.memories.find((memory) => memory.id === id))
    .filter(Boolean);
  const puzzleMemories = selectedPuzzleMemories.length ? selectedPuzzleMemories : context.memories;
  window.couplePuzzleImages = puzzleMemories.map((item) => item.thumbnailData);
  window.dispatchEvent(new Event("couple-photo-settings-updated"));
}

function renderPhotoChoices(type) {
  const containerId = type === "puzzle" ? "puzzlePhotoChoices" : "featuredPhotoChoices";
  const container = document.getElementById(containerId);
  if (!container) return;
  container.replaceChildren();
  if (!context.memories.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Upload a photo first to add it here.";
    container.appendChild(empty);
    return;
  }

  const settingName = type === "puzzle" ? "puzzlePhotoIds" : "featuredPhotoIds";
  const selectedIds = context.coupleSettings[settingName] || [];
  context.memories.forEach((memory, index) => {
    const label = document.createElement("label");
    label.className = "photo-choice-option";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedIds.includes(memory.id);
    checkbox.setAttribute("aria-label", `Select photo ${index + 1} for ${type === "puzzle" ? "the puzzle" : "featured photos"}`);
    checkbox.addEventListener("change", () => updateSharedPhotoSelection(type, memory.id, checkbox.checked));
    const image = document.createElement("img");
    image.src = memory.thumbnailData;
    image.alt = "";
    image.loading = "lazy";
    const number = document.createElement("span");
    number.textContent = `Photo ${index + 1}`;
    label.append(checkbox, image, number);
    container.appendChild(label);
  });
}

async function updateSharedPhotoSelection(type, photoId, selected) {
  const settingName = type === "puzzle" ? "puzzlePhotoIds" : "featuredPhotoIds";
  const previousIds = [...(context.coupleSettings[settingName] || [])];
  const nextIds = selected
    ? [...new Set([...previousIds, photoId])]
    : previousIds.filter((id) => id !== photoId);
  if (type === "featured" && nextIds.length > featuredPhotoLimit) {
    setMessage(document.getElementById("featuredPhotoChoiceMessage"), "Choose up to three featured photos.", true);
    renderPhotoChoices(type);
    return;
  }

  context.coupleSettings[settingName] = nextIds;
  refreshGlobalPhotoSelections();
  renderHomeFeatured();
  renderPhotoChoices(type);
  const statusId = type === "puzzle" ? "puzzlePhotoChoiceMessage" : "featuredPhotoChoiceMessage";
  const status = document.getElementById(statusId);
  setMessage(status, "Syncing this selection to both profiles…");
  try {
    await update(ref(db, `coupleSettings/${context.coupleSettingsUid}`), {
      featuredPhotoIds: context.coupleSettings.featuredPhotoIds || [],
      puzzlePhotoIds: context.coupleSettings.puzzlePhotoIds || [],
      updatedBy: context.user.uid,
      updatedAt: Date.now()
    });
    setMessage(status, "Saved for both profiles.");
  } catch (error) {
    console.error("Could not sync shared photo choices", error);
    context.coupleSettings[settingName] = previousIds;
    refreshGlobalPhotoSelections();
    renderHomeFeatured();
    renderPhotoChoices(type);
    const reason = isPermissionDenied(error)
      ? "Firebase rejected this write. Publish the coupleSettings rules from database.rules.json in Realtime Database → Rules, and confirm both coupleMembers entries link to each other."
      : `Sync failed (${error?.code || error?.message || "unknown error"}). Check your connection and try again.`;
    setMessage(status, reason, true);
  }
}

function setupPhotoPickerButtons() {
  ["featured", "puzzle"].forEach((type) => {
    const button = document.getElementById(`${type}PhotoPickerToggle`);
    const panel = document.getElementById(`${type}PhotoPickerPanel`);
    if (!button || !panel) return;
    button.addEventListener("click", () => {
      const open = panel.classList.toggle("hidden") === false;
      button.setAttribute("aria-expanded", String(open));
    });
  });
}

function watchSharedPhotoSettings() {
  if (!context?.photoSettingsLoaded || sharedPhotoSettingsUnsubscribe) return;
  sharedMemoriesUnsubscribe = onValue(
    ref(db, "memories"),
    (snapshot) => {
      context.memories = asList(snapshot.val()).filter((item) => item.thumbnailData);
      refreshGlobalPhotoSelections();
      renderGallery();
      renderHomeFeatured();
      renderPhotoManager();
    },
    (error) => console.warn("Shared memories are unavailable; check the current database rules.", error)
  );
  sharedPhotoSettingsUnsubscribe = onValue(
    ref(db, `coupleSettings/${context.coupleSettingsUid}`),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const settings = snapshot.val();
      context.coupleSettings = {
        featuredPhotoIds: normalizeIdList(settings.featuredPhotoIds),
        puzzlePhotoIds: normalizeIdList(settings.puzzlePhotoIds)
      };
      refreshGlobalPhotoSelections();
      renderHomeFeatured();
      renderPhotoManager();
    },
    (error) => console.warn("Shared photo preferences are unavailable; publish the current database rules to sync selections.", error)
  );
}

async function deleteMemory(id) {
  if (!window.confirm("Remove this photo from your shared memories?")) return;
  try {
    await Promise.all([
      remove(ref(db, `memories/${id}`)),
      remove(ref(db, `memoryImages/${id}`))
    ]);
    context.memories = context.memories.filter((memory) => memory.id !== id);
    context.coupleSettings.featuredPhotoIds = (context.coupleSettings.featuredPhotoIds || []).filter((photoId) => photoId !== id);
    context.coupleSettings.puzzlePhotoIds = (context.coupleSettings.puzzlePhotoIds || []).filter((photoId) => photoId !== id);
    refreshGlobalPhotoSelections();
    renderPhotoManager();
    renderGallery();
    renderHomeFeatured();
    try {
      await update(ref(db, `coupleSettings/${context.coupleSettingsUid}`), {
        featuredPhotoIds: context.coupleSettings.featuredPhotoIds,
        puzzlePhotoIds: context.coupleSettings.puzzlePhotoIds,
        updatedBy: context.user.uid,
        updatedAt: Date.now()
      });
    } catch (error) {
      console.error("Photo removed but shared selections could not be synced", error);
      window.alert("Photo removed. Publish the current database rules so its old selections are cleared for both profiles.");
    }
  } catch (error) {
    console.error("Could not remove photo", error);
    window.alert("Could not remove that photo. Check the database rules and try again.");
  }
}

async function compressPhoto(file) {
  if (!file || !file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > maxPhotoFileBytes) throw new Error("Choose a photo smaller than 12 MB.");

  let bitmap;
  try {
    if (typeof createImageBitmap === "function") {
      bitmap = await createImageBitmap(file);
    } else {
      bitmap = await new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(image);
        };
        image.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Could not read this image."));
        };
        image.src = objectUrl;
      });
    }
  } catch {
    throw new Error("This browser could not open that photo format. Try a JPG, PNG, or WebP image.");
  }

  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  let imageData = "";
  let outputType = "image/webp";
  for (let quality = 0.8; quality >= 0.4; quality -= 0.08) {
    imageData = canvas.toDataURL(outputType, quality);
    if (!imageData.startsWith(`data:${outputType}`)) {
      outputType = "image/jpeg";
      imageData = canvas.toDataURL(outputType, quality);
    }
    if (imageData.length <= maxPhotoDataChars) break;
  }
  if (imageData.length > maxPhotoDataChars) throw new Error("This photo is unusually detailed. Choose a smaller image and try again.");

  const thumbScale = Math.min(1, 520 / Math.max(canvas.width, canvas.height));
  const thumb = document.createElement("canvas");
  thumb.width = Math.max(1, Math.round(canvas.width * thumbScale));
  thumb.height = Math.max(1, Math.round(canvas.height * thumbScale));
  thumb.getContext("2d", { alpha: false }).drawImage(canvas, 0, 0, thumb.width, thumb.height);
  let thumbnailData = thumb.toDataURL(outputType, 0.7);
  if (!thumbnailData.startsWith(`data:${outputType}`)) thumbnailData = thumb.toDataURL("image/jpeg", 0.7);
  return { imageData, thumbnailData };
}

function setupPhotoUpload() {
  const form = document.getElementById("photoUploadForm");
  const fileInput = document.getElementById("photoFileInput");
  const selectedFilesList = document.getElementById("photoSelectedFiles");
  let queuedPhotoFiles = [];
  const getFileKey = (file) => `${file.name}:${file.size}:${file.lastModified}`;
  const renderSelectedFiles = () => {
    if (!selectedFilesList) return;
    selectedFilesList.replaceChildren();
    if (!queuedPhotoFiles.length) {
      const empty = document.createElement("span");
      empty.className = "photo-selected-empty";
      empty.textContent = "No photos selected";
      selectedFilesList.appendChild(empty);
      return;
    }
    const count = queuedPhotoFiles.length;
    const countLabel = document.createElement("strong");
    countLabel.className = "photo-selected-count";
    countLabel.textContent = `${count} ${count === 1 ? "photo" : "photos"} selected:`;
    selectedFilesList.appendChild(countLabel);

    queuedPhotoFiles.forEach((file) => {
      const name = document.createElement("span");
      name.className = "photo-selected-name";
      name.textContent = file.name;
      selectedFilesList.appendChild(name);
    });
  };
  fileInput?.addEventListener("change", () => {
    const existingKeys = new Set(queuedPhotoFiles.map(getFileKey));
    Array.from(fileInput.files || []).forEach((file) => {
      const key = getFileKey(file);
      if (!existingKeys.has(key)) {
        queuedPhotoFiles.push(file);
        existingKeys.add(key);
      }
    });
    // Keep queued files across picker openings so users can add more photos in another pass.
    fileInput.value = "";
    renderSelectedFiles();
  });
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.getElementById("photoUploadMessage");
    const files = [...queuedPhotoFiles];
    if (!files.length) {
      setMessage(message, "Choose one or more photos first.", true);
      return;
    }

    setBusy(form, true);
    let uploadedCount = 0;
    const failures = [];
    const uploadedFiles = new Set();
    for (const [index, file] of files.entries()) {
      setMessage(message, `Preparing photo ${index + 1} of ${files.length}: ${file.name}`);
      try {
        const photo = await compressPhoto(file);
        const memoryRef = push(ref(db, "memories"));
        const id = memoryRef.key;
        const title = "A favorite moment";
        const createdAt = Date.now();
        await set(memoryRef, {
          ownerUid: context.user.uid,
          partnerUid: context.member.partnerUid,
          title,
          thumbnailData: photo.thumbnailData,
          createdAt
        });

        try {
          await set(ref(db, `memoryImages/${id}`), {
            ownerUid: context.user.uid,
            partnerUid: context.member.partnerUid,
            imageData: photo.imageData
          });
        } catch (error) {
          await remove(memoryRef);
          throw error;
        }

        const uploadedMemory = { id, ownerUid: context.user.uid, partnerUid: context.member.partnerUid, title, thumbnailData: photo.thumbnailData, createdAt };
        const existingMemoryIndex = context.memories.findIndex((memory) => memory.id === id);
        if (existingMemoryIndex >= 0) context.memories[existingMemoryIndex] = uploadedMemory;
        else context.memories.unshift(uploadedMemory);
        refreshGlobalPhotoSelections();
        renderPhotoManager();
        renderGallery();
        uploadedCount += 1;
        uploadedFiles.add(file);
      } catch (error) {
        console.error(`Could not add ${file.name}`, error);
        failures.push({ fileName: file.name, error });
      }
    }

    if (uploadedFiles.size) queuedPhotoFiles = queuedPhotoFiles.filter((file) => !uploadedFiles.has(file));
    renderSelectedFiles();
    setBusy(form, false);

    if (!failures.length) {
      setMessage(message, `${uploadedCount} ${uploadedCount === 1 ? "photo" : "photos"} added to your shared memories.`);
      return;
    }

    const firstFailure = failures[0];
    const reason = isPermissionDenied(firstFailure.error)
      ? "Firebase denied the save. Publish the current database.rules.json in Realtime Database → Rules, then try again."
      : (firstFailure.error?.message || "Check the database rules and try again.");
    const result = uploadedCount
      ? `Added ${uploadedCount} of ${files.length}. `
      : "No photos were added. ";
    setMessage(message, `${result}Could not add ${failures.map((failure) => failure.fileName).join(", ")}. ${reason}`, true);
  });
}

function setupProfileForms() {
  document.getElementById("birthdayMessageForm")?.addEventListener("submit", saveBirthdayMessage);
  document.getElementById("birthdayMessageTypeInput")?.addEventListener("change", updateMessageSchedulePreview);
  document.getElementById("savedBirthdayMessageList")?.addEventListener("click", setupSavedBirthdayMessageActions);
  setupPhotoPickerButtons();
  setupPhotoUpload();
  fillSettings();
  migratePendingLegacyMessages().catch((error) => {
    console.error("Could not update older scheduled messages", error);
    setMessage(document.getElementById("birthdayMessageSaveMessage"), "Older scheduled messages could not be updated. Review the latest Firebase rules, then try again.", true);
  });
}

async function initializeProtectedPage(user) {
  const loaded = await loadContext(user);
  if (!loaded) {
    await signOut(auth);
    window.location.replace("login.html?reason=not-linked");
    return;
  }

  applyMessageDemo();
  renderGallery();
  renderHomeFeatured();
  watchSharedPhotoSettings();
  updateHomeBirthdayCountdown();
  if (document.getElementById("homeBirthdayCount")) setInterval(updateHomeBirthdayCountdown, 1000);
  if (document.getElementById("birthdayMessageShelf")) {
    renderIncomingMessageShelf("birthday");
    updateBirthdayLockedCard();
    scheduleIncomingMessageRefresh("birthday");
  }
  setupAnniversaryPage();
  if (document.getElementById("birthdayMessageForm")) setupProfileForms();
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      try {
        await signOut(auth);
      } finally {
        localStorage.removeItem("coupleSiteUser");
        window.location.replace("login.html");
      }
    });
  }

  if (!legacyLoaded) {
    legacyLoaded = true;
    try {
      await import("./legacy-script.js");
    } catch (error) {
      legacyLoaded = false;
      console.error("Could not load the site's interactive features", error);
    }
  }
}

if (loginForm) {
  setupLoginPage();
} else if (logoutBtn) {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      window.location.replace("login.html");
      return;
    }
    initializeProtectedPage(user).catch(async (error) => {
      console.error("Could not load profile data", error);
      await signOut(auth);
      window.location.replace("login.html?reason=database-error");
    });
  });
}

