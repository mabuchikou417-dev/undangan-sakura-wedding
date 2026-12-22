/**
 * HARU NO SAKURA (春の桜) — Pure Guest Wedding Invitation Runtime (index.html)
 * 100% Clean Wedding Invitation (Zero Admin UI, Zero QRIS, Full Dynamic Couple Name Sync)
 */

(function HaruSakuraGuestApp() {
  "use strict";
  window.__HARU_GUEST_APP_FN__ = HaruSakuraGuestApp;

  const DB_NAME = "HaruNoSakuraWeddingDB";
  const DB_STORE = "weddingState";
  const CONFIG_KEY = "customWeddingConfig_v1";
  const GUEST_WISHES_KEY = "haruSakuraGuestWishes_v2";
  const LIKED_WISHES_KEY = "haruSakuraLikedWishes_v2";
  const RSVP_KEY = "haruSakuraRsvp_v1";

  const INDO_MONTHS = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  let state = {
    config: clone(window.DEFAULT_WEDDING_CONFIG),
    guestName: "Tamu Kehormatan",
    guestSession: "🌸 Tamu Undangan Spesial",
    isGuestLink: false,
    galleryIndex: 0,
    selectedMood: "🌸 Barakallah",
    guestWishes: [],
    starterAamiinDelta: {},
    likedWishes: {},
    autoplayActive: false,
    autoplayTimer: null,
    autoplayProgress: 0,
    storyStepIndex: 0,
    countdownTimer: null
  };

  let sakuraEngine = null;
  let audioEngine = null;

  /* =======================================================================
     1. AUTO-SYNC & NORMALIZE CONFIG (Fixes Stuck Default Names Everywhere!)
     ======================================================================= */
  function normalizeAndSyncConfig(rawCfg) {
    const def = clone(window.DEFAULT_WEDDING_CONFIG);
    const cfg = Object.assign(clone(def), rawCfg || {});
    cfg.couple = Object.assign(clone(def.couple), (rawCfg && rawCfg.couple) || {});
    cfg.couple.groom = Object.assign(clone(def.couple.groom), (rawCfg?.couple?.groom) || {});
    cfg.couple.bride = Object.assign(clone(def.couple.bride), (rawCfg?.couple?.bride) || {});
    cfg.displayDate = Object.assign(clone(def.displayDate), (rawCfg && rawCfg.displayDate) || {});
    cfg.meta = Object.assign(clone(def.meta), (rawCfg && rawCfg.meta) || {});
    cfg.gifts = Object.assign(clone(def.gifts), (rawCfg && rawCfg.gifts) || {});

    // Always keep nicknameGroom & nicknameBride in sync with shortName
    cfg.couple.nicknameGroom = (cfg.couple.groom.shortName || cfg.couple.nicknameGroom || "Mempelai Pria").trim();
    cfg.couple.nicknameBride = (cfg.couple.bride.shortName || cfg.couple.nicknameBride || "Mempelai Wanita").trim();

    const gShort = cfg.couple.nicknameGroom;
    const bShort = cfg.couple.nicknameBride;
    const namesChanged = gShort !== "Rizky" || bShort !== "Aulia";

    // Auto-sync Hashtag if it was left on the default RizkyAulia sample
    if (namesChanged && (!cfg.meta.hashtag || cfg.meta.hashtag === "#RizkyAuliaHaruNoSakura")) {
      const cleanG = gShort.replace(/[^a-zA-Z0-9]/g, "");
      const cleanB = bShort.replace(/[^a-zA-Z0-9]/g, "");
      cfg.meta.hashtag = `#TheWeddingOf${cleanG}${cleanB}`;
    }

    // Auto-sync Bank Holders & Physical Gift Recipient if still on default sample names
    if (cfg.gifts.accounts && cfg.gifts.accounts[0]) {
      if (namesChanged && cfg.gifts.accounts[0].holder === "Muhammad Rizky Pratama") {
        cfg.gifts.accounts[0].holder = cfg.couple.groom.fullName;
      }
    }
    if (cfg.gifts.accounts && cfg.gifts.accounts[1]) {
      if (
        namesChanged &&
        (cfg.gifts.accounts[1].holder === "Aulia Zahra Maharani" ||
          cfg.gifts.accounts[1].holder === "dr. Aulia Zahra Maharani")
      ) {
        cfg.gifts.accounts[1].holder = cfg.couple.bride.fullName;
      }
    }
    if (cfg.gifts.physicalAddress) {
      const rec = cfg.gifts.physicalAddress.recipient || "";
      if (namesChanged && (rec === "Rizky Pratama & Aulia Zahra" || rec === "Rizky & Aulia")) {
        cfg.gifts.physicalAddress.recipient = `${gShort} & ${bShort}`;
      }
    }

    // Auto-sync Turut Mengundang parents lines if parents changed from default
    if (Array.isArray(cfg.turutMengundang)) {
      const gParentsChanged =
        cfg.couple.groom.fatherName !== "Bapak H. Hendra Wijaya" ||
        cfg.couple.groom.motherName !== "Ibu Hj. Ratna Kusumawati";
      const bParentsChanged =
        cfg.couple.bride.fatherName !== "Bapak Drs. H. Ahmad Fauzi" ||
        cfg.couple.bride.motherName !== "Ibu Hj. Siti Nurhaliza";

      if (
        gParentsChanged &&
        cfg.turutMengundang[0] === "Keluarga Besar Bapak H. Hendra Wijaya & Ibu Hj. Ratna Kusumawati"
      ) {
        cfg.turutMengundang[0] = `Keluarga Besar ${cfg.couple.groom.fatherName} & ${cfg.couple.groom.motherName}`;
      }
      if (
        bParentsChanged &&
        cfg.turutMengundang[1] === "Keluarga Besar Bapak Drs. H. Ahmad Fauzi & Ibu Hj. Siti Nurhaliza"
      ) {
        cfg.turutMengundang[1] = `Keluarga Besar ${cfg.couple.bride.fatherName} & ${cfg.couple.bride.motherName}`;
      }
    }

    // Always ensure starter wishes use dynamic {groom} & {bride} templates (never stuck on Rizky/Aulia!)
    cfg.initialWishes = clone(def.initialWishes);
    if (typeof rawCfg?.showStarterWishes === "boolean") {
      cfg.showStarterWishes = rawCfg.showStarterWishes;
    }

    // Strip any legacy QRIS properties
    delete cfg.gifts.qrisTitle;
    delete cfg.gifts.qrisPayload;
    delete cfg.gifts.customQrisImage;

    return cfg;
  }

  /* =======================================================================
     2. INDEXED-DB LOADER (Reads Admin Updates When Previewed on Same Browser)
     ======================================================================= */
  function openDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async function loadPersistentConfig() {
    // If this is an exported standalone guest HTML file, use its baked-in DEFAULT_WEDDING_CONFIG directly!
    if (window.__HARU_STANDALONE_EXPORT__) {
      state.config = normalizeAndSyncConfig(window.DEFAULT_WEDDING_CONFIG);
      return;
    }

    try {
      const db = await openDB();
      if (db) {
        const saved = await new Promise((res) => {
          const tx = db.transaction(DB_STORE, "readonly");
          const req = tx.objectStore(DB_STORE).get(CONFIG_KEY);
          req.onsuccess = () => res(req.result || null);
          req.onerror = () => res(null);
        });
        if (saved && saved.config) {
          state.config = normalizeAndSyncConfig(saved.config);
          return;
        }
      }
    } catch (_) {}

    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.config) {
          state.config = normalizeAndSyncConfig(parsed.config);
          return;
        }
      }
    } catch (_) {}

    state.config = normalizeAndSyncConfig(window.DEFAULT_WEDDING_CONFIG);
  }

  /* =======================================================================
     3. TOAST & CLIPBOARD HELPERS
     ======================================================================= */
  let toastTimeout = null;
  function showToast(msg) {
    const el = document.getElementById("sakura-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.classList.remove("show"), 2600);
  }

  async function copyText(text, label = "Teks") {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} berhasil disalin 🌸`);
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast(`${label} berhasil disalin 🌸`);
    }
  }

  /* =======================================================================
     4. URL QUERY PARAMS (?to=Nama+Tamu&sesi=VIP)
     ======================================================================= */
  function parseGuestParams() {
    const params = new URLSearchParams(window.location.search);
    const to = params.get("to") || params.get("kpd") || params.get("tamu");
    const sesi = params.get("sesi");

    if (to && to.trim()) {
      state.guestName = to.trim();
      state.isGuestLink = true;
    }
    if (sesi && sesi.trim()) {
      state.guestSession = `🌸 ${sesi.trim()}`;
    }

    const rsvpName = document.getElementById("rsvp-name");
    const wishName = document.getElementById("wish-name");
    if (state.isGuestLink) {
      if (rsvpName && !rsvpName.value) rsvpName.value = state.guestName;
      if (wishName && !wishName.value) wishName.value = state.guestName;
    }
  }

  /* =======================================================================
     5. RENDER ENTIRE INVITATION
     ======================================================================= */
  function renderInvitation() {
    const cfg = state.config;
    const groomNick = cfg.couple.nicknameGroom || cfg.couple.groom.shortName;
    const brideNick = cfg.couple.nicknameBride || cfg.couple.bride.shortName;
    const pairTitle = `${groomNick} & ${brideNick}`;

    document.title = `The Wedding of ${pairTitle} — Haru no Sakura • 春の桜`;

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    const setSrc = (id, src) => {
      const el = document.getElementById(id);
      if (el && src) el.src = src;
    };

    // Cover Gate & Hero
    setSrc("gate-couple-photo", cfg.couple.heroPhoto);
    setSrc("hero-main-photo", cfg.couple.heroPhoto);
    setSrc("closing-couple-photo", cfg.couple.heroPhoto);

    setTxt("gate-couple-names", pairTitle);
    setTxt("hero-couple-names", pairTitle);
    setTxt("closing-couple-names", pairTitle);
    setTxt("qr-couple-title", pairTitle);

    const dd = cfg.displayDate;
    const monthIdx = Math.max(1, INDO_MONTHS.indexOf(dd.monthName) + 1);
    const padMonth = String(monthIdx).padStart(2, "0");
    setTxt("gate-date-line", `${dd.dayName} • ${dd.dayNumber} . ${padMonth} . ${dd.year}`);
    setTxt("qr-event-date", `${dd.dayName}, ${dd.dayNumber} ${dd.monthName} ${dd.year}`);

    setTxt("gate-guest-name", state.guestName);
    setTxt("gate-guest-session", state.guestSession);
    setTxt("qr-guest-title", state.guestName);

    setTxt("hero-hashtag", cfg.meta.hashtag || `#TheWeddingOf${groomNick}${brideNick}`);
    setTxt("hero-day-name", dd.dayName);
    setTxt("hero-day-num", dd.dayNumber);
    setTxt("hero-month-name", dd.monthName);
    setTxt("hero-year", dd.year);
    setTxt("hero-hijri-date", cfg.displayDate.hijriDate || "");

    // Groom Profile
    setSrc("groom-photo", cfg.couple.groom.photo);
    setTxt("groom-short-name", cfg.couple.groom.shortName);
    setTxt("groom-full-name", cfg.couple.groom.fullName);
    const groomParentsEl = document.getElementById("groom-parents");
    if (groomParentsEl) {
      groomParentsEl.innerHTML = `${escapeHtml(cfg.couple.groom.childOrder)} dari<br/><strong>${escapeHtml(cfg.couple.groom.fatherName)}</strong> &amp; <strong>${escapeHtml(cfg.couple.groom.motherName)}</strong>`;
    }
    setTxt("groom-bio", cfg.couple.groom.bio ? `“${cfg.couple.groom.bio}”` : "");
    const gIg = document.getElementById("groom-ig-link");
    if (gIg) {
      if (cfg.couple.groom.instagram) {
        gIg.style.display = "inline-flex";
        setTxt("groom-ig-handle", cfg.couple.groom.instagram);
        gIg.href = formatIgUrl(cfg.couple.groom.instagram, cfg.couple.groom.instagramUrl);
      } else {
        gIg.style.display = "none";
      }
    }

    // Bride Profile
    setSrc("bride-photo", cfg.couple.bride.photo);
    setTxt("bride-short-name", cfg.couple.bride.shortName);
    setTxt("bride-full-name", cfg.couple.bride.fullName);
    const brideParentsEl = document.getElementById("bride-parents");
    if (brideParentsEl) {
      brideParentsEl.innerHTML = `${escapeHtml(cfg.couple.bride.childOrder)} dari<br/><strong>${escapeHtml(cfg.couple.bride.fatherName)}</strong> &amp; <strong>${escapeHtml(cfg.couple.bride.motherName)}</strong>`;
    }
    setTxt("bride-bio", cfg.couple.bride.bio ? `“${cfg.couple.bride.bio}”` : "");
    const bIg = document.getElementById("bride-ig-link");
    if (bIg) {
      if (cfg.couple.bride.instagram) {
        bIg.style.display = "inline-flex";
        setTxt("bride-ig-handle", cfg.couple.bride.instagram);
        bIg.href = formatIgUrl(cfg.couple.bride.instagram, cfg.couple.bride.instagramUrl);
      } else {
        bIg.style.display = "none";
      }
    }

    // Events Stack (Akad & Resepsi)
    const evWrap = document.getElementById("events-container");
    if (evWrap) {
      evWrap.innerHTML = (cfg.events || [])
        .map(
          (ev) => `
        <div class="washi-card event-card">
          <span class="event-badge">${escapeHtml(ev.badge)}</span>
          <h3 class="event-title">${escapeHtml(ev.title)}</h3>
          <p class="event-jp-sub">${escapeHtml(ev.jpSub || "")}</p>
          <div class="event-meta-box">
            <div class="event-date-text">${escapeHtml(ev.dayDate)}</div>
            <div class="event-time-text">⏰ ${escapeHtml(ev.time)}</div>
          </div>
          <p class="event-venue-name">📍 ${escapeHtml(ev.venueName)}</p>
          <p class="event-venue-address">${escapeHtml(ev.address)}</p>
          <a href="${escapeAttr(ev.mapsUrl)}" target="_blank" rel="noopener" class="btn-primary-sakura">
            <span>🗺️</span>
            <span>Lihat Lokasi di Google Maps</span>
          </a>
        </div>
      `
        )
        .join("");
    }

    // Dresscode Swatches
    setTxt("dresscode-note", cfg.dresscode.note);
    const swWrap = document.getElementById("dresscode-swatches");
    if (swWrap && cfg.dresscode.swatches) {
      swWrap.innerHTML = cfg.dresscode.swatches
        .map(
          (sw, idx) => `
        <button type="button" class="swatch-btn ${idx === 0 ? "active" : ""}" data-desc="${escapeAttr(sw.name + " — " + sw.desc)}">
          <span class="swatch-circle" style="background:${escapeAttr(sw.hex)}"></span>
          <span class="swatch-name">${escapeHtml(sw.name)}</span>
        </button>
      `
        )
        .join("");
      swWrap.querySelectorAll(".swatch-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          swWrap.querySelectorAll(".swatch-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          setTxt("dresscode-active-desc", btn.getAttribute("data-desc"));
        });
      });
    }

    // Venue Map
    const mainEvent = cfg.events[1] || cfg.events[0];
    if (mainEvent) {
      setTxt("map-venue-label", `${mainEvent.venueName} — ${mainEvent.address}`);
      const mainMapsBtn = document.getElementById("btn-main-maps");
      if (mainMapsBtn) mainMapsBtn.href = mainEvent.mapsUrl;
    }
    const mapIframe = document.getElementById("venue-map-iframe");
    if (mapIframe && mapIframe.getAttribute("src") !== cfg.mapEmbedUrl) {
      mapIframe.src = cfg.mapEmbedUrl;
    }

    // Live Stream
    const lsCard = document.getElementById("livestream-card");
    if (lsCard) {
      lsCard.style.display = cfg.liveStream && cfg.liveStream.enabled ? "block" : "none";
      setTxt("livestream-time", cfg.liveStream.timeInfo || `${dd.dayName}, ${dd.dayNumber} ${dd.monthName} ${dd.year}`);
      const igLive = document.getElementById("btn-ig-live");
      const ytLive = document.getElementById("btn-yt-live");
      if (igLive) igLive.href = cfg.liveStream.igLiveUrl || "#";
      if (ytLive) ytLive.href = cfg.liveStream.ytLiveUrl || "#";
    }

    // Love Story Timeline
    const storyWrap = document.getElementById("story-timeline");
    if (storyWrap) {
      storyWrap.innerHTML = (cfg.loveStory || [])
        .map(
          (st) => `
        <div class="story-item">
          <div class="story-node">🌸</div>
          <div class="story-season">${escapeHtml(st.season)}</div>
          <h3 class="story-heading">${escapeHtml(st.title)}</h3>
          <p class="story-body">${escapeHtml(st.text)}</p>
        </div>
      `
        )
        .join("");
    }

    // Gallery & Gifts (Bank + Physical Gift ONLY — No QRIS)
    renderGallery();
    renderGifts();

    // Turut Mengundang
    const turutEl = document.getElementById("turut-list");
    if (turutEl) {
      turutEl.innerHTML = (cfg.turutMengundang || [])
        .filter(Boolean)
        .map((item) => `<li>🌸 ${escapeHtml(item)}</li>`)
        .join("");
    }

    // Check-In QR Codes (Guest Pass ONLY — not payment QRIS)
    const qrPayload = `WEDDING:${pairTitle}|GUEST:${state.guestName}|DATE:${dd.dayNumber}-${dd.monthName}-${dd.year}`;
    window.renderStylizedQRCode(document.getElementById("gate-mini-qr"), qrPayload, "#B83B66");
    window.renderStylizedQRCode(document.getElementById("modal-qr-svg-wrap"), qrPayload, "#B83B66");

    updateCalendarLinks();
    startCountdown();
    renderWishes();
  }

  function formatIgUrl(handle, fallback) {
    if (!handle) return fallback || "https://instagram.com";
    const clean = handle.replace(/^@/, "").trim();
    return clean ? `https://instagram.com/${clean}` : fallback || "https://instagram.com";
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  /* =======================================================================
     6. GALLERY CAROUSEL, SWIPE & LIGHTBOX
     ======================================================================= */
  function renderGallery() {
    const items = state.config.gallery || [];
    if (!items.length) return;
    if (state.galleryIndex >= items.length) state.galleryIndex = 0;

    const active = items[state.galleryIndex];
    const mainImg = document.getElementById("gallery-active-img");
    const capEl = document.getElementById("gallery-active-caption");
    const cntEl = document.getElementById("gallery-counter");
    const thumbsEl = document.getElementById("gallery-thumbs");

    if (mainImg) mainImg.src = active.src;
    if (capEl) capEl.textContent = active.caption || "";
    if (cntEl) cntEl.textContent = `${state.galleryIndex + 1}/${items.length}`;

    if (thumbsEl) {
      thumbsEl.style.gridTemplateColumns = `repeat(${Math.min(items.length, 5)}, 1fr)`;
      thumbsEl.innerHTML = items
        .map(
          (g, idx) => `
        <button type="button" class="gallery-thumb-btn ${idx === state.galleryIndex ? "active" : ""}" data-gidx="${idx}" aria-label="Pilih foto ${idx + 1}">
          <img src="${escapeAttr(g.src)}" alt="Thumbnail ${idx + 1}" />
        </button>
      `
        )
        .join("");

      thumbsEl.querySelectorAll(".gallery-thumb-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.galleryIndex = Number(btn.getAttribute("data-gidx"));
          renderGallery();
        });
      });
    }
  }

  function stepGallery(delta) {
    const items = state.config.gallery || [];
    if (!items.length) return;
    state.galleryIndex = (state.galleryIndex + delta + items.length) % items.length;
    renderGallery();
  }

  /* =======================================================================
     7. AMPLOP DIGITAL (BANK CARDS & PHYSICAL GIFT — ZERO QRIS)
     ======================================================================= */
  function renderGifts() {
    const gifts = state.config.gifts;
    const bankWrap = document.getElementById("bank-cards-container");
    if (bankWrap && gifts.accounts) {
      bankWrap.innerHTML = gifts.accounts
        .filter((acc) => acc.bank || acc.number)
        .map(
          (acc) => `
        <div class="bank-atm-card" style="background: ${acc.accent || "linear-gradient(135deg, #f48fb1, #b83b66)"};">
          <div class="atm-top-row">
            <span class="atm-bank-name">${escapeHtml(acc.bank)}</span>
            <span class="atm-chip"></span>
          </div>
          <div class="atm-number">${escapeHtml(acc.number)}</div>
          <div class="atm-holder">a.n. ${escapeHtml(acc.holder)}</div>
          <button type="button" class="btn-copy-rek" data-rek="${escapeAttr(acc.number)}" data-bank="${escapeAttr(acc.bank)}">
            <span>📋</span>
            <span>Salin Nomor Rekening</span>
          </button>
        </div>
      `
        )
        .join("");

      bankWrap.querySelectorAll(".btn-copy-rek").forEach((btn) => {
        btn.addEventListener("click", () => {
          copyText(btn.getAttribute("data-rek"), `Rekening ${btn.getAttribute("data-bank")}`);
        });
      });
    }

    if (gifts.physicalAddress) {
      const p = gifts.physicalAddress;
      const rName = document.getElementById("gift-recipient-name");
      const rPhone = document.getElementById("gift-recipient-phone");
      const rAddr = document.getElementById("gift-recipient-addr");
      if (rName) rName.textContent = p.recipient;
      if (rPhone) rPhone.textContent = p.phone ? `📞 ${p.phone}` : "";
      if (rAddr) rAddr.textContent = p.address;
    }
  }

  /* =======================================================================
     8. COUNTDOWN & CALENDAR
     ======================================================================= */
  function startCountdown() {
    if (state.countdownTimer) clearInterval(state.countdownTimer);
    const tick = () => {
      const target = new Date(state.config.weddingDateISO).getTime();
      const diff = Math.max(0, target - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      const pad = (n) => String(n).padStart(2, "0");
      const dEl = document.getElementById("cd-days");
      const hEl = document.getElementById("cd-hours");
      const mEl = document.getElementById("cd-mins");
      const sEl = document.getElementById("cd-secs");
      if (dEl) dEl.textContent = pad(days);
      if (hEl) hEl.textContent = pad(hours);
      if (mEl) mEl.textContent = pad(mins);
      if (sEl) sEl.textContent = pad(secs);
    };
    tick();
    state.countdownTimer = setInterval(tick, 1000);
  }

  function updateCalendarLinks() {
    const cfg = state.config;
    const start = new Date(cfg.weddingDateISO);
    if (isNaN(start.getTime())) return;
    const end = new Date(start.getTime() + 6 * 60 * 60 * 1000);

    const fmtCal = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const title = `Pernikahan ${cfg.couple.nicknameGroom} & ${cfg.couple.nicknameBride}`;
    const mainEv = cfg.events[1] || cfg.events[0];
    const loc = mainEv ? `${mainEv.venueName}, ${mainEv.address}` : "";
    const details = `Mohon doa restu pada pernikahan ${cfg.couple.groom.fullName} & ${cfg.couple.bride.fullName}.`;

    const gcalUrl =
      `https://calendar.google.com/calendar/render?action=TEMPLATE` +
      `&text=${encodeURIComponent(title)}` +
      `&dates=${fmtCal(start)}/${fmtCal(end)}` +
      `&details=${encodeURIComponent(details)}` +
      `&location=${encodeURIComponent(loc)}`;

    const btnGcal = document.getElementById("btn-google-cal");
    if (btnGcal) btnGcal.href = gcalUrl;
  }

  function downloadIcsReminder() {
    const cfg = state.config;
    const start = new Date(cfg.weddingDateISO);
    const end = new Date(start.getTime() + 6 * 60 * 60 * 1000);
    const fmt = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const mainEv = cfg.events[1] || cfg.events[0];

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//HaruNoSakura//WeddingInvitation//ID",
      "BEGIN:VEVENT",
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:Pernikahan ${cfg.couple.nicknameGroom} & ${cfg.couple.nicknameBride}`,
      `LOCATION:${mainEv ? mainEv.venueName + " - " + mainEv.address : ""}`,
      `DESCRIPTION:Undangan Pernikahan ${cfg.couple.groom.fullName} & ${cfg.couple.bride.fullName}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pengingat-wedding-${cfg.couple.nicknameGroom.toLowerCase()}-${cfg.couple.nicknameBride.toLowerCase()}.ics`;
    a.click();
    showToast("File kalender (.ics) diunduh 📅");
  }

  /* =======================================================================
     9. DYNAMIC WISHES WALL (Starter Wishes Always Follow Inputted Couple Names!)
     ======================================================================= */
  function loadGuestWishes() {
    // Clean up legacy v1 hardcoded Rizky/Aulia cache so old dummy names never appear again
    try {
      localStorage.removeItem("haruSakuraWishes_v1");
    } catch (_) {}

    try {
      const raw = localStorage.getItem(GUEST_WISHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) state.guestWishes = parsed;
      }
      const likedRaw = localStorage.getItem(LIKED_WISHES_KEY);
      if (likedRaw) {
        const parsedLikes = JSON.parse(likedRaw);
        if (parsedLikes && typeof parsedLikes === "object") {
          state.likedWishes = parsedLikes.liked || {};
          state.starterAamiinDelta = parsedLikes.starterDelta || {};
        }
      }
    } catch (_) {}
  }

  function saveGuestWishes() {
    try {
      localStorage.setItem(GUEST_WISHES_KEY, JSON.stringify(state.guestWishes));
      localStorage.setItem(
        LIKED_WISHES_KEY,
        JSON.stringify({
          liked: state.likedWishes,
          starterDelta: state.starterAamiinDelta
        })
      );
    } catch (_) {}
  }

  function getCombinedWishes() {
    const cfg = state.config;
    const groomNick = cfg.couple.nicknameGroom || cfg.couple.groom.shortName;
    const brideNick = cfg.couple.nicknameBride || cfg.couple.bride.shortName;

    const starters =
      cfg.showStarterWishes === false
        ? []
        : (cfg.initialWishes || []).map((sw) => {
            const tpl = sw.messageTemplate || sw.message || "";
            const msg = tpl
              .replace(/\{groom\}/g, groomNick)
              .replace(/\{bride\}/g, brideNick);
            const delta = Number(state.starterAamiinDelta[sw.id] || 0);
            return {
              id: sw.id,
              isStarter: true,
              name: sw.name,
              attendance: sw.attendance,
              mood: sw.mood,
              message: msg,
              time: sw.time,
              aamiinCount: Math.max(0, Number(sw.aamiinCount || 0) + delta)
            };
          });

    return [...state.guestWishes, ...starters];
  }

  function renderWishes() {
    const feed = document.getElementById("wishes-feed");
    if (!feed) return;

    const allWishes = getCombinedWishes();
    let hadirCnt = 0;
    let totalAamiin = 0;

    allWishes.forEach((w) => {
      const att = (w.attendance || "").toLowerCase();
      if (att.includes("hadir") && !att.includes("virtual")) {
        hadirCnt++;
      }
      totalAamiin += Number(w.aamiinCount || 0);
    });

    const stTotal = document.getElementById("stat-total-wishes");
    const stHadir = document.getElementById("stat-hadir-count");
    const stAamiin = document.getElementById("stat-total-aamiin");
    if (stTotal) stTotal.textContent = allWishes.length;
    if (stHadir) stHadir.textContent = hadirCnt;
    if (stAamiin) stAamiin.textContent = totalAamiin;

    if (!allWishes.length) {
      feed.innerHTML = `
        <div style="text-align:center;padding:22px 14px;color:var(--ink-muted);font-size:0.80rem;background:#FFF8FA;border-radius:16px;border:1px dashed var(--border-sakura);">
          🌸 Jadilah yang pertama menuliskan ucapan &amp; doa restu untuk kedua mempelai.
        </div>
      `;
      return;
    }

    feed.innerHTML = allWishes
      .map((w) => {
        const liked = Boolean(state.likedWishes[w.id]);
        return `
        <article class="ema-wish-card">
          <div class="ema-wish-top">
            <div>
              <div class="ema-author">${escapeHtml(w.name)}</div>
              <span class="ema-attend-tag">${escapeHtml(w.attendance)}</span>
            </div>
            <span class="ema-mood-tag">${escapeHtml(w.mood || "🌸 Barakallah")}</span>
          </div>
          <p class="ema-message">${escapeHtml(w.message)}</p>
          <div class="ema-footer">
            <span>🕒 ${escapeHtml(w.time || "Baru saja")}</span>
            <button type="button" class="btn-aamiin ${liked ? "liked" : ""}" data-wish-id="${escapeAttr(w.id)}" data-is-starter="${w.isStarter ? "1" : "0"}">
              <span>🤲</span>
              <span>Aamiin • ${Number(w.aamiinCount || 0)}</span>
            </button>
          </div>
        </article>
      `;
      })
      .join("");

    feed.querySelectorAll(".btn-aamiin").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const id = btn.getAttribute("data-wish-id");
        const isStarter = btn.getAttribute("data-is-starter") === "1";
        const currentlyLiked = Boolean(state.likedWishes[id]);

        if (isStarter) {
          state.starterAamiinDelta[id] = Number(state.starterAamiinDelta[id] || 0) + (currentlyLiked ? -1 : 1);
        } else {
          const item = state.guestWishes.find((x) => x.id === id);
          if (item) {
            item.aamiinCount = Math.max(0, Number(item.aamiinCount || 0) + (currentlyLiked ? -1 : 1));
          }
        }

        if (currentlyLiked) {
          delete state.likedWishes[id];
        } else {
          state.likedWishes[id] = true;
          if (sakuraEngine) {
            const rect = document.getElementById("sakura-canvas").getBoundingClientRect();
            sakuraEngine.spawnBurst(e.clientX - rect.left, e.clientY - rect.top, 10);
          }
        }

        saveGuestWishes();
        renderWishes();
      });
    });
  }

  /* =======================================================================
     10. DOWNLOADABLE HIGH-DPI PNG VIP CHECK-IN QR PASS
     ======================================================================= */
  function downloadCheckInPng() {
    const canvas = document.createElement("canvas");
    canvas.width = 760;
    canvas.height = 1040;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 0, 1040);
    grad.addColorStop(0, "#FFF3F7");
    grad.addColorStop(0.5, "#FFFFFF");
    grad.addColorStop(1, "#FCE6EE");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 760, 1040);

    ctx.strokeStyle = "#C79452";
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 704, 984);
    ctx.strokeStyle = "#E46893";
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, 676, 956);

    ctx.textAlign = "center";
    ctx.fillStyle = "#B83B66";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("🌸 HARU NO SAKURA • VIP CHECK-IN PASS 🌸", 380, 110);

    const cfg = state.config;
    const pair = `${cfg.couple.nicknameGroom} & ${cfg.couple.nicknameBride}`;
    ctx.fillStyle = "#2D1A22";
    ctx.font = "italic bold 64px Georgia, serif";
    ctx.fillText(pair, 380, 200);

    const dd = cfg.displayDate;
    ctx.fillStyle = "#9B6C30";
    ctx.font = "bold 26px Georgia, serif";
    ctx.fillText(`${dd.dayName}, ${dd.dayNumber} ${dd.monthName} ${dd.year}`, 380, 250);

    const svgEl = document.querySelector("#modal-qr-svg-wrap svg");
    if (svgEl) {
      const xml = new XMLSerializer().serializeToString(svgEl);
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(180, 300, 400, 400);
        ctx.strokeStyle = "#E46893";
        ctx.strokeRect(180, 300, 400, 400);
        ctx.drawImage(img, 190, 310, 380, 380);

        ctx.fillStyle = "#8B6876";
        ctx.font = "22px sans-serif";
        ctx.fillText("Kepada Yth. Tamu Kehormatan:", 380, 770);

        ctx.fillStyle = "#2D1A22";
        ctx.font = "bold 38px Georgia, serif";
        ctx.fillText(state.guestName, 380, 825);

        const mainEv = cfg.events[1] || cfg.events[0];
        ctx.fillStyle = "#5C3D49";
        ctx.font = "22px sans-serif";
        ctx.fillText(mainEv ? mainEv.venueName : "", 380, 885);

        ctx.fillStyle = "#6D9B76";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText("Tunjukkan kartu ini di meja buku tamu & suvenir", 380, 945);

        const link = document.createElement("a");
        link.download = `QR-Pass-${state.guestName.replace(/\s+/g, "-")}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
        showToast("Kartu Check-In QR berhasil diunduh 🎫");
      };
      img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(xml)));
    }
  }

  /* =======================================================================
     11. AUTOPLAY STORY MODE
     ======================================================================= */
  function startAutoplayStory() {
    state.autoplayActive = true;
    const fab = document.getElementById("fab-autoplay");
    const icon = document.getElementById("autoplay-icon");
    const wrap = document.getElementById("autoplay-progress-wrap");
    const bar = document.getElementById("autoplay-progress-bar");

    if (fab) fab.classList.add("is-active");
    if (icon) icon.textContent = "⏸️";
    if (wrap) wrap.classList.add("active");

    const sections = Array.from(document.querySelectorAll("[data-story-step]"));
    if (!sections.length) return;

    const scrollMiddle = window.scrollY + window.innerHeight * 0.35;
    let currentIdx = 0;
    sections.forEach((sec, idx) => {
      if (sec.offsetTop <= scrollMiddle) currentIdx = idx;
    });
    state.storyStepIndex = currentIdx;
    state.autoplayProgress = 0;

    if (state.autoplayTimer) clearInterval(state.autoplayTimer);
    state.autoplayTimer = setInterval(() => {
      if (!state.autoplayActive) return;
      state.autoplayProgress += 2;
      if (bar) {
        const overall = ((state.storyStepIndex + state.autoplayProgress / 100) / sections.length) * 100;
        bar.style.width = `${Math.min(100, overall)}%`;
      }
      if (state.autoplayProgress >= 100) {
        state.autoplayProgress = 0;
        state.storyStepIndex++;
        if (state.storyStepIndex >= sections.length) {
          stopAutoplayStory("Kisah undangan selesai diputar 🌸");
          return;
        }
        sections[state.storyStepIndex].scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 90);
  }

  function stopAutoplayStory(toastMsg = "") {
    state.autoplayActive = false;
    if (state.autoplayTimer) {
      clearInterval(state.autoplayTimer);
      state.autoplayTimer = null;
    }
    const fab = document.getElementById("fab-autoplay");
    const icon = document.getElementById("autoplay-icon");
    const wrap = document.getElementById("autoplay-progress-wrap");
    if (fab) fab.classList.remove("is-active");
    if (icon) icon.textContent = "▶️";
    if (wrap) wrap.classList.remove("active");
    if (toastMsg) showToast(toastMsg);
  }

  /* =======================================================================
     12. EVENT LISTENERS & LIVE SYNC FROM ADMIN PAGE
     ======================================================================= */
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("open");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
  }

  function bindUIEvents() {
    // Open Shoji Sliding Doors Gate
    const btnOpenGate = document.getElementById("btn-open-gate");
    if (btnOpenGate) {
      btnOpenGate.addEventListener("click", () => {
        const gate = document.getElementById("shoji-gate");
        if (gate) gate.classList.add("is-open");
        document.body.classList.remove("gate-locked");

        if (audioEngine) {
          audioEngine.playFurinChime();
          setTimeout(() => {
            audioEngine.start();
            const fabMusic = document.getElementById("fab-music");
            if (fabMusic) fabMusic.classList.add("playing", "is-active");
          }, 420);
        }
        if (sakuraEngine) {
          sakuraEngine.triggerGateGust();
        }
      });
    }

    // Music Toggle FAB
    const fabMusic = document.getElementById("fab-music");
    if (fabMusic) {
      fabMusic.addEventListener("click", () => {
        if (!audioEngine) return;
        const playing = audioEngine.toggle();
        fabMusic.classList.toggle("playing", playing);
        fabMusic.classList.toggle("is-active", playing);
        showToast(playing ? "Musik Musim Semi Sakura diputar 🎵" : "Musik dijeda 🔇");
      });
    }

    // Autoplay Story Mode FAB
    const fabAuto = document.getElementById("fab-autoplay");
    if (fabAuto) {
      fabAuto.addEventListener("click", () => {
        if (state.autoplayActive) {
          stopAutoplayStory("Mode Autoplay Story dijeda");
        } else {
          startAutoplayStory();
          showToast("Mode Autoplay Story aktif 🌸");
        }
      });
    }

    ["wheel", "touchmove"].forEach((evt) => {
      window.addEventListener(
        evt,
        () => {
          if (state.autoplayActive) stopAutoplayStory();
        },
        { passive: true }
      );
    });

    // QR Check-in Pass Modal
    ["fab-qr", "gate-mini-qr", "btn-show-qr-after-rsvp"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", () => openModal("modal-qr"));
    });

    const btnDlQr = document.getElementById("btn-download-qr-png");
    if (btnDlQr) btnDlQr.addEventListener("click", downloadCheckInPng);

    // Close Modals
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.classList.remove("open");
      });
    });

    // Gallery Controls, Swipe & Lightbox
    const gPrev = document.getElementById("gallery-prev");
    const gNext = document.getElementById("gallery-next");
    const gImg = document.getElementById("gallery-active-img");
    if (gPrev) gPrev.addEventListener("click", () => stepGallery(-1));
    if (gNext) gNext.addEventListener("click", () => stepGallery(1));
    if (gImg) {
      gImg.addEventListener("click", () => {
        const item = state.config.gallery[state.galleryIndex];
        if (!item) return;
        document.getElementById("lightbox-img").src = item.src;
        document.getElementById("lightbox-caption").textContent = item.caption || "";
        openModal("modal-lightbox");
      });
    }

    const gStage = document.getElementById("gallery-stage");
    if (gStage) {
      let touchStartX = 0;
      gStage.addEventListener(
        "touchstart",
        (e) => {
          touchStartX = e.changedTouches[0].screenX;
        },
        { passive: true }
      );
      gStage.addEventListener(
        "touchend",
        (e) => {
          const dx = e.changedTouches[0].screenX - touchStartX;
          if (Math.abs(dx) > 42) stepGallery(dx < 0 ? 1 : -1);
        },
        { passive: true }
      );
    }

    // Gift Tabs (Bank & Physical Gift)
    document.querySelectorAll("[data-gift-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-gift-tab");
        document.querySelectorAll("[data-gift-tab]").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".gift-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        const panel = document.getElementById(`gift-panel-${tab}`);
        if (panel) panel.classList.add("active");
      });
    });

    // Copy Venue & Physical Gift Address + .ics download
    const btnCopyVenue = document.getElementById("btn-copy-venue-addr");
    if (btnCopyVenue) {
      btnCopyVenue.addEventListener("click", () => {
        const ev = state.config.events[1] || state.config.events[0];
        if (ev) copyText(`${ev.venueName} — ${ev.address}`, "Alamat lokasi acara");
      });
    }
    const btnCopyGiftAddr = document.getElementById("btn-copy-gift-addr");
    if (btnCopyGiftAddr) {
      btnCopyGiftAddr.addEventListener("click", () => {
        const p = state.config.gifts.physicalAddress;
        copyText(`${p.recipient} (${p.phone}) - ${p.address}`, "Alamat pengiriman kado");
      });
    }
    const btnIcs = document.getElementById("btn-ics-cal");
    if (btnIcs) btnIcs.addEventListener("click", downloadIcsReminder);

    // RSVP Radio Choices & Submission
    document.querySelectorAll("#rsvp-status-choices .rsvp-radio-card").forEach((card) => {
      card.addEventListener("click", () => {
        document.querySelectorAll("#rsvp-status-choices .rsvp-radio-card").forEach((c) => c.classList.remove("selected"));
        card.classList.add("selected");
        document.getElementById("rsvp-status").value = card.getAttribute("data-value");
      });
    });

    const rsvpForm = document.getElementById("rsvp-form");
    if (rsvpForm) {
      rsvpForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("rsvp-name").value.trim();
        const status = document.getElementById("rsvp-status").value;
        const pax = document.getElementById("rsvp-pax").value;
        const session = document.getElementById("rsvp-session").value;
        if (!name) return;

        state.guestName = name;
        const rsvpData = { name, status, pax, session, savedAt: new Date().toISOString() };
        try {
          localStorage.setItem(RSVP_KEY, JSON.stringify(rsvpData));
        } catch (_) {}

        renderInvitation();
        const banner = document.getElementById("rsvp-saved-banner");
        const txt = document.getElementById("rsvp-saved-text");
        if (banner && txt) {
          txt.textContent = `Terima kasih ${name}! Konfirmasi (${status} • ${pax} • ${session}) telah tercatat.`;
          banner.style.display = "block";
        }
        if (sakuraEngine) sakuraEngine.triggerGateGust();
        showToast("Konfirmasi kehadiran terkirim! 🌸");
        openModal("modal-qr");
      });
    }

    // Wishes Mood Pills & Form Submit
    document.querySelectorAll("#wish-mood-pills .mood-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        document.querySelectorAll("#wish-mood-pills .mood-pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        state.selectedMood = pill.getAttribute("data-mood");
      });
    });

    const wishForm = document.getElementById("wish-form");
    if (wishForm) {
      wishForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameEl = document.getElementById("wish-name");
        const msgEl = document.getElementById("wish-message");
        const attEl = document.getElementById("wish-attendance");
        if (!nameEl.value.trim() || !msgEl.value.trim()) return;

        state.guestWishes.unshift({
          id: "gw_" + Date.now(),
          isStarter: false,
          name: nameEl.value.trim(),
          attendance: attEl.value,
          mood: state.selectedMood,
          message: msgEl.value.trim(),
          time: "Baru saja",
          aamiinCount: 1
        });
        msgEl.value = "";
        saveGuestWishes();
        renderWishes();
        if (sakuraEngine) sakuraEngine.triggerGateGust();
        showToast("Jazakumullah khairan atas doa restunya! 🤲🌸");
      });
    }

    // Live Sync when owner saves changes in admin.html
    if (window.BroadcastChannel) {
      const bc = new BroadcastChannel("haru_sakura_sync");
      bc.onmessage = async () => {
        await loadPersistentConfig();
        loadGuestWishes();
        renderInvitation();
      };
    }

    // Scroll Reveal & Bottom Glass Dock Scrollspy
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("is-visible");
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll(".reveal-on-scroll").forEach((el) => observer.observe(el));

    const dockLinks = Array.from(document.querySelectorAll(".dock-item"));
    const spyIds = ["sec-home", "sec-mempelai", "sec-acara", "sec-galeri", "sec-ucapan"];
    window.addEventListener(
      "scroll",
      () => {
        const y = window.scrollY + window.innerHeight * 0.38;
        let activeId = spyIds[0];
        spyIds.forEach((id) => {
          const sec = document.getElementById(id);
          if (sec && sec.offsetTop <= y) activeId = id;
        });
        dockLinks.forEach((lnk) => {
          lnk.classList.toggle("active", lnk.getAttribute("data-dock") === activeId);
        });
      },
      { passive: true }
    );
  }

  async function init() {
    await loadPersistentConfig();
    parseGuestParams();
    loadGuestWishes();

    sakuraEngine = new window.SakuraBreezeEngine("sakura-canvas");
    audioEngine = new window.HaruSpringAudioEngine(state.config.meta.customAudioUrl);

    renderInvitation();
    bindUIEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
