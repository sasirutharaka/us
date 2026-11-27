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
  remove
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
    setMessage(messageElement, "Could not check your account. Try again when your connection is stable.", true);
    return false;
  }
}

function setupLoginPage() {
  const reason = new URLSearchParams(window.location.search).get("reason");
  if (reason === "not-linked") {
    setMessage(loginMessage, "This account is not linked to either profile yet. Finish the account setup in README.md.", true);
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

function normalizeMessages(value) {
  return asList(value)
    .filter((item) => item && item.body && item.unlockDate)
    .map((item) => ({ ...item, text: item.body, title: item.title || "A birthday message for you" }))
    .sort((a, b) => String(a.unlockDate).localeCompare(String(b.unlockDate)));
}

async function readProfile(uid, displayName, createIfMissing = true) {
  const profileRef = ref(db, `coupleProfiles/${uid}`);
  const snapshot = await get(profileRef);
  if (snapshot.exists()) return { ...snapshot.val(), displayName: snapshot.val().displayName || displayName };

  const emptyProfile = { displayName, birthday: "", bio: "", featuredPhotoIds: [], updatedAt: Date.now() };
  if (!createIfMissing) return emptyProfile;
  await set(profileRef, emptyProfile);
  return emptyProfile;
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
  const needsIncomingMessages = Boolean(document.getElementById("menuri-days") || document.getElementById("birthdayArchiveList"));
  const needsOutgoingMessages = Boolean(document.getElementById("birthdayMessageForm"));
  const needsPartnerProfile = needsOutgoingMessages;
  const needsMemories = Boolean(
    document.getElementById("galleryGrid") ||
    document.getElementById("photoManagerGrid") ||
    document.getElementById("featuredMemories") ||
    document.getElementById("puzzle")
  );
  const [profile, partnerProfile, incomingMessagesSnapshot, outgoingMessagesSnapshot, memoriesSnapshot] = await Promise.all([
    readProfile(user.uid, member.profileName),
    needsPartnerProfile
      ? readProfile(member.partnerUid, partner.profileName, false)
      : Promise.resolve({ displayName: partner.profileName, birthday: "", bio: "", featuredPhotoIds: [] }),
    needsIncomingMessages ? get(ref(db, `birthdayMessages/${member.partnerUid}/${user.uid}`)) : Promise.resolve(null),
    needsOutgoingMessages ? get(ref(db, `birthdayMessages/${user.uid}/${member.partnerUid}`)) : Promise.resolve(null),
    needsMemories ? get(ref(db, "memories")) : Promise.resolve(null)
  ]);

  const memories = asList(memoriesSnapshot?.val()).filter((item) => item.thumbnailData);
  profile.featuredPhotoIds = normalizeIdList(profile.featuredPhotoIds);
  partnerProfile.featuredPhotoIds = normalizeIdList(partnerProfile.featuredPhotoIds);
  context = {
    user,
    member,
    partner,
    profile,
    partnerProfile,
    incomingMessages: normalizeMessages(incomingMessagesSnapshot?.val()),
    outgoingMessages: normalizeMessages(outgoingMessagesSnapshot?.val()),
    memories
  };

  localStorage.setItem("coupleSiteUser", member.profileName);
  window.coupleProfile = profile;
  window.couplePartnerProfile = partnerProfile;
  window.coupleBirthdayMessages = context.incomingMessages;
  window.coupleGalleryImages = memories.map((item) => item.thumbnailData);
  document.querySelectorAll("#navProfileName").forEach((element) => {
    element.textContent = profile.displayName || member.profileName;
  });
  document.querySelectorAll("#profilePageGreeting").forEach((element) => {
    if (element.matches("h1")) element.textContent = `${profile.displayName || member.profileName}'s space`;
    else element.textContent = `${profile.displayName || member.profileName}'s private love journal`;
  });
  return context;
}

function dateToLocalIso(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function birthdayDateInYear(year, month, day) {
  const lastDay = new Date(year, month, 0).getDate();
  return new Date(year, month - 1, Math.min(day, lastDay));
}

function getUpcomingBirthdays(birthday, count = 12) {
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return [];
  const [birthYear, month, day] = birthday.split("-").map(Number);
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let firstYear = today.getFullYear();
  if (birthdayDateInYear(firstYear, month, day) < todayStart) firstYear += 1;

  return Array.from({ length: count }, (_, index) => {
    const year = firstYear + index;
    const date = birthdayDateInYear(year, month, day);
    return { date: dateToLocalIso(date), age: year - birthYear };
  });
}

function birthdayOrdinal(age) {
  const remainder100 = age % 100;
  const suffix = remainder100 >= 11 && remainder100 <= 13
    ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" }[age % 10] || "th");
  return `${age}${suffix}`;
}

function displayDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-LK", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

function birthdayMessageLabel(date) {
  const birthday = context.partnerProfile.birthday || "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(birthday) && date.slice(5) === birthday.slice(5)) {
    const age = Number(date.slice(0, 4)) - Number(birthday.slice(0, 4));
    if (age > 0) return `${birthdayOrdinal(age)} birthday · ${displayDate(date)}`;
  }
  return `Birthday message · ${displayDate(date)}`;
}

function populateBirthdayOptions(selectedDate = "") {
  const select = document.getElementById("birthdayMessageBirthdayInput");
  const hint = document.getElementById("birthdayMessageBirthdayHint");
  if (!select) return;

  const partnerName = context.partnerProfile.displayName || context.partner.profileName || context.member.partnerName || "your person";
  const options = getUpcomingBirthdays(context.partnerProfile.birthday);
  select.replaceChildren();

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.disabled = true;
  placeholder.textContent = options.length || selectedDate
    ? "Choose a birthday"
    : `Set ${partnerName}'s birthday first`;
  select.appendChild(placeholder);

  if (selectedDate && !options.some((option) => option.date === selectedDate)) {
    const savedOption = document.createElement("option");
    savedOption.value = selectedDate;
    savedOption.textContent = `Saved message · ${displayDate(selectedDate)}`;
    select.appendChild(savedOption);
  }

  options.forEach(({ date, age }) => {
    const option = document.createElement("option");
    option.value = date;
    option.textContent = `${birthdayOrdinal(age)} birthday · ${displayDate(date)}`;
    select.appendChild(option);
  });

  const hasBirthday = options.length > 0;
  select.disabled = !hasBirthday && !selectedDate;
  select.value = selectedDate || options[0]?.date || "";
  if (hint) {
    hint.textContent = hasBirthday
      ? `These dates follow ${partnerName}'s birthday in their profile.`
      : `Set ${partnerName}'s birthday before scheduling a new message.`;
  }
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

  const [, month, day] = birthday.split("-").map(Number);
  const now = new Date();
  let target = new Date(now.getFullYear(), month - 1, day);
  if (target <= now) target = new Date(now.getFullYear() + 1, month - 1, day);
  const remaining = Math.max(0, target.getTime() - now.getTime());
  const totalSeconds = Math.floor(remaining / 1000);
  document.getElementById("homeBirthdayDays").textContent = Math.floor(totalSeconds / 86400);
  document.getElementById("homeBirthdayHours").textContent = String(Math.floor((totalSeconds % 86400) / 3600)).padStart(2, "0");
  document.getElementById("homeBirthdayMinutes").textContent = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  document.getElementById("homeBirthdaySeconds").textContent = String(totalSeconds % 60).padStart(2, "0");
  countGrid.classList.remove("hidden");
  label.textContent = `Counting down to ${target.toLocaleDateString("en-LK", { year: "numeric", month: "long", day: "numeric" })}.`;
}

function makePhotoCard(memory, options = {}) {
  const card = document.createElement(options.featured ? "figure" : "article");
  card.className = options.featured ? "featured-memory-card" : "photo-manager-card";

  const image = document.createElement("img");
  image.src = memory.thumbnailData;
  image.alt = memory.title ? `Memory: ${memory.title}` : "Shared couple memory";
  image.loading = "lazy";
  image.classList.add("memory-open-trigger");
  image.addEventListener("click", () => openMemory(memory));
  card.appendChild(image);

  const title = document.createElement(options.featured ? "figcaption" : "h4");
  title.textContent = memory.title || "A favorite moment";
  card.appendChild(title);

  if (options.manager) {
    const actions = document.createElement("div");
    actions.className = "photo-manager-actions";

    const isFeatured = (context.profile.featuredPhotoIds || []).includes(memory.id);
    const featureButton = document.createElement("button");
    featureButton.type = "button";
    featureButton.className = "btn btn-secondary btn-small";
    featureButton.textContent = isFeatured ? "Remove from home" : "Feature on my home";
    featureButton.addEventListener("click", () => toggleFeaturedPhoto(memory.id));
    actions.appendChild(featureButton);

    if (memory.ownerUid === context.user.uid) {
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "btn btn-secondary btn-small";
      editButton.textContent = "Edit caption";
      editButton.addEventListener("click", () => editMemoryCaption(memory));
      actions.appendChild(editButton);

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "btn btn-danger btn-small";
      deleteButton.textContent = "Remove photo";
      deleteButton.addEventListener("click", () => deleteMemory(memory.id));
      actions.appendChild(deleteButton);
    }
    card.appendChild(actions);
  }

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
  const container = document.getElementById("featuredMemories");
  const empty = document.querySelector(".featured-memory-empty");
  const selectedIds = context.profile.featuredPhotoIds || [];
  const selected = selectedIds.map((id) => context.memories.find((memory) => memory.id === id)).filter(Boolean).slice(0, featuredPhotoLimit);
  if (container) {
    container.innerHTML = "";
    selected.forEach((memory) => container.appendChild(makePhotoCard(memory, { featured: true })));
    container.classList.toggle("hidden", selected.length === 0);
  }
  if (empty) empty.classList.toggle("hidden", selected.length > 0);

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
    <div class="modal-content memory-lightbox-content" role="dialog" aria-modal="true" aria-labelledby="memoryLightboxTitle">
      <button class="close-btn" type="button" aria-label="Close photo">&#10005;</button>
      <p class="section-kicker">Shared memory</p>
      <h2 id="memoryLightboxTitle"></h2>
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
  const title = modal.querySelector("#memoryLightboxTitle");
  modal.dataset.currentMemoryId = memory.id;
  image.src = memory.thumbnailData;
  title.textContent = memory.title || "A favorite moment";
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
  const title = document.getElementById("birthdayMessageTitleInput").value.trim() || "Happy Birthday, my love";
  const body = document.getElementById("birthdayMessageBodyInput").value.trim();
  const unlockDate = document.getElementById("birthdayMessageBirthdayInput").value;
  const editingDate = form.dataset.editingDate || "";
  if (!body || !unlockDate) {
    setMessage(message, "Write a message and choose one of their birthdays.", true);
    return;
  }

  const targetMessage = context.outgoingMessages.find((item) => item.unlockDate === unlockDate);
  if (targetMessage && targetMessage.unlockDate !== editingDate) {
    const shouldReplace = window.confirm(`A message already exists for ${birthdayMessageLabel(unlockDate)}. Replace it?`);
    if (!shouldReplace) return;
  }

  const recipientPath = `birthdayMessages/${context.user.uid}/${context.member.partnerUid}`;
  const record = {
    editorUid: context.user.uid,
    recipientUid: context.member.partnerUid,
    title,
    body,
    unlockDate,
    updatedAt: Date.now()
  };

  setBusy(form, true);
  try {
    const changes = { [unlockDate]: record };
    if (editingDate && editingDate !== unlockDate) changes[editingDate] = null;
    await update(ref(db, recipientPath), changes);
    const snapshot = await get(ref(db, recipientPath));
    context.outgoingMessages = normalizeMessages(snapshot.val());
    renderSavedBirthdayMessages();
    resetBirthdayMessageForm();
    setMessage(message, `Saved for ${birthdayMessageLabel(unlockDate)}.`);
  } catch (error) {
    console.error("Could not save birthday message", error);
    setMessage(message, "Could not save that message. Check the database setup and try again.", true);
  } finally {
    setBusy(form, false);
  }
}

function resetBirthdayMessageForm() {
  const form = document.getElementById("birthdayMessageForm");
  if (!form) return;
  form.dataset.editingDate = "";
  form.reset();
  populateBirthdayOptions();
  document.getElementById("birthdayMessageSubmit").textContent = "Save birthday message";
  document.getElementById("birthdayMessageCancelEdit").classList.add("hidden");
}

function renderSavedBirthdayMessages() {
  const list = document.getElementById("savedBirthdayMessageList");
  const empty = document.getElementById("savedBirthdayMessageEmpty");
  if (!list || !empty) return;

  list.replaceChildren();
  const messages = [...context.outgoingMessages].sort((a, b) => String(a.unlockDate).localeCompare(String(b.unlockDate)));
  empty.classList.toggle("hidden", messages.length > 0);

  messages.forEach((item) => {
    const card = document.createElement("article");
    card.className = "birthday-message-card";

    const heading = document.createElement("h4");
    heading.textContent = item.title || "A birthday message for you";

    const occasion = document.createElement("p");
    occasion.className = "birthday-message-occasion";
    occasion.textContent = birthdayMessageLabel(item.unlockDate);

    const body = document.createElement("p");
    body.className = "birthday-message-preview";
    body.textContent = item.body;

    const actions = document.createElement("div");
    actions.className = "birthday-message-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "btn btn-secondary btn-small";
    editButton.dataset.action = "edit";
    editButton.dataset.messageDate = item.unlockDate;
    editButton.textContent = "Edit message";

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "btn btn-danger btn-small";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.messageDate = item.unlockDate;
    deleteButton.textContent = "Delete";

    actions.append(editButton, deleteButton);
    card.append(heading, occasion, body, actions);
    list.appendChild(card);
  });
}

function editBirthdayMessage(item) {
  const form = document.getElementById("birthdayMessageForm");
  form.dataset.editingDate = item.unlockDate;
  document.getElementById("birthdayMessageTitleInput").value = item.title || "";
  document.getElementById("birthdayMessageBodyInput").value = item.body || "";
  populateBirthdayOptions(item.unlockDate);
  document.getElementById("birthdayMessageSubmit").textContent = "Update birthday message";
  document.getElementById("birthdayMessageCancelEdit").classList.remove("hidden");
  setMessage(document.getElementById("birthdayMessageSaveMessage"), "Editing this saved message.");
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function deleteBirthdayMessage(item) {
  const title = item.title || "this birthday message";
  if (!window.confirm(`Delete “${title}” for ${birthdayMessageLabel(item.unlockDate)}?`)) return;

  const branch = `birthdayMessages/${context.user.uid}/${context.member.partnerUid}`;
  try {
    await remove(ref(db, `${branch}/${item.unlockDate}`));
    context.outgoingMessages = context.outgoingMessages.filter((message) => message.unlockDate !== item.unlockDate);
    renderSavedBirthdayMessages();
    if (document.getElementById("birthdayMessageForm").dataset.editingDate === item.unlockDate) {
      resetBirthdayMessageForm();
    }
    setMessage(document.getElementById("birthdayMessageSaveMessage"), "Birthday message deleted.");
  } catch (error) {
    console.error("Could not delete birthday message", error);
    setMessage(document.getElementById("birthdayMessageSaveMessage"), "Could not delete that message. Check the database setup and try again.", true);
  }
}

function setupSavedBirthdayMessageActions(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const item = context.outgoingMessages.find((message) => message.unlockDate === button.dataset.messageDate);
  if (!item) return;
  if (button.dataset.action === "edit") editBirthdayMessage(item);
  if (button.dataset.action === "delete") deleteBirthdayMessage(item);
}

function fillSettings() {
  const partnerName = context.partnerProfile.displayName || context.partner.profileName || context.member.partnerName || "your person";
  const recipientName = document.getElementById("birthdayMessageEditorFor");
  if (recipientName) recipientName.textContent = partnerName;
  populateBirthdayOptions();
  renderSavedBirthdayMessages();
  renderPhotoManager();
}

function renderPhotoManager() {
  const grid = document.getElementById("photoManagerGrid");
  if (!grid) return;
  grid.innerHTML = "";
  if (!context.memories.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No photos yet. Add one above, or upload the photos already in your project from your phone or computer.";
    grid.appendChild(empty);
    return;
  }
  context.memories.forEach((memory) => grid.appendChild(makePhotoCard(memory, { manager: true })));
}

async function toggleFeaturedPhoto(id) {
  const current = [...(context.profile.featuredPhotoIds || [])];
  const index = current.indexOf(id);
  if (index >= 0) current.splice(index, 1);
  else if (current.length < featuredPhotoLimit) current.push(id);
  else {
    window.alert("You can feature up to three photos. Remove one first, then choose another.");
    return;
  }

  try {
    context.profile.featuredPhotoIds = current;
    await update(ref(db, `coupleProfiles/${context.user.uid}`), { featuredPhotoIds: current, updatedAt: Date.now() });
    renderPhotoManager();
    renderHomeFeatured();
  } catch (error) {
    console.error("Could not update featured photos", error);
    window.alert("Could not update your featured photos. Try again.");
  }
}

async function editMemoryCaption(memory) {
  const updatedTitle = window.prompt("Edit this photo's caption", memory.title || "");
  if (updatedTitle === null) return;
  const title = updatedTitle.trim().slice(0, 80) || "A favorite moment";
  try {
    await update(ref(db, `memories/${memory.id}`), { title });
    memory.title = title;
    renderPhotoManager();
    renderGallery();
    renderHomeFeatured();
  } catch (error) {
    console.error("Could not update photo caption", error);
    window.alert("Could not update that caption. Check the database rules and try again.");
  }
}

async function deleteMemory(id) {
  if (!window.confirm("Remove this photo from your shared memories?")) return;
  try {
    await Promise.all([
      remove(ref(db, `memories/${id}`)),
      remove(ref(db, `memoryImages/${id}`))
    ]);
    context.memories = context.memories.filter((memory) => memory.id !== id);
    context.profile.featuredPhotoIds = (context.profile.featuredPhotoIds || []).filter((photoId) => photoId !== id);
    await update(ref(db, `coupleProfiles/${context.user.uid}`), { featuredPhotoIds: context.profile.featuredPhotoIds });
    renderPhotoManager();
    renderGallery();
    renderHomeFeatured();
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
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.getElementById("photoUploadMessage");
    const fileInput = document.getElementById("photoFileInput");
    const file = fileInput?.files?.[0];
    if (!file) {
      setMessage(message, "Choose a photo first.", true);
      return;
    }

    setBusy(form, true);
    setMessage(message, "Resizing your photo on this device…");
    try {
      const photo = await compressPhoto(file);
      const memoryRef = push(ref(db, "memories"));
      const id = memoryRef.key;
      const title = document.getElementById("photoTitleInput")?.value.trim() || "A favorite moment";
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

      context.memories.unshift({ id, ownerUid: context.user.uid, partnerUid: context.member.partnerUid, title, thumbnailData: photo.thumbnailData, createdAt });
      renderPhotoManager();
      renderGallery();
      setMessage(message, "Photo added to your shared memories.");
      form.reset();
    } catch (error) {
      console.error("Could not add photo", error);
      setMessage(message, error?.message || "Could not add that photo. Check your database rules and try again.", true);
    } finally {
      setBusy(form, false);
    }
  });
}

function setupProfileForms() {
  document.getElementById("birthdayMessageForm")?.addEventListener("submit", saveBirthdayMessage);
  document.getElementById("birthdayMessageCancelEdit")?.addEventListener("click", () => {
    resetBirthdayMessageForm();
    setMessage(document.getElementById("birthdayMessageSaveMessage"), "Edit cancelled.");
  });
  document.getElementById("savedBirthdayMessageList")?.addEventListener("click", setupSavedBirthdayMessageActions);
  setupPhotoUpload();
  fillSettings();
}

async function initializeProtectedPage(user) {
  const loaded = await loadContext(user);
  if (!loaded) {
    await signOut(auth);
    window.location.replace("login.html?reason=not-linked");
    return;
  }

  renderGallery();
  renderHomeFeatured();
  updateHomeBirthdayCountdown();
  if (document.getElementById("homeBirthdayCount")) setInterval(updateHomeBirthdayCountdown, 1000);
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
      window.location.replace("login.html?reason=not-linked");
    });
  });
}

