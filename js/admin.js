/**
 * HARU NO SAKURA (春の桜) — Dedicated Owner Studio Controller (admin.html)
 * Features:
 * - 8 HD Photo Upload Slots (Zero QRIS)
 * - Auto-Sync Couple Names Across All Sections (including Wishes, Hashtag, Turut Mengundang, Bank Holders & Gift)
 * - Instant Mobile URL Payload Encoder (?w=...) so generated WhatsApp links immediately display inputted data on ANY mobile phone!
 * - 1-Click Direct Cloud Publish to GitHub Repo (uploads photos to assets/uploads/ + updates data/wedding-live.json)
 */

(function () {
  "use strict";

  const DB_NAME = "HaruNoSakuraWeddingDB";
  const DB_STORE = "weddingState";
  const CONFIG_KEY = "customWeddingConfig_v1";
  const GUEST_WISHES_KEY = "haruSakuraGuestWishes_v2";
  const LIKED_WISHES_KEY = "haruSakuraLikedWishes_v2";
  const GH_TOKEN_STORAGE_KEY = "haruSakuraOwnerGhPat_v1";
  const GH_REPO_STORAGE_KEY = "haruSakuraOwnerGhRepo_v1";

  const INDO_DAYS = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Sabtu"];
  INDO_DAYS.splice(5, 0, "Jumat");
  const INDO_MONTHS = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  let state = {
    config: clone(window.DEFAULT_WEDDING_CONFIG),
    cloudBaseline: clone(window.DEFAULT_WEDDING_CONFIG),
    customFlags: {},
    activePhotoSlotId: null,
    isCloudSynced: false
  };

  const syncChannel = window.BroadcastChannel ? new BroadcastChannel("haru_sakura_sync") : null;

  function notifyLiveInvitation() {
    if (syncChannel) {
      try {
        syncChannel.postMessage({ type: "updated", ts: Date.now() });
      } catch (_) {}
    }
    updateTopPreviewHref();
  }

  /* =======================================================================
     1. COMPACT MOBILE URL ENCODER (?w=... for Instant Cross-Device Sync!)
     ======================================================================= */
  function bytesToBase64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function buildCompactDiffPatch() {
    const cfg = state.config;
    const base = state.cloudBaseline || window.DEFAULT_WEDDING_CONFIG;
    const p = {};

    if (cfg.couple.groom.shortName !== base.couple.groom.shortName) p.gs = cfg.couple.groom.shortName;
    if (cfg.couple.groom.fullName !== base.couple.groom.fullName) p.gf = cfg.couple.groom.fullName;
    if (cfg.couple.groom.childOrder !== base.couple.groom.childOrder) p.go = cfg.couple.groom.childOrder;
    if (cfg.couple.groom.fatherName !== base.couple.groom.fatherName) p.gfa = cfg.couple.groom.fatherName;
    if (cfg.couple.groom.motherName !== base.couple.groom.motherName) p.gmo = cfg.couple.groom.motherName;
    if (cfg.couple.groom.bio !== base.couple.groom.bio) p.gb = cfg.couple.groom.bio;
    if (cfg.couple.groom.instagram !== base.couple.groom.instagram) p.gi = cfg.couple.groom.instagram;

    if (cfg.couple.bride.shortName !== base.couple.bride.shortName) p.bs = cfg.couple.bride.shortName;
    if (cfg.couple.bride.fullName !== base.couple.bride.fullName) p.bf = cfg.couple.bride.fullName;
    if (cfg.couple.bride.childOrder !== base.couple.bride.childOrder) p.bo = cfg.couple.bride.childOrder;
    if (cfg.couple.bride.fatherName !== base.couple.bride.fatherName) p.bfa = cfg.couple.bride.fatherName;
    if (cfg.couple.bride.motherName !== base.couple.bride.motherName) p.bmo = cfg.couple.bride.motherName;
    if (cfg.couple.bride.bio !== base.couple.bride.bio) p.bb = cfg.couple.bride.bio;
    if (cfg.couple.bride.instagram !== base.couple.bride.instagram) p.bi = cfg.couple.bride.instagram;

    if (cfg.weddingDateISO !== base.weddingDateISO) {
      p.iso = cfg.weddingDateISO;
      p.dd = cfg.displayDate;
    } else if (cfg.displayDate.hijriDate !== base.displayDate.hijriDate) {
      p.dd = cfg.displayDate;
    }

    if (cfg.meta.hashtag !== base.meta.hashtag) p.ht = cfg.meta.hashtag;
    if (cfg.meta.customAudioUrl !== base.meta.customAudioUrl) p.au = cfg.meta.customAudioUrl;

    if (JSON.stringify(cfg.events) !== JSON.stringify(base.events)) p.ev = cfg.events;
    if (JSON.stringify(cfg.turutMengundang) !== JSON.stringify(base.turutMengundang)) p.tm = cfg.turutMengundang;
    if (cfg.showStarterWishes !== base.showStarterWishes) p.sw = cfg.showStarterWishes;
    if (JSON.stringify(cfg.gifts.accounts) !== JSON.stringify(base.gifts.accounts)) p.ac = cfg.gifts.accounts;
    if (JSON.stringify(cfg.gifts.physicalAddress) !== JSON.stringify(base.gifts.physicalAddress)) p.pa = cfg.gifts.physicalAddress;
    if (JSON.stringify(cfg.liveStream) !== JSON.stringify(base.liveStream)) p.ls = cfg.liveStream;

    return Object.keys(p).length ? p : null;
  }

  async function encodeSharePayloadToken() {
    if (state.isCloudSynced) return "";
    const patch = buildCompactDiffPatch();
    if (!patch) return "";
    const jsonStr = JSON.stringify(patch);
    const rawBytes = new TextEncoder().encode(jsonStr);

    if (typeof CompressionStream !== "undefined") {
      try {
        const cs = new CompressionStream("deflate-raw");
        const writer = cs.writable.getWriter();
        writer.write(rawBytes);
        writer.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        return "z." + bytesToBase64Url(new Uint8Array(buf));
      } catch (_) {}
    }
    return "u." + bytesToBase64Url(rawBytes);
  }

  async function updateTopPreviewHref() {
    const previewLink = document.querySelector(".btn-preview-live");
    if (!previewLink) return;
    const token = await encodeSharePayloadToken();
    previewLink.href = token ? `index.html?w=${encodeURIComponent(token)}` : "index.html";
  }

  /* =======================================================================
     2. INDEXED-DB & LIVE CLOUD BASELINE LOADER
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

  async function savePersistentConfig() {
    state.isCloudSynced = false;
    delete state.config.gifts.qrisTitle;
    delete state.config.gifts.qrisPayload;
    delete state.config.gifts.customQrisImage;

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
        notifyLiveInvitation();
        return;
      }
    } catch (_) {}
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(payload));
    } catch (_) {}
    notifyLiveInvitation();
  }

  async function loadPersistentConfig() {
    const def = clone(window.DEFAULT_WEDDING_CONFIG);
    let cloudTime = 0;

    // Fetch current cloud wedding-live.json baseline first
    try {
      const res = await fetch(`data/wedding-live.json?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && data.config) {
          state.cloudBaseline = Object.assign(clone(def), data.config);
          state.config = clone(state.cloudBaseline);
          cloudTime = data.updatedAt ? new Date(data.updatedAt).getTime() || 1 : 1;
        }
      }
    } catch (_) {}

    // Overlay newer local edits if any
    try {
      const db = await openDB();
      if (db) {
        const saved = await new Promise((res) => {
          const tx = db.transaction(DB_STORE, "readonly");
          const req = tx.objectStore(DB_STORE).get(CONFIG_KEY);
          req.onsuccess = () => res(req.result || null);
          req.onerror = () => res(null);
        });
        if (saved && saved.config && Number(saved.updatedAt || 0) >= cloudTime) {
          state.config = Object.assign(clone(def), saved.config);
          state.config.initialWishes = clone(def.initialWishes);
          state.customFlags = saved.customFlags || {};
          delete state.customFlags.qris;
          return;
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
    notifyLiveInvitation();
  }

  /* =======================================================================
     3. TOAST & HELPERS
     ======================================================================= */
  let toastTimeout = null;
  function showToast(msg) {
    const el = document.getElementById("sakura-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.classList.remove("show"), 2800);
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

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* =======================================================================
     4. 8 PHOTO UPLOAD SLOTS
     ======================================================================= */
  function getPhotoSlotsSpec() {
    const cfg = state.config;
    const def = window.DEFAULT_WEDDING_CONFIG;
    return [
      {
        id: "hero",
        badge: "Sampul & Hero",
        title: "Foto Utama Mempelai",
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
            <img src="${escapeHtml(src)}" alt="${escapeHtml(slot.title)}" />
            <span class="photo-slot-badge">${escapeHtml(slot.badge)}</span>
            ${isCustom ? `<span class="photo-slot-custom-tag">✓ Terpasang</span>` : ""}
          </div>
          <div class="photo-slot-title">${escapeHtml(slot.title)}</div>
          ${
            capVal !== null
              ? `<input type="text" class="form-input slot-caption-input" data-cap-idx="${slot.captionIdx}" value="${escapeHtml(capVal)}" placeholder="Keterangan foto..." style="padding:5px 8px;font-size:0.68rem;margin-bottom:6px;border-radius:8px;" />`
              : ""
          }
          <div class="photo-slot-actions">
            <button type="button" class="btn-upload-pick" data-pick-slot="${slot.id}">
              <span>📷</span>
              <span>${isCustom ? "Ganti Foto" : "Upload Foto"}</span>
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

    grid.querySelectorAll("[data-reset-slot]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const slotId = btn.getAttribute("data-reset-slot");
        const slot = getPhotoSlotsSpec().find((s) => s.id === slotId);
        if (!slot) return;
        slot.setSrc(slot.defaultSrc);
        delete state.customFlags[slotId];
        await savePersistentConfig();
        renderStudioPhotoSlots();
        showToast(`${slot.title} dikembalikan ke foto contoh`);
      });
    });

    grid.querySelectorAll(".slot-caption-input").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const idx = Number(inp.getAttribute("data-cap-idx"));
        if (state.config.gallery[idx]) {
          state.config.gallery[idx].caption = inp.value.trim();
          await savePersistentConfig();
          showToast("Keterangan foto disimpan ✨");
        }
      });
    });
  }

  function compressImageFile(file, maxDim = 1100, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file"));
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
     5. FORMS POPULATE & DIRECT GITHUB CLOUD PUBLISHER
     ======================================================================= */
  function getGuestInvitationBaseUrl() {
    let raw = window.location.href.split("?")[0].split("#")[0];
    raw = raw.replace(/\/admin\.html$/i, "/");
    return raw;
  }

  function populateForms() {
    const cfg = state.config;
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v ?? "";
    };
    const setChk = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(v);
    };

    setVal("inp-groom-short", cfg.couple.groom.shortName);
    setVal("inp-groom-order", cfg.couple.groom.childOrder);
    setVal("inp-groom-full", cfg.couple.groom.fullName);
    setVal("inp-groom-father", cfg.couple.groom.fatherName);
    setVal("inp-groom-mother", cfg.couple.groom.motherName);
    setVal("inp-groom-bio", cfg.couple.groom.bio);
    setVal("inp-groom-ig", cfg.couple.groom.instagram);

    setVal("inp-bride-short", cfg.couple.bride.shortName);
    setVal("inp-bride-order", cfg.couple.bride.childOrder);
    setVal("inp-bride-full", cfg.couple.bride.fullName);
    setVal("inp-bride-father", cfg.couple.bride.fatherName);
    setVal("inp-bride-mother", cfg.couple.bride.motherName);
    setVal("inp-bride-bio", cfg.couple.bride.bio);
    setVal("inp-bride-ig", cfg.couple.bride.instagram);

    if (cfg.weddingDateISO) setVal("inp-wedding-iso", cfg.weddingDateISO.slice(0, 16));
    setVal("inp-hijri", cfg.displayDate.hijriDate);
    setVal("inp-hashtag", cfg.meta.hashtag);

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

    setVal("inp-turut-list", (cfg.turutMengundang || []).join("\n"));
    setChk("inp-show-starter-wishes", cfg.showStarterWishes !== false);

    setVal("inp-audio-url", cfg.meta.customAudioUrl);
    setChk("inp-livestream-enabled", cfg.liveStream?.enabled !== false);
    setVal("inp-ig-live", cfg.liveStream?.igLiveUrl);
    setVal("inp-yt-live", cfg.liveStream?.ytLiveUrl);

    const b1 = cfg.gifts.accounts[0] || {};
    const b2 = cfg.gifts.accounts[1] || {};
    setVal("inp-bank1-name", b1.bank);
    setVal("inp-bank1-num", b1.number);
    setVal("inp-bank1-holder", b1.holder);

    setVal("inp-bank2-name", b2.bank);
    setVal("inp-bank2-num", b2.number);
    setVal("inp-bank2-holder", b2.holder);

    setVal("inp-gift-rec", cfg.gifts.physicalAddress?.recipient);
    setVal("inp-gift-phone", cfg.gifts.physicalAddress?.phone);
    setVal("inp-gift-addr", cfg.gifts.physicalAddress?.address);

    setVal("wa-base-url", getGuestInvitationBaseUrl());

    try {
      const savedPat = localStorage.getItem(GH_TOKEN_STORAGE_KEY);
      const savedRepo = localStorage.getItem(GH_REPO_STORAGE_KEY);
      if (savedPat) setVal("gh-pat-token", savedPat);
      if (savedRepo) setVal("gh-repo-slug", savedRepo);
    } catch (_) {}

    updateTopPreviewHref();
  }

  async function ghPutFile(repoSlug, token, path, base64Content, message) {
    const apiUrl = `https://api.github.com/repos/${repoSlug}/contents/${path}`;
    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    };

    let existingSha = null;
    const getRes = await fetch(apiUrl, { headers, cache: "no-store" });
    if (getRes.ok) {
      const existing = await getRes.json();
      existingSha = existing.sha;
    }

    const body = { message, content: base64Content, branch: "main" };
    if (existingSha) body.sha = existingSha;

    const putRes = await fetch(apiUrl, {
      method: "PUT",
      headers,
      body: JSON.stringify(body)
    });
    if (!putRes.ok) {
      const errTxt = await putRes.text();
      throw new Error(`GitHub API (${putRes.status}): ${errTxt.slice(0, 120)}`);
    }
    return putRes.json();
  }

  async function publishLiveToGitHubCloud() {
    const repoSlug = (document.getElementById("gh-repo-slug")?.value || "").trim();
    const token = (document.getElementById("gh-pat-token")?.value || "").trim();
    if (!repoSlug || !token) {
      showToast("Masukkan GitHub Token terlebih dahulu untuk Publish Cloud 🔑");
      return;
    }

    try {
      localStorage.setItem(GH_TOKEN_STORAGE_KEY, token);
      localStorage.setItem(GH_REPO_STORAGE_KEY, repoSlug);
    } catch (_) {}

    const btn = document.getElementById("btn-publish-github-cloud");
    if (btn) btn.disabled = true;

    try {
      showToast("Mengunggah foto & data ke server GitHub... ☁️");
      const publishCfg = clone(state.config);
      const ts = Date.now();

      // Upload any Base64 custom photos as clean .jpg assets in assets/uploads/
      const uploadIfDataUrl = async (src, name) => {
        if (!src || !src.startsWith("data:image/")) return src;
        const b64 = src.split(",")[1];
        const relPath = `assets/uploads/${name}-${ts}.jpg`;
        await ghPutFile(repoSlug, token, relPath, b64, `chore: upload wedding photo ${name}`);
        return relPath;
      };

      publishCfg.couple.heroPhoto = await uploadIfDataUrl(publishCfg.couple.heroPhoto, "hero");
      publishCfg.couple.groom.photo = await uploadIfDataUrl(publishCfg.couple.groom.photo, "groom");
      publishCfg.couple.bride.photo = await uploadIfDataUrl(publishCfg.couple.bride.photo, "bride");
      for (let i = 0; i < publishCfg.gallery.length; i++) {
        publishCfg.gallery[i].src = await uploadIfDataUrl(publishCfg.gallery[i].src, `gallery-${i + 1}`);
      }

      const livePayload = {
        version: 2,
        updatedAt: new Date().toISOString(),
        config: publishCfg
      };
      const jsonBytes = new TextEncoder().encode(JSON.stringify(livePayload, null, 2));
      let bin = "";
      for (let i = 0; i < jsonBytes.length; i++) bin += String.fromCharCode(jsonBytes[i]);
      const jsonB64 = btoa(bin);

      await ghPutFile(
        repoSlug,
        token,
        "data/wedding-live.json",
        jsonB64,
        `feat: update live wedding data (${publishCfg.couple.nicknameGroom} & ${publishCfg.couple.nicknameBride})`
      );

      state.config = publishCfg;
      state.cloudBaseline = clone(publishCfg);
      await savePersistentConfig();
      state.isCloudSynced = true;
      await updateTopPreviewHref();
      showToast("Berhasil Live! Semua HP kini menampilkan foto & data terbaru 🌸");
    } catch (err) {
      showToast(`Gagal Publish: ${err.message}`);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* =======================================================================
     6. CLEAN STANDALONE `index.html` EXPORTER & WHATSAPP LINK GENERATOR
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

  async function exportCleanGuestIndexHtml() {
    showToast("Sedang mengemas index.html undangan bersih... 📦");

    const portableCfg = clone(state.config);
    delete portableCfg.gifts.qrisTitle;
    delete portableCfg.gifts.qrisPayload;
    delete portableCfg.gifts.customQrisImage;

    portableCfg.couple.heroPhoto = await imageUrlToDataUrl(portableCfg.couple.heroPhoto);
    portableCfg.couple.groom.photo = await imageUrlToDataUrl(portableCfg.couple.groom.photo);
    portableCfg.couple.bride.photo = await imageUrlToDataUrl(portableCfg.couple.bride.photo);
    for (let i = 0; i < portableCfg.gallery.length; i++) {
      portableCfg.gallery[i].src = await imageUrlToDataUrl(portableCfg.gallery[i].src);
    }
    const branchesDataUrl = await imageUrlToDataUrl("assets/images/sakura-branches.jpg");

    const [htmlRes, cssRes, engRes, appRes] = await Promise.all([
      fetch("index.html"),
      fetch("css/styles.css"),
      fetch("js/sakura-engine.js"),
      fetch("js/app.js")
    ]);

    const rawHtml = await htmlRes.text();
    const cssText = await cssRes.text();
    const engineJs = await engRes.text();
    const appJs = await appRes.text();

    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, "text/html");

    const pairTitle = `${portableCfg.couple.nicknameGroom} & ${portableCfg.couple.nicknameBride}`;
    doc.title = `The Wedding of ${pairTitle} — Haru no Sakura • 春の桜`;

    doc.querySelectorAll('img[src*="sakura-branches"]').forEach((img) => img.setAttribute("src", branchesDataUrl));
    doc.querySelectorAll('img[src*="hero-couple"]').forEach((img) => img.setAttribute("src", portableCfg.couple.heroPhoto));

    doc.querySelectorAll('link[href*="css/styles.css"]').forEach((lnk) => lnk.remove());
    const styleEl = doc.createElement("style");
    styleEl.textContent = cssText;
    doc.head.appendChild(styleEl);

    doc.querySelectorAll('script[src*="js/"]').forEach((s) => s.remove());

    const cfgScript = doc.createElement("script");
    cfgScript.textContent =
      `window.__HARU_STANDALONE_EXPORT__ = true;\n` +
      `window.DEFAULT_WEDDING_CONFIG = ${JSON.stringify(portableCfg, null, 2)};`;
    doc.body.appendChild(cfgScript);

    const sEng = doc.createElement("script");
    sEng.textContent = engineJs;
    doc.body.appendChild(sEng);

    const sApp = doc.createElement("script");
    sApp.textContent = appJs;
    doc.body.appendChild(sApp);

    const finalHtml = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
    const blob = new Blob([finalHtml], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "index.html";
    a.click();
    showToast("File index.html undangan bersih siap di-hosting! 🌸");
  }

  async function generateWhatsAppLinks() {
    const baseInput = document.getElementById("wa-base-url");
    const listInput = document.getElementById("wa-guest-list-input");
    const outWrap = document.getElementById("wa-generated-list");
    if (!listInput || !outWrap) return;

    let baseUrl = (baseInput?.value || getGuestInvitationBaseUrl()).trim().replace(/\?$/, "");
    baseUrl = baseUrl.replace(/\/admin\.html$/i, "/");

    const names = listInput.value
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!names.length) {
      showToast("Tulis minimal 1 nama tamu terlebih dahulu 🌸");
      return;
    }

    // Automatically attach compact ?w=... payload if user edited info that hasn't been cloud-published yet!
    const shareToken = await encodeSharePayloadToken();

    const cfg = state.config;
    const pair = `${cfg.couple.nicknameGroom} & ${cfg.couple.nicknameBride}`;
    const dd = cfg.displayDate;

    outWrap.innerHTML = names
      .map((guest) => {
        const sep = baseUrl.includes("?") ? "&" : "?";
        let guestUrl = `${baseUrl}${sep}to=${encodeURIComponent(guest)}`;
        if (shareToken) {
          guestUrl += `&w=${encodeURIComponent(shareToken)}`;
        }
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
            <button type="button" class="btn-mini-action btn-copy-mini" data-copy-link="${escapeHtml(guestUrl)}">🔗 Link</button>
            <button type="button" class="btn-mini-action btn-copy-mini" data-copy-msg="${escapeHtml(waText)}">📋 Teks</button>
            <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener" class="btn-mini-action btn-wa-green">WA ↗</a>
          </div>
        </div>
      `;
      })
      .join("");

    outWrap.querySelectorAll("[data-copy-link]").forEach((b) => {
      b.addEventListener("click", () => copyText(b.getAttribute("data-copy-link"), "Link tamu mobile"));
    });
    outWrap.querySelectorAll("[data-copy-msg]").forEach((b) => {
      b.addEventListener("click", () => copyText(b.getAttribute("data-copy-msg"), "Pesan undangan WA"));
    });

    showToast(`${names.length} link undangan siap dibuka di semua HP! 💌`);
  }

  /* =======================================================================
     7. BIND EVENTS
     ======================================================================= */
  function bindEvents() {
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
          renderStudioPhotoSlots();
          showToast(`${slot.title} berhasil disimpan! 🌸`);
        } catch (_) {
          showToast("Gagal memuat foto, coba pilih gambar lain");
        }
      });
    }

    const infoForm = document.getElementById("studio-info-form");
    if (infoForm) {
      infoForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const cfg = state.config;
        const val = (id) => (document.getElementById(id)?.value || "").trim();

        const prevGShort = cfg.couple.groom.shortName;
        const prevBShort = cfg.couple.bride.shortName;
        const prevGFull = cfg.couple.groom.fullName;
        const prevBFull = cfg.couple.bride.fullName;
        const prevGFather = cfg.couple.groom.fatherName;
        const prevGMother = cfg.couple.groom.motherName;
        const prevBFather = cfg.couple.bride.fatherName;
        const prevBMother = cfg.couple.bride.motherName;

        const newGShort = val("inp-groom-short") || prevGShort;
        const newBShort = val("inp-bride-short") || prevBShort;
        const newGFull = val("inp-groom-full") || prevGFull;
        const newBFull = val("inp-bride-full") || prevBFull;
        const newGFather = val("inp-groom-father");
        const newGMother = val("inp-groom-mother");
        const newBFather = val("inp-bride-father");
        const newBMother = val("inp-bride-mother");

        cfg.couple.groom.shortName = newGShort;
        cfg.couple.nicknameGroom = newGShort;
        cfg.couple.groom.childOrder = val("inp-groom-order") || "Putra";
        cfg.couple.groom.fullName = newGFull;
        cfg.couple.groom.fatherName = newGFather;
        cfg.couple.groom.motherName = newGMother;
        cfg.couple.groom.bio = val("inp-groom-bio");
        cfg.couple.groom.instagram = val("inp-groom-ig");

        cfg.couple.bride.shortName = newBShort;
        cfg.couple.nicknameBride = newBShort;
        cfg.couple.bride.childOrder = val("inp-bride-order") || "Putri";
        cfg.couple.bride.fullName = newBFull;
        cfg.couple.bride.fatherName = newBFather;
        cfg.couple.bride.motherName = newBMother;
        cfg.couple.bride.bio = val("inp-bride-bio");
        cfg.couple.bride.instagram = val("inp-bride-ig");

        const rawHash = val("inp-hashtag");
        const prevAuto1 = `#${prevGShort.replace(/\W/g, "")}${prevBShort.replace(/\W/g, "")}HaruNoSakura`;
        const prevAuto2 = `#TheWeddingOf${prevGShort.replace(/\W/g, "")}${prevBShort.replace(/\W/g, "")}`;
        if (!rawHash || rawHash === "#RizkyAuliaHaruNoSakura" || rawHash === prevAuto1 || rawHash === prevAuto2) {
          cfg.meta.hashtag = `#TheWeddingOf${newGShort.replace(/\W/g, "")}${newBShort.replace(/\W/g, "")}`;
        } else {
          cfg.meta.hashtag = rawHash;
        }

        if (cfg.gifts.accounts[0] && (cfg.gifts.accounts[0].holder === prevGFull || cfg.gifts.accounts[0].holder === "Cito Pratama" || cfg.gifts.accounts[0].holder === "Muhammad Rizky Pratama")) {
          cfg.gifts.accounts[0].holder = newGFull;
        }
        if (cfg.gifts.accounts[1] && (cfg.gifts.accounts[1].holder === prevBFull || cfg.gifts.accounts[1].holder === "Waguri Maharani" || cfg.gifts.accounts[1].holder === "dr. Aulia Zahra Maharani")) {
          cfg.gifts.accounts[1].holder = newBFull;
        }
        if (cfg.gifts.physicalAddress && (cfg.gifts.physicalAddress.recipient === `${prevGShort} & ${prevBShort}` || cfg.gifts.physicalAddress.recipient === "Cito & Waguri" || cfg.gifts.physicalAddress.recipient === "Rizky & Aulia")) {
          cfg.gifts.physicalAddress.recipient = `${newGShort} & ${newBShort}`;
        }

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

        let turutLines = val("inp-turut-list")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const oldGParentLine = `Keluarga Besar ${prevGFather} & ${prevGMother}`;
        const oldBParentLine = `Keluarga Besar ${prevBFather} & ${prevBMother}`;
        turutLines = turutLines.map((line) => {
          if (line === oldGParentLine || line === "Keluarga Besar Bapak H. Hendra Wijaya & Ibu Hj. Ratna Kusumawati") {
            return `Keluarga Besar ${newGFather} & ${newGMother}`;
          }
          if (line === oldBParentLine || line === "Keluarga Besar Bapak Drs. H. Ahmad Fauzi & Ibu Hj. Siti Nurhaliza") {
            return `Keluarga Besar ${newBFather} & ${newBMother}`;
          }
          return line;
        });
        cfg.turutMengundang = turutLines;

        cfg.showStarterWishes = Boolean(document.getElementById("inp-show-starter-wishes")?.checked);
        cfg.meta.customAudioUrl = val("inp-audio-url");
        cfg.liveStream.enabled = Boolean(document.getElementById("inp-livestream-enabled")?.checked);
        cfg.liveStream.igLiveUrl = val("inp-ig-live");
        cfg.liveStream.ytLiveUrl = val("inp-yt-live");
        cfg.liveStream.timeInfo = `${cfg.displayDate.dayName}, ${cfg.displayDate.dayNumber} ${cfg.displayDate.monthName} ${cfg.displayDate.year}`;

        await savePersistentConfig();
        populateForms();
        showToast("Disimpan! Buat link di tab Export & Link WA untuk langsung buka di HP 🌸");
      });
    }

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
        showToast("Data rekening & alamat kado disimpan! 💳");
      });
    }

    const btnPublishGh = document.getElementById("btn-publish-github-cloud");
    if (btnPublishGh) btnPublishGh.addEventListener("click", publishLiveToGitHubCloud);

    const btnExportHtml = document.getElementById("btn-export-standalone-html");
    if (btnExportHtml) btnExportHtml.addEventListener("click", exportCleanGuestIndexHtml);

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
              state.config.initialWishes = clone(window.DEFAULT_WEDDING_CONFIG.initialWishes);
              state.customFlags = parsed.customFlags || {};
              await savePersistentConfig();
              renderStudioPhotoSlots();
              populateForms();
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

    const btnClearWishes = document.getElementById("btn-clear-guest-wishes");
    if (btnClearWishes) {
      btnClearWishes.addEventListener("click", () => {
        try {
          localStorage.removeItem(GUEST_WISHES_KEY);
          localStorage.removeItem(LIKED_WISHES_KEY);
          localStorage.removeItem("haruSakuraWishes_v1");
        } catch (_) {}
        notifyLiveInvitation();
        showToast("Ucapan percobaan di perangkat ini telah dibersihkan 🧹");
      });
    }

    const btnResetAll = document.getElementById("btn-reset-all-config");
    if (btnResetAll) {
      btnResetAll.addEventListener("click", async () => {
        if (!confirm("Kembalikan semua foto dan informasi ke contoh awal?")) return;
        await clearPersistentConfig();
        state.config = clone(window.DEFAULT_WEDDING_CONFIG);
        state.customFlags = {};
        renderStudioPhotoSlots();
        populateForms();
        showToast("Dikembalikan ke contoh awal 🔄");
      });
    }
  }

  async function init() {
    await loadPersistentConfig();
    renderStudioPhotoSlots();
    populateForms();
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
