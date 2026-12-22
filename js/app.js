/**
 * HARU NO SAKURA (春の桜) — Main Mobile Application Controller
 * Includes:
 * - 3D Shoji Gate + Furin Chime + Spring Piano/Koto Audio + 60fps Sakura Breeze
 * - Autoplay Story Mode (Upgraded SangMempelai Autoplay Deck)
 * - IndexedDB High-Capacity Storage for 9 Photo Upload Slots (Hero, Groom, Bride, 5 Gallery + QRIS)
 * - Live Essential Info Editor (Mempelai, Tanggal, Akad, Resepsi, Maps, Rekening, Kado)
 * - 1-Click Portable Single-File HTML Exporter ("Bisa Dipakai Dimana Saja")
 * - WhatsApp Personalized Guest Link Generator, Smart RSVP, Downloadable PNG QR Pass & Wishes Wall
 */

(function HaruSakuraMainApp() {
  "use strict";
  window.__HARU_APP_FN__ = HaruSakuraMainApp;

  const DB_NAME = "HaruNoSakuraWeddingDB";
  const DB_STORE = "weddingState";
  const CONFIG_KEY = "customWeddingConfig_v1";
  const WISHES_KEY = "haruSakuraWishes_v1";
  const RSVP_KEY = "haruSakuraRsvp_v1";

  const INDO_DAYS = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const INDO_MONTHS = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  // Deep clone helper
  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  let state = {
    config: clone(window.DEFAULT_WEDDING_CONFIG),
    customFlags: {}, // tracks which photo slots have user-uploaded photos
    guestName: "Tamu Kehormatan",
    guestSession: "🌸 Tamu Undangan Spesial",
    isGuestLink: false,
    galleryIndex: 0,
    selectedMood: "🌸 Barakallah",
    wishes: [],
    likedWishes: {},
    autoplayActive: false,
    autoplayTimer: null,
    autoplayProgress: 0,
    storyStepIndex: 0,
    countdownTimer: null,
    activePhotoSlotId: null
  };

  let sakuraEngine = null;
  let audioEngine = null;

  /* =======================================================================
     1. INDEXED-DB STORAGE (Supports 8+ HD Uploaded Photos Effortlessly)
     ======================================================================= */
  function openDB() {
    return new Promise((resolve, reject) => {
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

  async function savePersistentConfig() {
    const payload = {
      config: state.config,
      customFlags: state.customFlags,
      updatedAt: Date.now()
    };
    try {
      const db = await openDB();
      if (db) {
        await new Promise((res) => {
          const tx = db.transaction(DB_STORE, "readwrite");
          tx.objectStore(DB_STORE).put(payload, CONFIG_KEY);
          tx.oncomplete = () => res();
          tx.onerror = () => res();
        });
        return;
      }
    } catch (_) {}
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  async function loadPersistentConfig() {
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
          state.config = Object.assign(clone(window.DEFAULT_WEDDING_CONFIG), saved.config);
          state.customFlags = saved.customFlags || {};
          return;
        }
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.config) {
          state.config = Object.assign(clone(window.DEFAULT_WEDDING_CONFIG), parsed.config);
          state.customFlags = parsed.customFlags || {};
        }
      }
    } catch (_) {}
  }

  async function clearPersistentConfig() {
    try {
      const db = await openDB();
      if (db) {
        await new Promise((res) => {
          const tx = db.transaction(DB_STORE, "readwrite");
          tx.objectStore(DB_STORE).delete(CONFIG_KEY);
          tx.oncomplete = () => res();
          tx.onerror = () => res();
        });
      }
    } catch (_) {}
    try {
      localStorage.removeItem(CONFIG_KEY);
    } catch (_) {}
  }

  /* =======================================================================
     2. TOAST & CLIPBOARD HELPERS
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
     3. URL QUERY PARAMS (?to=Nama+Tamu&sesi=VIP&edit=1)
     ======================================================================= */
  function parseGuestParams() {
    const params = new URLSearchParams(window.location.search);
    const to = params.get("to") || params.get("kpd") || params.get("tamu");
    const sesi = params.get("sesi");
    const forceEdit = params.get("edit") === "1" || params.get("admin") === "1";

    if (to && to.trim()) {
      state.guestName = to.trim();
      state.isGuestLink = true;
    }
    if (sesi && sesi.trim()) {
      state.guestSession = `🌸 ${sesi.trim()}`;
    }

    // Pre-fill guest name into RSVP & Wish inputs for zero-friction UX
    const rsvpName = document.getElementById("rsvp-name");
    const wishName = document.getElementById("wish-name");
    if (state.isGuestLink) {
      if (rsvpName && !rsvpName.value) rsvpName.value = state.guestName;
      if (wishName && !wishName.value) wishName.value = state.guestName;
    }

    // Hide owner setup pill & studio FAB when opened via guest link (?to=...), unless ?edit=1
    const topStudioBtn = document.getElementById("btn-open-studio-top");
    const fabStudioBtn = document.getElementById("fab-studio");
    if ((state.isGuestLink || window.STANDALONE_HIDE_TOP_PILL) && !forceEdit) {
      if (topStudioBtn) topStudioBtn.classList.add("guest-hidden");
      if (fabStudioBtn) fabStudioBtn.style.display = "none";
    }
  }

  /* =======================================================================
     4. RENDER ENTIRE INVITATION FROM state.config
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

    setTxt("hero-hashtag", cfg.meta.hashtag || `#${groomNick}${brideNick}Wedding`);
    setTxt("hero-day-name", dd.dayName);
    setTxt("hero-day-num", dd.dayNumber);
    setTxt("hero-month-name", dd.monthName);
    setTxt("hero-year", dd.year);
    setTxt("hero-hijri-date", cfg.displayDate.hijriDate || "");

    // Groom & Bride Profiles
    setSrc("groom-photo", cfg.couple.groom.photo);
    setTxt("groom-short-name", cfg.couple.groom.shortName);
    setTxt("groom-full-name", cfg.couple.groom.fullName);
    const groomParentsEl = document.getElementById("groom-parents");
    if (groomParentsEl) {
      groomParentsEl.innerHTML = `${escapeHtml(cfg.couple.groom.childOrder)} dari<br/><strong>${escapeHtml(cfg.couple.groom.fatherName)}</strong> &amp; <strong>${escapeHtml(cfg.couple.groom.motherName)}</strong>`;
    }
    setTxt("groom-bio", `“${cfg.couple.groom.bio || ""}”`);
    setTxt("groom-ig-handle", cfg.couple.groom.instagram || "@instagram");
    const gIg = document.getElementById("groom-ig-link");
    if (gIg) gIg.href = formatIgUrl(cfg.couple.groom.instagram, cfg.couple.groom.instagramUrl);

    setSrc("bride-photo", cfg.couple.bride.photo);
    setTxt("bride-short-name", cfg.couple.bride.shortName);
    setTxt("bride-full-name", cfg.couple.bride.fullName);
    const brideParentsEl = document.getElementById("bride-parents");
    if (brideParentsEl) {
      brideParentsEl.innerHTML = `${escapeHtml(cfg.couple.bride.childOrder)} dari<br/><strong>${escapeHtml(cfg.couple.bride.fatherName)}</strong> &amp; <strong>${escapeHtml(cfg.couple.bride.motherName)}</strong>`;
    }
    setTxt("bride-bio", `“${cfg.couple.bride.bio || ""}”`);
    setTxt("bride-ig-handle", cfg.couple.bride.instagram || "@instagram");
    const bIg = document.getElementById("bride-ig-link");
    if (bIg) bIg.href = formatIgUrl(cfg.couple.bride.instagram, cfg.couple.bride.instagramUrl);

    // Events Stack (Akad & Resepsi)
    const evWrap = document.getElementById("events-container");
    if (evWrap) {
      evWrap.innerHTML = cfg.events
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

    // Venue Map & Primary Address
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
      setTxt("livestream-time", cfg.liveStream.timeInfo);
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

    // Gallery
    renderGallery();

    // Bank Cards, QRIS & Physical Gift
    renderGifts();

    // Turut Mengundang
    const turutEl = document.getElementById("turut-list");
    if (turutEl) {
      turutEl.innerHTML = (cfg.turutMengundang || [])
        .map((item) => `<li>🌸 ${escapeHtml(item)}</li>`)
        .join("");
    }

    // QR Codes (Cover Mini QR + Modal VIP Check-in QR)
    const qrPayload = `WEDDING:${pairTitle}|GUEST:${state.guestName}|DATE:${dd.dayNumber}-${dd.monthName}-${dd.year}`;
    window.renderStylizedQRCode(document.getElementById("gate-mini-qr"), qrPayload, "#B83B66");
    window.renderStylizedQRCode(document.getElementById("modal-qr-svg-wrap"), qrPayload, "#B83B66");

    // Calendar Deep Links & Countdown
    updateCalendarLinks();
    startCountdown();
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
     5. GALLERY CAROUSEL, TOUCH SWIPE & FULL-SCREEN LIGHTBOX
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
     6. AMPLOP DIGITAL (BANK CARDS, CUSTOM/VECTOR QRIS & PHYSICAL GIFT)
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

    const qrisBox = document.getElementById("qris-box");
    const qrisTitle = document.getElementById("qris-title-text");
    if (qrisTitle) qrisTitle.textContent = gifts.qrisTitle || "QRIS All Payment";
    if (qrisBox) {
      if (gifts.customQrisImage) {
        qrisBox.innerHTML = `<img src="${escapeAttr(gifts.customQrisImage)}" alt="QRIS" style="width:100%;height:100%;object-fit:contain;" />`;
      } else {
        window.renderStylizedQRCode(qrisBox, gifts.qrisPayload || "QRIS-WEDDING-GIFT", "#2D1A22");
      }
    }

    if (gifts.physicalAddress) {
      const p = gifts.physicalAddress;
      const rName = document.getElementById("gift-recipient-name");
      const rPhone = document.getElementById("gift-recipient-phone");
      const rAddr = document.getElementById("gift-recipient-addr");
      if (rName) rName.textContent = p.recipient;
      if (rPhone) rPhone.textContent = `📞 ${p.phone}`;
      if (rAddr) rAddr.textContent = p.address;
    }
  }

  /* =======================================================================
     7. COUNTDOWN & CALENDAR (.ICS + GOOGLE CALENDAR)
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
     8. LIVE WISHES WALL (SAKURA EMA PRAYER CARDS + AAMIIN COUNTER)
     ======================================================================= */
  function loadWishes() {
    try {
      const raw = localStorage.getItem(WISHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          state.wishes = parsed;
          return;
        }
      }
    } catch (_) {}
    state.wishes = clone(state.config.initialWishes || []);
  }

  function saveWishes() {
    try {
      localStorage.setItem(WISHES_KEY, JSON.stringify(state.wishes));
    } catch (_) {}
  }

  function renderWishes() {
    const feed = document.getElementById("wishes-feed");
    if (!feed) return;

    let hadirCnt = 0;
    let totalAamiin = 0;
    state.wishes.forEach((w) => {
      if ((w.attendance || "").toLowerCase().includes("hadir") && !(w.attendance || "").toLowerCase().includes("virtual")) {
        hadirCnt++;
      }
      totalAamiin += Number(w.aamiinCount || 0);
    });

    const stTotal = document.getElementById("stat-total-wishes");
    const stHadir = document.getElementById("stat-hadir-count");
    const stAamiin = document.getElementById("stat-total-aamiin");
    if (stTotal) stTotal.textContent = state.wishes.length;
    if (stHadir) stHadir.textContent = hadirCnt;
    if (stAamiin) stAamiin.textContent = totalAamiin;

    feed.innerHTML = state.wishes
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
            <button type="button" class="btn-aamiin ${liked ? "liked" : ""}" data-wish-id="${escapeAttr(w.id)}">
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
        const item = state.wishes.find((x) => x.id === id);
        if (!item) return;
        if (state.likedWishes[id]) {
          item.aamiinCount = Math.max(0, (item.aamiinCount || 1) - 1);
          delete state.likedWishes[id];
        } else {
          item.aamiinCount = (item.aamiinCount || 0) + 1;
          state.likedWishes[id] = true;
          if (sakuraEngine) {
            const rect = document.getElementById("sakura-canvas").getBoundingClientRect();
            sakuraEngine.spawnBurst(e.clientX - rect.left, e.clientY - rect.top, 10);
          }
        }
        saveWishes();
        renderWishes();
      });
    });
  }

  /* =======================================================================
     9. DOWNLOADABLE HIGH-DPI PNG VIP CHECK-IN QR PASS
     ======================================================================= */
  function downloadCheckInPng() {
    const canvas = document.createElement("canvas");
    canvas.width = 760;
    canvas.height = 1040;
    const ctx = canvas.getContext("2d");

    // Soft Sakura Washi Gradient Card
    const grad = ctx.createLinearGradient(0, 0, 0, 1040);
    grad.addColorStop(0, "#FFF3F7");
    grad.addColorStop(0.5, "#FFFFFF");
    grad.addColorStop(1, "#FCE6EE");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 760, 1040);

    // Double Gold & Sakura Ornamental Border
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

    // Render SVG QR onto Canvas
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
     10. AUTOPLAY STORY MODE (UPGRADED SANGMEMPELAI AUTOPLAY DECK)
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

    // Find current visible section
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
      state.autoplayProgress += 2; // 50 ticks * 90ms = 4.5s per section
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
     11. STUDIO UPLOAD FOTO (9 SLOTS: HERO, GROOM, BRIDE, 5 GALLERY + QRIS)
     ======================================================================= */
  function getPhotoSlotsSpec() {
    const cfg = state.config;
    const def = window.DEFAULT_WEDDING_CONFIG;
    return [
      {
        id: "hero",
        badge: "Utama",
        title: "Foto Sampul & Hero",
        square: false,
        getSrc: () => cfg.couple.heroPhoto,
        setSrc: (val) => { cfg.couple.heroPhoto = val; },
        defaultSrc: def.couple.heroPhoto
      },
      {
        id: "groom",
        badge: "Mempelai Pria",
        title: "Foto Mempelai Pria",
        square: false,
        getSrc: () => cfg.couple.groom.photo,
        setSrc: (val) => { cfg.couple.groom.photo = val; },
        defaultSrc: def.couple.groom.photo
      },
      {
        id: "bride",
        badge: "Mempelai Wanita",
        title: "Foto Mempelai Wanita",
        square: false,
        getSrc: () => cfg.couple.bride.photo,
        setSrc: (val) => { cfg.couple.bride.photo = val; },
        defaultSrc: def.couple.bride.photo
      },
      {
        id: "gal0",
        badge: "Galeri 1",
        title: "Foto Galeri 1",
        square: false,
        captionIdx: 0,
        getSrc: () => cfg.gallery[0]?.src,
        setSrc: (val) => { if (cfg.gallery[0]) cfg.gallery[0].src = val; },
        defaultSrc: def.gallery[0]?.src
      },
      {
        id: "gal1",
        badge: "Galeri 2",
        title: "Foto Galeri 2",
        square: false,
        captionIdx: 1,
        getSrc: () => cfg.gallery[1]?.src,
        setSrc: (val) => { if (cfg.gallery[1]) cfg.gallery[1].src = val; },
        defaultSrc: def.gallery[1]?.src
      },
      {
        id: "gal2",
        badge: "Galeri 3",
        title: "Foto Galeri 3",
        square: false,
        captionIdx: 2,
        getSrc: () => cfg.gallery[2]?.src,
        setSrc: (val) => { if (cfg.gallery[2]) cfg.gallery[2].src = val; },
        defaultSrc: def.gallery[2]?.src
      },
      {
        id: "gal3",
        badge: "Galeri 4",
        title: "Foto Galeri 4",
        square: false,
        captionIdx: 3,
        getSrc: () => cfg.gallery[3]?.src,
        setSrc: (val) => { if (cfg.gallery[3]) cfg.gallery[3].src = val; },
        defaultSrc: def.gallery[3]?.src
      },
      {
        id: "gal4",
        badge: "Galeri 5",
        title: "Foto Galeri 5",
        square: true,
        captionIdx: 4,
        getSrc: () => cfg.gallery[4]?.src,
        setSrc: (val) => { if (cfg.gallery[4]) cfg.gallery[4].src = val; },
        defaultSrc: def.gallery[4]?.src
      },
      {
        id: "qris",
        badge: "Barcode QRIS",
        title: "Gambar QRIS Amplop (Opsional)",
        square: true,
        getSrc: () => cfg.gifts.customQrisImage || "",
        setSrc: (val) => { cfg.gifts.customQrisImage = val; },
        defaultSrc: ""
      }
    ];
  }

  function renderStudioPhotoSlots() {
    const grid = document.getElementById("photo-slots-grid");
    if (!grid) return;
    const specs = getPhotoSlotsSpec();

    grid.innerHTML = specs
      .map((slot) => {
        const isCustom = Boolean(state.customFlags[slot.id]);
        const src = slot.getSrc();
        const capVal =
          typeof slot.captionIdx === "number" && state.config.gallery[slot.captionIdx]
            ? state.config.gallery[slot.captionIdx].caption
            : null;

        return `
        <div class="photo-slot-card ${isCustom ? "has-custom" : ""}">
          <div class="photo-slot-preview-wrap ${slot.square ? "square" : ""}">
            ${
              src
                ? `<img src="${escapeAttr(src)}" alt="${escapeAttr(slot.title)}" />`
                : `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:0.72rem;color:#8B6876;padding:8px;">QRIS Otomatis Aktif<br/>(Upload jika punya gambar QRIS asli)</div>`
            }
            <span class="photo-slot-badge">${escapeHtml(slot.badge)}</span>
            ${isCustom ? `<span class="photo-slot-custom-tag">✓ Terpasang</span>` : ""}
          </div>
          <div class="photo-slot-title">${escapeHtml(slot.title)}</div>
          ${
            capVal !== null
              ? `<input type="text" class="form-input slot-caption-input" data-cap-idx="${slot.captionIdx}" value="${escapeAttr(capVal)}" placeholder="Keterangan foto..." style="padding:5px 8px;font-size:0.68rem;margin-bottom:6px;border-radius:8px;" />`
              : ""
          }
          <div class="photo-slot-actions">
            <button type="button" class="btn-upload-pick" data-pick-slot="${slot.id}">
              <span>📷</span>
              <span>${isCustom ? "Ganti" : "Upload"}</span>
            </button>
            ${
              isCustom
                ? `<button type="button" class="btn-upload-reset" data-reset-slot="${slot.id}" title="Kembalikan foto awal">↺</button>`
                : ""
            }
          </div>
        </div>
      `;
      })
      .join("");

    // Bind upload pickers
    const fileInput = document.getElementById("studio-hidden-file");
    grid.querySelectorAll("[data-pick-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activePhotoSlotId = btn.getAttribute("data-pick-slot");
        if (fileInput) {
          fileInput.value = "";
          fileInput.click();
        }
      });
    });

    // Bind reset slot buttons
    grid.querySelectorAll("[data-reset-slot]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const slotId = btn.getAttribute("data-reset-slot");
        const slot = getPhotoSlotsSpec().find((s) => s.id === slotId);
        if (!slot) return;
        slot.setSrc(slot.defaultSrc);
        delete state.customFlags[slotId];
        await savePersistentConfig();
        renderInvitation();
        renderStudioPhotoSlots();
        showToast(`${slot.title} dikembalikan ke foto awal`);
      });
    });

    // Bind live gallery caption edits
    grid.querySelectorAll(".slot-caption-input").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const idx = Number(inp.getAttribute("data-cap-idx"));
        if (state.config.gallery[idx]) {
          state.config.gallery[idx].caption = inp.value.trim();
          await savePersistentConfig();
          renderGallery();
          showToast("Keterangan foto disimpan ✨");
        }
      });
    });
  }

  // Client-side HD Smart Image Compressor (Max 1100px, quality 0.84)
  function compressImageFile(file, maxDim = 1100, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file gambar"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Format gambar tidak didukung"));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* =======================================================================
     12. STUDIO ESSENTIAL INFO & GIFT FORMS POPULATE + SAVE
     ======================================================================= */
  function populateStudioForms() {
    const cfg = state.config;
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v ?? "";
    };

    // Groom
    setVal("inp-groom-short", cfg.couple.groom.shortName);
    setVal("inp-groom-order", cfg.couple.groom.childOrder);
    setVal("inp-groom-full", cfg.couple.groom.fullName);
    setVal("inp-groom-father", cfg.couple.groom.fatherName);
    setVal("inp-groom-mother", cfg.couple.groom.motherName);
    setVal("inp-groom-ig", cfg.couple.groom.instagram);

    // Bride
    setVal("inp-bride-short", cfg.couple.bride.shortName);
    setVal("inp-bride-order", cfg.couple.bride.childOrder);
    setVal("inp-bride-full", cfg.couple.bride.fullName);
    setVal("inp-bride-father", cfg.couple.bride.fatherName);
    setVal("inp-bride-mother", cfg.couple.bride.motherName);
    setVal("inp-bride-ig", cfg.couple.bride.instagram);

    // Date & Hashtag
    if (cfg.weddingDateISO) {
      setVal("inp-wedding-iso", cfg.weddingDateISO.slice(0, 16));
    }
    setVal("inp-hijri", cfg.displayDate.hijriDate);
    setVal("inp-hashtag", cfg.meta.hashtag);

    // Akad & Resepsi
    const akad = cfg.events[0] || {};
    const resepsi = cfg.events[1] || {};
    setVal("inp-akad-date", akad.dayDate);
    setVal("inp-akad-time", akad.time);
    setVal("inp-akad-venue", akad.venueName);
    setVal("inp-akad-addr", akad.address);
    setVal("inp-akad-maps", akad.mapsUrl);

    setVal("inp-resepsi-date", resepsi.dayDate);
    setVal("inp-resepsi-time", resepsi.time);
    setVal("inp-resepsi-venue", resepsi.venueName);
    setVal("inp-resepsi-addr", resepsi.address);
    setVal("inp-resepsi-maps", resepsi.mapsUrl);

    // Audio & Live
    setVal("inp-audio-url", cfg.meta.customAudioUrl);
    setVal("inp-ig-live", cfg.liveStream.igLiveUrl);
    setVal("inp-yt-live", cfg.liveStream.ytLiveUrl);

    // Gifts
    const b1 = cfg.gifts.accounts[0] || {};
    const b2 = cfg.gifts.accounts[1] || {};
    setVal("inp-bank1-name", b1.bank);
    setVal("inp-bank1-num", b1.number);
    setVal("inp-bank1-holder", b1.holder);

    setVal("inp-bank2-name", b2.bank);
    setVal("inp-bank2-num", b2.number);
    setVal("inp-bank2-holder", b2.holder);

    setVal("inp-gift-rec", cfg.gifts.physicalAddress.recipient);
    setVal("inp-gift-phone", cfg.gifts.physicalAddress.phone);
    setVal("inp-gift-addr", cfg.gifts.physicalAddress.address);

    // WA Base URL
    const baseClean = window.location.href.split("?")[0].split("#")[0];
    setVal("wa-base-url", baseClean);
  }

  /* =======================================================================
     13. PORTABLE SINGLE-FILE HTML EXPORTER ("BISA DIPAKAI DIMANA SAJA")
     Bundles CSS + JS + All Uploaded & Default Images into ONE standalone .html!
     ======================================================================= */
  async function imageUrlToDataUrl(url) {
    if (!url || url.startsWith("data:")) return url;
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = img.naturalWidth || img.width;
          c.height = img.naturalHeight || img.height;
          c.getContext("2d").drawImage(img, 0, 0);
          resolve(c.toDataURL("image/jpeg", 0.86));
        } catch (_) {
          resolve(url);
        }
      };
      img.onerror = () => resolve(url);
      img.src = url;
    });
  }

  async function exportStandalonePortableHtml() {
    showToast("Sedang mengemas foto & undangan mandiri... 📦");

    // 1. Deep-copy current config and convert all image URLs to inline DataURLs so ZERO external asset folders are needed!
    const portableCfg = clone(state.config);
    portableCfg.couple.heroPhoto = await imageUrlToDataUrl(portableCfg.couple.heroPhoto);
    portableCfg.couple.groom.photo = await imageUrlToDataUrl(portableCfg.couple.groom.photo);
    portableCfg.couple.bride.photo = await imageUrlToDataUrl(portableCfg.couple.bride.photo);
    for (let i = 0; i < portableCfg.gallery.length; i++) {
      portableCfg.gallery[i].src = await imageUrlToDataUrl(portableCfg.gallery[i].src);
    }
    const branchesDataUrl = await imageUrlToDataUrl("assets/images/sakura-branches.jpg");

    // 2. Collect CSS text
    let cssText = "";
    try {
      const res = await fetch("css/styles.css");
      if (res.ok) cssText = await res.text();
    } catch (_) {}
    if (!cssText) {
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          if (sheet.href && sheet.href.includes("fonts.googleapis")) continue;
          const rules = Array.from(sheet.cssRules || []);
          cssText += rules.map((r) => r.cssText).join("\n");
        } catch (_) {}
      }
    }

    // 3. Collect JS Engine & App scripts
    let engineJs = "";
    let appJs = "";
    try {
      const [r1, r2] = await Promise.all([fetch("js/sakura-engine.js"), fetch("js/app.js")]);
      if (r1.ok) engineJs = await r1.text();
      if (r2.ok) appJs = await r2.text();
    } catch (_) {}

    // Fallback if opened directly from file:// where fetch is blocked
    if (!engineJs) {
      engineJs = [
        window.SakuraBreezeEngine.toString(),
        window.HaruSpringAudioEngine.toString(),
        window.renderStylizedQRCode.toString(),
        "window.SakuraBreezeEngine = SakuraBreezeEngine;",
        "window.HaruSpringAudioEngine = HaruSpringAudioEngine;",
        "window.renderStylizedQRCode = renderStylizedQRCode;"
      ].join("\n\n");
    }
    if (!appJs && window.__HARU_APP_FN__) {
      appJs = `(${window.__HARU_APP_FN__.toString()})();`;
    }

    // 4. Clone clean HTML shell
    const docClone = document.documentElement.cloneNode(true);
    // Close any open modals in the exported snapshot
    docClone.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.remove("open"));
    const gate = docClone.querySelector("#shoji-gate");
    if (gate) gate.classList.remove("is-open");
    const bodyClone = docClone.querySelector("body");
    if (bodyClone) bodyClone.classList.add("gate-locked");

    // Embed sakura watercolor branch artwork inline
    docClone.querySelectorAll('img[src*="sakura-branches"]').forEach((img) => {
      img.setAttribute("src", branchesDataUrl);
    });

    // Replace external CSS link with inline <style>
    docClone.querySelectorAll('link[href*="css/styles.css"]').forEach((lnk) => lnk.remove());
    const styleEl = document.createElement("style");
    styleEl.textContent = cssText;
    docClone.querySelector("head").appendChild(styleEl);

    // Replace external <script src="js/..."> with embedded config + scripts
    docClone.querySelectorAll('script[src*="js/"]').forEach((s) => s.remove());
    const inlineCfgScript = document.createElement("script");
    inlineCfgScript.textContent = `window.DEFAULT_WEDDING_CONFIG = ${JSON.stringify(portableCfg, null, 2)};`;
    bodyClone.appendChild(inlineCfgScript);

    if (engineJs) {
      const sEng = document.createElement("script");
      sEng.textContent = engineJs;
      bodyClone.appendChild(sEng);
    }
    if (appJs) {
      const sApp = document.createElement("script");
      sApp.textContent = appJs;
      bodyClone.appendChild(sApp);
    }

    const finalHtml = "<!DOCTYPE html>\n" + docClone.outerHTML;
    const blob = new Blob([finalHtml], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    const slug = `${portableCfg.couple.nicknameGroom}-${portableCfg.couple.nicknameBride}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.href = URL.createObjectURL(blob);
    a.download = `undangan-sakura-${slug}.html`;
    a.click();
    showToast("File HTML Mandiri siap dipakai di mana saja! 🌸");
  }

  /* =======================================================================
     14. WHATSAPP PERSONALIZED INVITATION GENERATOR
     ======================================================================= */
  function generateWhatsAppLinks() {
    const baseInput = document.getElementById("wa-base-url");
    const listInput = document.getElementById("wa-guest-list-input");
    const outWrap = document.getElementById("wa-generated-list");
    if (!listInput || !outWrap) return;

    const baseUrl = (baseInput?.value || window.location.href.split("?")[0]).trim().replace(/\?$/, "");
    const names = listInput.value
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!names.length) {
      showToast("Tulis minimal 1 nama tamu terlebih dahulu 🌸");
      return;
    }

    const cfg = state.config;
    const pair = `${cfg.couple.nicknameGroom} & ${cfg.couple.nicknameBride}`;
    const dd = cfg.displayDate;

    outWrap.innerHTML = names
      .map((guest) => {
        const guestUrl = `${baseUrl}?to=${encodeURIComponent(guest)}`;
        const waText =
          `Assalamu’alaikum Warahmatullahi Wabarakatuh 🌸\n\n` +
          `Kepada Yth. *${guest}*,\n` +
          `Tanpa mengurangi rasa hormat, perkenankan kami mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada acara pernikahan kami:\n\n` +
          `*${cfg.couple.groom.fullName}*\n&\n*${cfg.couple.bride.fullName}*\n\n` +
          `📅 ${dd.dayName}, ${dd.dayNumber} ${dd.monthName} ${dd.year}\n` +
          `💌 Buka Undangan Digital:\n${guestUrl}\n\n` +
          `Merupakan suatu kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir.\n` +
          `Wassalamu’alaikum Warahmatullahi Wabarakatuh.\n— *${pair}*`;

        const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;
        return `
        <div class="wa-guest-item">
          <div class="wa-guest-name">🌸 ${escapeHtml(guest)}</div>
          <div class="wa-guest-btns">
            <button type="button" class="btn-mini-action btn-copy-mini" data-copy-link="${escapeAttr(guestUrl)}">🔗 Link</button>
            <button type="button" class="btn-mini-action btn-copy-mini" data-copy-msg="${escapeAttr(waText)}">📋 Teks</button>
            <a href="${escapeAttr(waHref)}" target="_blank" rel="noopener" class="btn-mini-action btn-wa-green">WA ↗</a>
          </div>
        </div>
      `;
      })
      .join("");

    outWrap.querySelectorAll("[data-copy-link]").forEach((b) => {
      b.addEventListener("click", () => copyText(b.getAttribute("data-copy-link"), "Link tamu"));
    });
    outWrap.querySelectorAll("[data-copy-msg]").forEach((b) => {
      b.addEventListener("click", () => copyText(b.getAttribute("data-copy-msg"), "Pesan undangan WA"));
    });

    showToast(`${names.length} link undangan tamu siap dikirim! 💌`);
  }

  /* =======================================================================
     15. EVENT LISTENERS & INITIALIZATION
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
    // 1. Open Shoji Sliding Doors Gate
    const btnOpenGate = document.getElementById("btn-open-gate");
    if (btnOpenGate) {
      btnOpenGate.addEventListener("click", () => {
        const gate = document.getElementById("shoji-gate");
        if (gate) gate.classList.add("is-open");
        document.body.classList.remove("gate-locked");

        // Trigger Furin Wind Chime + Spring Music + 3D Sakura Petal Gust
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

    // 2. Music Toggle FAB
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

    // 3. Autoplay Story Mode FAB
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

    // Pause autoplay gracefully when user manually touches/wheels main content
    ["wheel", "touchmove"].forEach((evt) => {
      window.addEventListener(
        evt,
        () => {
          if (state.autoplayActive) {
            stopAutoplayStory();
          }
        },
        { passive: true }
      );
    });

    // 4. QR Check-in Modal triggers
    ["fab-qr", "gate-mini-qr", "btn-show-qr-after-rsvp"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", () => openModal("modal-qr"));
    });

    const btnDlQr = document.getElementById("btn-download-qr-png");
    if (btnDlQr) btnDlQr.addEventListener("click", downloadCheckInPng);

    // 5. Studio Upload Foto & Info Modal triggers
    ["btn-open-studio-top", "fab-studio", "btn-footer-open-studio"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("click", () => {
          renderStudioPhotoSlots();
          populateStudioForms();
          openModal("modal-studio");
        });
      }
    });

    // Close modals
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.classList.remove("open");
      });
    });

    // Studio Tab Switcher
    document.querySelectorAll("[data-studio-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        const target = tabBtn.getAttribute("data-studio-tab");
        document.querySelectorAll("[data-studio-tab]").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".studio-panel").forEach((p) => p.classList.remove("active"));
        tabBtn.classList.add("active");
        const panel = document.getElementById(`studio-panel-${target}`);
        if (panel) panel.classList.add("active");
      });
    });

    // Hidden File Input handler for all 9 Photo Upload Slots
    const fileInput = document.getElementById("studio-hidden-file");
    if (fileInput) {
      fileInput.addEventListener("change", async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file || !state.activePhotoSlotId) return;
        const slot = getPhotoSlotsSpec().find((s) => s.id === state.activePhotoSlotId);
        if (!slot) return;

        try {
          showToast("Mengoptimalkan kualitas foto HD... ✨");
          const dataUrl = await compressImageFile(file, 1100, 0.84);
          slot.setSrc(dataUrl);
          state.customFlags[slot.id] = true;
          await savePersistentConfig();
          renderInvitation();
          renderStudioPhotoSlots();
          showToast(`${slot.title} berhasil dipasang! 🌸`);
        } catch (err) {
          showToast("Gagal memuat foto, coba pilih gambar lain");
        }
      });
    }

    // Save Essential Info Form
    const infoForm = document.getElementById("studio-info-form");
    if (infoForm) {
      infoForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const cfg = state.config;
        const val = (id) => (document.getElementById(id)?.value || "").trim();

        cfg.couple.groom.shortName = val("inp-groom-short") || cfg.couple.groom.shortName;
        cfg.couple.nicknameGroom = cfg.couple.groom.shortName;
        cfg.couple.groom.childOrder = val("inp-groom-order") || "Putra";
        cfg.couple.groom.fullName = val("inp-groom-full") || cfg.couple.groom.fullName;
        cfg.couple.groom.fatherName = val("inp-groom-father");
        cfg.couple.groom.motherName = val("inp-groom-mother");
        cfg.couple.groom.instagram = val("inp-groom-ig");

        cfg.couple.bride.shortName = val("inp-bride-short") || cfg.couple.bride.shortName;
        cfg.couple.nicknameBride = cfg.couple.bride.shortName;
        cfg.couple.bride.childOrder = val("inp-bride-order") || "Putri";
        cfg.couple.bride.fullName = val("inp-bride-full") || cfg.couple.bride.fullName;
        cfg.couple.bride.fatherName = val("inp-bride-father");
        cfg.couple.bride.motherName = val("inp-bride-mother");
        cfg.couple.bride.instagram = val("inp-bride-ig");

        const isoRaw = val("inp-wedding-iso");
        if (isoRaw) {
          const dt = new Date(isoRaw);
          if (!isNaN(dt.getTime())) {
            cfg.weddingDateISO = isoRaw;
            cfg.displayDate.dayName = INDO_DAYS[dt.getDay()];
            cfg.displayDate.dayNumber = String(dt.getDate()).padStart(2, "0");
            cfg.displayDate.monthName = INDO_MONTHS[dt.getMonth()];
            cfg.displayDate.year = String(dt.getFullYear());
          }
        }
        cfg.displayDate.hijriDate = val("inp-hijri");
        cfg.meta.hashtag = val("inp-hashtag");

        if (cfg.events[0]) {
          cfg.events[0].dayDate = val("inp-akad-date") || cfg.events[0].dayDate;
          cfg.events[0].time = val("inp-akad-time") || cfg.events[0].time;
          cfg.events[0].venueName = val("inp-akad-venue") || cfg.events[0].venueName;
          cfg.events[0].address = val("inp-akad-addr") || cfg.events[0].address;
          cfg.events[0].mapsUrl = val("inp-akad-maps") || cfg.events[0].mapsUrl;
        }
        if (cfg.events[1]) {
          cfg.events[1].dayDate = val("inp-resepsi-date") || cfg.events[1].dayDate;
          cfg.events[1].time = val("inp-resepsi-time") || cfg.events[1].time;
          cfg.events[1].venueName = val("inp-resepsi-venue") || cfg.events[1].venueName;
          cfg.events[1].address = val("inp-resepsi-addr") || cfg.events[1].address;
          cfg.events[1].mapsUrl = val("inp-resepsi-maps") || cfg.events[1].mapsUrl;
        }

        cfg.meta.customAudioUrl = val("inp-audio-url");
        if (audioEngine) audioEngine.customAudioUrl = cfg.meta.customAudioUrl;
        cfg.liveStream.igLiveUrl = val("inp-ig-live");
        cfg.liveStream.ytLiveUrl = val("inp-yt-live");

        await savePersistentConfig();
        renderInvitation();
        showToast("Semua informasi penting berhasil disimpan! 🌸");
      });
    }

    // Save Gift & Bank Form
    const giftForm = document.getElementById("studio-gift-form");
    if (giftForm) {
      giftForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const cfg = state.config;
        const val = (id) => (document.getElementById(id)?.value || "").trim();

        cfg.gifts.accounts[0] = Object.assign(cfg.gifts.accounts[0] || {}, {
          bank: val("inp-bank1-name"),
          number: val("inp-bank1-num"),
          holder: val("inp-bank1-holder")
        });
        cfg.gifts.accounts[1] = Object.assign(cfg.gifts.accounts[1] || {}, {
          bank: val("inp-bank2-name"),
          number: val("inp-bank2-num"),
          holder: val("inp-bank2-holder")
        });

        cfg.gifts.physicalAddress = {
          recipient: val("inp-gift-rec"),
          phone: val("inp-gift-phone"),
          address: val("inp-gift-addr")
        };

        await savePersistentConfig();
        renderGifts();
        showToast("Data Amplop Digital & Kado disimpan! 💳");
      });
    }

    // Portable Export & JSON Backup / Restore
    const btnExportHtml = document.getElementById("btn-export-standalone-html");
    if (btnExportHtml) btnExportHtml.addEventListener("click", exportStandalonePortableHtml);

    const btnExportJson = document.getElementById("btn-export-json");
    if (btnExportJson) {
      btnExportJson.addEventListener("click", () => {
        const blob = new Blob([JSON.stringify({ config: state.config, customFlags: state.customFlags }, null, 2)], {
          type: "application/json"
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "backup-undangan-sakura.json";
        a.click();
        showToast("File Backup JSON diunduh 📤");
      });
    }

    const btnImportJson = document.getElementById("btn-import-json");
    const importFile = document.getElementById("studio-import-json-file");
    if (btnImportJson && importFile) {
      btnImportJson.addEventListener("click", () => importFile.click());
      importFile.addEventListener("change", () => {
        const f = importFile.files && importFile.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = async () => {
          try {
            const parsed = JSON.parse(r.result);
            if (parsed.config) {
              state.config = parsed.config;
              state.customFlags = parsed.customFlags || {};
              await savePersistentConfig();
              renderInvitation();
              renderStudioPhotoSlots();
              populateStudioForms();
              showToast("Data & Foto berhasil dipulihkan! 🌸");
            }
          } catch (_) {
            showToast("File JSON tidak valid");
          }
        };
        r.readAsText(f);
      });
    }

    const btnGenWa = document.getElementById("btn-generate-wa-links");
    if (btnGenWa) btnGenWa.addEventListener("click", generateWhatsAppLinks);

    const btnResetAll = document.getElementById("btn-reset-all-config");
    if (btnResetAll) {
      btnResetAll.addEventListener("click", async () => {
        if (!confirm("Kembalikan semua foto dan informasi ke contoh awal?")) return;
        await clearPersistentConfig();
        state.config = clone(window.DEFAULT_WEDDING_CONFIG);
        state.customFlags = {};
        renderInvitation();
        renderStudioPhotoSlots();
        populateStudioForms();
        showToast("Dikembalikan ke contoh awal 🔄");
      });
    }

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
      gStage.addEventListener("touchstart", (e) => {
        touchStartX = e.changedTouches[0].screenX;
      }, { passive: true });
      gStage.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].screenX - touchStartX;
        if (Math.abs(dx) > 42) stepGallery(dx < 0 ? 1 : -1);
      }, { passive: true });
    }

    // Gift Tabs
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

        state.wishes.unshift({
          id: "w_" + Date.now(),
          name: nameEl.value.trim(),
          attendance: attEl.value,
          mood: state.selectedMood,
          message: msgEl.value.trim(),
          time: "Baru saja",
          aamiinCount: 1
        });
        msgEl.value = "";
        saveWishes();
        renderWishes();
        if (sakuraEngine) sakuraEngine.triggerGateGust();
        showToast("Jazakumullah khairan atas doa restunya! 🤲🌸");
      });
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
    loadWishes();

    sakuraEngine = new window.SakuraBreezeEngine("sakura-canvas");
    audioEngine = new window.HaruSpringAudioEngine(state.config.meta.customAudioUrl);

    renderInvitation();
    renderWishes();
    bindUIEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
