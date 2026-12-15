(function () {
  "use strict";

  const Engine = window.SkillSwapEngineLib;
  if (!Engine) {
    throw new Error("SkillSwapEngineLib failed to load.");
  }

  const THEME_STORAGE_KEY = "peerlearning_skillswap_theme_v1";
  const CUSTOM_THEME_STORAGE_KEY = "peerlearning_skillswap_custom_theme_v1";
  const AVATAR_STORAGE_KEY = "peerlearning_skillswap_avatars_v1";
  const BUDDY_STORAGE_KEY = "peerlearning_skillswap_buddy_v1";
  const DEFAULT_BUDDY_STATE = {
    paused: false,
    dismissed: false,
    mood: "cozy",
    message: "Fresh SkillSwap workspace ready! Book a 30/60m session or test an edge case.",
    tipIndex: 0,
  };
  const BUDDY_TIPS = [
    "Cancel >= 2h before start for a 100% refund; < 2h gives a 50% floor refund.",
    "Active learners can hold up to 3 Booked sessions without overlapping slots.",
    "Mentor Desk lets you mark Booked sessions Completed only after start time.",
    "Every member balance always equals 10 starting credits + sum of ledger entries.",
  ];
  const DEFAULT_MEMBER_AVATARS = {
    "m-maya": {
      bg: "#f4ded6",
      skin: "#f0c2a2",
      hairColor: "#2d2320",
      hairStyle: "bob",
      glasses: "round",
      shirt: "#1f6e58",
      badge: "◆",
    },
    "m-aarav": {
      bg: "#dbeafe",
      skin: "#c68b63",
      hairColor: "#1f1d24",
      hairStyle: "swept",
      glasses: "rect",
      shirt: "#1d4ed8",
      badge: "◈",
    },
    "m-elena": {
      bg: "#ede9fe",
      skin: "#f5cfb8",
      hairColor: "#7c3225",
      hairStyle: "wavy",
      glasses: "none",
      shirt: "#6d28d9",
      badge: "✦",
    },
    "m-mateo": {
      bg: "#fef3c7",
      skin: "#d4956b",
      hairColor: "#241b17",
      hairStyle: "curly",
      glasses: "none",
      shirt: "#b45309",
      badge: "◉",
    },
    "m-chloe": {
      bg: "#fce7f3",
      skin: "#f3c7aa",
      hairColor: "#272126",
      hairStyle: "bun",
      glasses: "none",
      shirt: "#be185d",
      badge: "❖",
    },
    "m-devon": {
      bg: "#ccfbf1",
      skin: "#8d583b",
      hairColor: "#1f1a18",
      hairStyle: "beanie",
      glasses: "none",
      shirt: "#0f766e",
      badge: "♪",
    },
    "m-priya": {
      bg: "#e0e7ff",
      skin: "#b77c56",
      hairColor: "#1c1921",
      hairStyle: "parted",
      glasses: "cateye",
      shirt: "#3730a3",
      badge: "✎",
    },
    "m-lucas": {
      bg: "#dcfce7",
      skin: "#eac0a2",
      hairColor: "#5c4033",
      hairStyle: "headphones",
      glasses: "none",
      shirt: "#15803d",
      badge: "⬡",
    },
  };
  const AVATAR_STYLE_CYCLE = [
    { bg: "#f4ded6", shirt: "#1f6e58", glasses: "round", badge: "◆" },
    { bg: "#dbeafe", shirt: "#1d4ed8", glasses: "rect", badge: "◈" },
    { bg: "#ede9fe", shirt: "#6d28d9", glasses: "none", badge: "✦" },
    { bg: "#fef3c7", shirt: "#b45309", glasses: "round", badge: "◉" },
    { bg: "#fce7f3", shirt: "#be185d", glasses: "cateye", badge: "❖" },
    { bg: "#ccfbf1", shirt: "#0f766e", glasses: "none", badge: "♪" },
    { bg: "#e0e7ff", shirt: "#3730a3", glasses: "cateye", badge: "✎" },
    { bg: "#dcfce7", shirt: "#15803d", glasses: "rect", badge: "⬡" },
  ];
  const ALLOWED_THEMES = [
    "light",
    "read-night",
    "pink",
    "light-blue",
    "gray",
    "green",
    "red",
    "custom",
  ];
  const THEME_LABELS = {
    light: "Light",
    "read-night": "Read / Night",
    pink: "Pink",
    "light-blue": "Light Blue",
    gray: "Gray",
    green: "Green",
    red: "Red",
    custom: "Custom",
  };
  const DEFAULT_CUSTOM_THEME = {
    bg: "#f7f3ea",
    surface: "#fffdf8",
    text: "#1f1d1a",
    accent: "#1f6e58",
  };
  const CUSTOM_VAR_KEYS = [
    "--bg",
    "--surface",
    "--surface-muted",
    "--surface-tint",
    "--ink",
    "--ink-secondary",
    "--ink-muted",
    "--border",
    "--border-strong",
    "--brand",
    "--brand-hover",
    "--brand-ink",
    "--brand-soft",
    "--brand-border",
    "--btn-primary-ink",
    "--active-bg",
    "--active-ink",
    "--active-pill-bg",
    "--top-leader-bg",
    "--top-leader-border",
    "--toast-bg",
    "--toast-ink",
    "--toast-border",
  ];

  let state = loadState();
  let memberAvatars = loadMemberAvatars();
  let buddyState = loadBuddyState();
  let activeTheme = loadTheme();
  let customTheme = loadCustomTheme();
  let activeTab = "marketplace";
  let selectedCategory = "All";
  let selectedLevel = "All";
  let sessionStatusFilter = "All";
  let scheduleOpen = false;
  let draftSlots = [];

  const els = {
    workspaceRoot: document.getElementById("workspace-root"),
    themeSwitcher: document.getElementById("theme-switcher"),
    customThemeBar: document.getElementById("custom-theme-bar"),
    customBgInput: document.getElementById("custom-bg-input"),
    customSurfaceInput: document.getElementById("custom-surface-input"),
    customTextInput: document.getElementById("custom-text-input"),
    customAccentInput: document.getElementById("custom-accent-input"),
    resetThemeBtn: document.getElementById("reset-theme-btn"),
    activeAvatarBtn: document.getElementById("active-avatar-btn"),
    memberSwitcher: document.getElementById("member-switcher"),
    resetDemoBtn: document.getElementById("reset-demo-btn"),
    navTabs: Array.from(document.querySelectorAll(".nav-tab")),
    navOffersCount: document.getElementById("nav-offers-count"),
    navActiveCount: document.getElementById("nav-active-count"),
    navMentorCount: document.getElementById("nav-mentor-count"),
    walletAvatarSlot: document.getElementById("wallet-avatar-slot"),
    buddyCard: document.getElementById("buddy-card"),
    buddyMoodBadge: document.getElementById("buddy-mood-badge"),
    buddyPauseBtn: document.getElementById("buddy-pause-btn"),
    buddyDismissBtn: document.getElementById("buddy-dismiss-btn"),
    buddySpriteBtn: document.getElementById("buddy-sprite-btn"),
    buddyStatusText: document.getElementById("buddy-status-text"),
    buddySubMeta: document.getElementById("buddy-sub-meta"),
    buddyRestoreRow: document.getElementById("buddy-restore-row"),
    buddyRestoreBtn: document.getElementById("buddy-restore-btn"),
    walletMemberLabel: document.getElementById("wallet-member-label"),
    walletBalanceBadge: document.getElementById("wallet-balance-badge"),
    walletFormulaText: document.getElementById("wallet-formula-text"),
    walletMiniBreakdown: document.getElementById("wallet-mini-breakdown"),
    walletRecentList: document.getElementById("wallet-recent-list"),
    exportCsvBtn: document.getElementById("export-csv-btn"),
    openHistoryBtn: document.getElementById("open-history-btn"),
    historyModal: document.getElementById("history-modal"),
    closeHistoryBtn: document.getElementById("close-history-btn"),
    modalExportCsvBtn: document.getElementById("modal-export-csv-btn"),
    modalWalletFormula: document.getElementById("modal-wallet-formula"),
    ledgerTbody: document.getElementById("ledger-tbody"),
    simOutputBox: document.getElementById("sim-output-box"),
    leaderboardList: document.getElementById("leaderboard-list"),
    recsGrid: document.getElementById("recommendations-grid"),
    recsSubtitle: document.getElementById("recs-subtitle"),
    searchInput: document.getElementById("search-input"),
    sortSelect: document.getElementById("sort-select"),
    categoryPills: document.getElementById("category-pills"),
    levelPills: Array.from(document.querySelectorAll("[data-level-pill]")),
    marketResultsMeta: document.getElementById("market-results-meta"),
    marketFeedback: document.getElementById("marketplace-feedback"),
    offersGrid: document.getElementById("offers-grid"),
    sessionsLimitMeta: document.getElementById("sessions-limit-meta"),
    sessionsFeedback: document.getElementById("sessions-feedback"),
    sessionsList: document.getElementById("sessions-list"),
    sessionFilterBtns: Array.from(document.querySelectorAll("[data-session-filter]")),
    toggleScheduleBtn: document.getElementById("toggle-schedule-btn"),
    scheduleDrawer: document.getElementById("schedule-drawer"),
    scheduleDaysList: document.getElementById("schedule-days-list"),
    mentorAvatarSlot: document.getElementById("mentor-avatar-slot"),
    createOfferForm: document.getElementById("create-offer-form"),
    offerTitle: document.getElementById("offer-title"),
    offerCategory: document.getElementById("offer-category"),
    offerLevel: document.getElementById("offer-level"),
    offerDuration: document.getElementById("offer-duration"),
    offerCost: document.getElementById("offer-cost"),
    offerDescription: document.getElementById("offer-description"),
    slotDatetimeInput: document.getElementById("slot-datetime-input"),
    addSlotBtn: document.getElementById("add-slot-btn"),
    quickSlotBtns: Array.from(document.querySelectorAll("[data-quick-hours]")),
    draftSlotsList: document.getElementById("draft-slots-list"),
    createOfferFeedback: document.getElementById("create-offer-feedback"),
    mentorBookingsFeedback: document.getElementById("mentor-bookings-feedback"),
    mentorBookingsList: document.getElementById("mentor-bookings-list"),
    mentorOffersList: document.getElementById("mentor-offers-list"),
    copyEmailBtn: document.getElementById("copy-email-btn"),
    feedbackForm: document.getElementById("feedback-form"),
    fbTopic: document.getElementById("fb-topic"),
    fbNotes: document.getElementById("fb-notes"),
    feedbackStatus: document.getElementById("feedback-status"),
    toastRegion: document.getElementById("toast-region"),
  };

  function normalizeHex(hex, fallback) {
    return typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toLowerCase() : fallback;
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function rgbToHex(r, g, b) {
    const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
    return (
      "#" +
      [clamp(r), clamp(g), clamp(b)]
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function mixHex(hexA, hexB, weightB) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const w = Math.max(0, Math.min(1, weightB));
    return rgbToHex(
      a.r * (1 - w) + b.r * w,
      a.g * (1 - w) + b.g * w,
      a.b * (1 - w) + b.b * w
    );
  }

  function relativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const channel = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }

  function loadCustomTheme() {
    try {
      const raw = window.localStorage.getItem(CUSTOM_THEME_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            bg: normalizeHex(parsed.bg, DEFAULT_CUSTOM_THEME.bg),
            surface: normalizeHex(parsed.surface, DEFAULT_CUSTOM_THEME.surface),
            text: normalizeHex(parsed.text, DEFAULT_CUSTOM_THEME.text),
            accent: normalizeHex(parsed.accent, DEFAULT_CUSTOM_THEME.accent),
          };
        }
      }
    } catch (_err) {
      // Ignore storage access errors
    }
    return { ...DEFAULT_CUSTOM_THEME };
  }

  function saveCustomTheme(colors) {
    try {
      window.localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify(colors));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function clearCustomThemeVars() {
    const rootStyle = document.documentElement.style;
    rootStyle.colorScheme = "";
    CUSTOM_VAR_KEYS.forEach((key) => rootStyle.removeProperty(key));
  }

  function applyCustomThemeVars(colors) {
    const rootStyle = document.documentElement.style;
    const isDarkSurface = relativeLuminance(colors.surface) < 0.32;
    const isLightAccent = relativeLuminance(colors.accent) > 0.42;
    rootStyle.colorScheme = isDarkSurface ? "dark" : "light";
    rootStyle.setProperty("--bg", colors.bg);
    rootStyle.setProperty("--surface", colors.surface);
    rootStyle.setProperty("--surface-muted", mixHex(colors.surface, colors.bg, 0.45));
    rootStyle.setProperty("--surface-tint", mixHex(colors.surface, colors.text, 0.09));
    rootStyle.setProperty("--ink", colors.text);
    rootStyle.setProperty("--ink-secondary", mixHex(colors.text, colors.surface, 0.26));
    rootStyle.setProperty("--ink-muted", mixHex(colors.text, colors.surface, 0.45));
    rootStyle.setProperty("--border", mixHex(colors.surface, colors.text, 0.14));
    rootStyle.setProperty("--border-strong", mixHex(colors.surface, colors.text, 0.26));
    rootStyle.setProperty("--brand", colors.accent);
    rootStyle.setProperty("--brand-hover", mixHex(colors.accent, colors.text, 0.16));
    rootStyle.setProperty("--brand-ink", colors.accent);
    rootStyle.setProperty("--brand-soft", mixHex(colors.surface, colors.accent, 0.14));
    rootStyle.setProperty("--brand-border", mixHex(colors.surface, colors.accent, 0.34));
    rootStyle.setProperty("--btn-primary-ink", isLightAccent ? "#111317" : "#ffffff");
    rootStyle.setProperty("--active-bg", colors.text);
    rootStyle.setProperty("--active-ink", colors.surface);
    rootStyle.setProperty(
      "--active-pill-bg",
      isDarkSurface ? "rgba(17, 19, 23, 0.16)" : "rgba(255, 255, 255, 0.2)"
    );
    rootStyle.setProperty("--top-leader-bg", mixHex(colors.surface, colors.accent, 0.08));
    rootStyle.setProperty("--top-leader-border", mixHex(colors.surface, colors.accent, 0.32));
    rootStyle.setProperty("--toast-bg", colors.text);
    rootStyle.setProperty("--toast-ink", colors.surface);
    rootStyle.setProperty("--toast-border", mixHex(colors.surface, colors.text, 0.2));
  }

  function syncCustomColorInputs() {
    if (els.customBgInput) els.customBgInput.value = customTheme.bg;
    if (els.customSurfaceInput) els.customSurfaceInput.value = customTheme.surface;
    if (els.customTextInput) els.customTextInput.value = customTheme.text;
    if (els.customAccentInput) els.customAccentInput.value = customTheme.accent;
  }

  function cloneDefaultAvatars() {
    const copy = {};
    Object.keys(DEFAULT_MEMBER_AVATARS).forEach((id) => {
      copy[id] = { ...DEFAULT_MEMBER_AVATARS[id] };
    });
    return copy;
  }

  function loadMemberAvatars() {
    const defaults = cloneDefaultAvatars();
    try {
      const raw = window.localStorage.getItem(AVATAR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          Object.keys(defaults).forEach((id) => {
            if (parsed[id] && parsed[id].bg && parsed[id].shirt && parsed[id].hairStyle) {
              defaults[id] = {
                ...defaults[id],
                bg: normalizeHex(parsed[id].bg, defaults[id].bg),
                shirt: normalizeHex(parsed[id].shirt, defaults[id].shirt),
                glasses: String(parsed[id].glasses || defaults[id].glasses),
                badge: String(parsed[id].badge || defaults[id].badge),
              };
            }
          });
          return defaults;
        }
      }
    } catch (_err) {
      // Ignore storage read errors
    }
    saveMemberAvatars(defaults);
    return defaults;
  }

  function saveMemberAvatars(map = memberAvatars) {
    try {
      window.localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(map));
    } catch (_err) {
      // Ignore storage write errors
    }
  }

  function getAvatarSpec(memberId) {
    return memberAvatars[memberId] || DEFAULT_MEMBER_AVATARS[memberId] || DEFAULT_MEMBER_AVATARS["m-maya"];
  }

  function renderHairSvg(style, hairColor, shirtColor) {
    if (style === "bob") {
      return `
        <path d="M10 21c0-8 4.5-13 10-13s10 5 10 13v6c-2-1-3-3-3-6H13c0 3-1 5-3 6v-6z" fill="${hairColor}"/>
        <path d="M12 16c3-3 13-3 16 0-3-1-13-1-16 0z" fill="${hairColor}"/>
      `;
    }
    if (style === "swept") {
      return `<path d="M11 19c0-6.5 4-11 9.5-11 4.5 0 8.5 3.5 8.5 10-2-2.5-5-3-9-3-4 0-7 1-9 4z" fill="${hairColor}"/>`;
    }
    if (style === "wavy") {
      return `
        <path d="M9 21c0-8 4.5-13 11-13s11 5 11 13c0 5-2 8-3 10l-3-2v-7H15v7l-3 2c-1-2-3-5-3-10z" fill="${hairColor}"/>
        <circle cx="27" cy="14" r="1.5" fill="#eab308"/>
      `;
    }
    if (style === "curly") {
      return `
        <circle cx="13" cy="14" r="4" fill="${hairColor}"/>
        <circle cx="18" cy="11.5" r="4.2" fill="${hairColor}"/>
        <circle cx="24" cy="12" r="4" fill="${hairColor}"/>
        <circle cx="27.5" cy="15.5" r="3.6" fill="${hairColor}"/>
      `;
    }
    if (style === "bun") {
      return `
        <circle cx="20" cy="7.5" r="4.2" fill="${hairColor}"/>
        <path d="M11 19c0-6.5 4-10.5 9-10.5s9 4 9 10.5c-2.5-2.2-5.5-3-9-3s-6.5.8-9 3z" fill="${hairColor}"/>
        <path d="M12 14.5c4.5-2 11.5-2 16 0" fill="none" stroke="${shirtColor}" stroke-width="2" stroke-linecap="round"/>
      `;
    }
    if (style === "beanie") {
      return `
        <path d="M11 16c1-6 4.5-9 9-9s8 3 9 9H11z" fill="${shirtColor}"/>
        <rect x="10" y="14.5" width="20" height="3.2" rx="1.6" fill="#ffffff" fill-opacity="0.35"/>
      `;
    }
    if (style === "parted") {
      return `
        <path d="M10 21c0-7.5 4.2-12.5 10-12.5s10 5 10 12.5v8l-3-1.5V19c-2.5-1.5-4.5-3.2-7-4.2-2.5 1-4.5 2.7-7 4.2v8.5L10 29v-8z" fill="${hairColor}"/>
      `;
    }
    // headphones
    return `
      <path d="M11 19c0-6 4-10 9-10s9 4 9 10c-2.2-2-5.5-2.8-9-2.8s-6.8.8-9 2.8z" fill="${hairColor}"/>
      <path d="M9.5 21v-2.5c0-6 4.5-10.5 10.5-10.5s10.5 4.5 10.5 10.5V21" fill="none" stroke="#1f2937" stroke-width="2.1"/>
      <rect x="7.5" y="18.5" width="3.5" height="6.5" rx="1.7" fill="${shirtColor}"/>
      <rect x="29" y="18.5" width="3.5" height="6.5" rx="1.7" fill="${shirtColor}"/>
    `;
  }

  function renderGlassesSvg(glasses) {
    if (glasses === "round") {
      return `
        <circle cx="16.2" cy="21" r="2.9" fill="none" stroke="#1f2937" stroke-width="1.25"/>
        <circle cx="23.8" cy="21" r="2.9" fill="none" stroke="#1f2937" stroke-width="1.25"/>
        <line x1="19.1" y1="21" x2="20.9" y2="21" stroke="#1f2937" stroke-width="1.2"/>
      `;
    }
    if (glasses === "rect") {
      return `
        <rect x="13.2" y="18.7" width="5.6" height="4.2" rx="1.1" fill="none" stroke="#1f2937" stroke-width="1.25"/>
        <rect x="21.2" y="18.7" width="5.6" height="4.2" rx="1.1" fill="none" stroke="#1f2937" stroke-width="1.25"/>
        <line x1="18.8" y1="20.6" x2="21.2" y2="20.6" stroke="#1f2937" stroke-width="1.2"/>
      `;
    }
    if (glasses === "cateye") {
      return `
        <path d="M13 19.2l5.8.6-.5 3.2c-1.8.8-4 .4-5.3-1.2z" fill="none" stroke="#1f2937" stroke-width="1.25"/>
        <path d="M27 19.2l-5.8.6.5 3.2c1.8.8 4 .4 5.3-1.2z" fill="none" stroke="#1f2937" stroke-width="1.25"/>
        <line x1="18.8" y1="20.3" x2="21.2" y2="20.3" stroke="#1f2937" stroke-width="1.2"/>
      `;
    }
    return "";
  }

  function renderMemberAvatar(memberOrId, sizeClass = "member-avatar-sm") {
    const member =
      typeof memberOrId === "string"
        ? state.members.find((m) => m.id === memberOrId) || { id: memberOrId, name: "Member" }
        : memberOrId || { id: "m-maya", name: "Member" };
    const spec = getAvatarSpec(member.id);
    return `
      <span class="member-avatar ${sizeClass}" aria-hidden="true" title="${escapeHtml(member.name)}">
        <svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
          <rect width="40" height="40" rx="20" fill="${escapeHtml(spec.bg)}" />
          <path d="M7 40c1.5-7 6.5-10.5 13-10.5S31.5 33 33 40z" fill="${escapeHtml(spec.shirt)}" />
          <rect x="17.2" y="26.5" width="5.6" height="4.5" rx="2.2" fill="${escapeHtml(spec.skin)}" />
          <circle cx="20" cy="20.5" r="8.2" fill="${escapeHtml(spec.skin)}" />
          ${renderHairSvg(spec.hairStyle, escapeHtml(spec.hairColor), escapeHtml(spec.shirt))}
          <circle cx="16.4" cy="21" r="1.15" fill="#1f2937" />
          <circle cx="23.6" cy="21" r="1.15" fill="#1f2937" />
          <path d="M17.2 24.4q2.8 2.2 5.6 0" fill="none" stroke="#7c2d12" stroke-width="1.35" stroke-linecap="round" />
          ${renderGlassesSvg(spec.glasses)}
        </svg>
      </span>
    `;
  }

  function loadTheme() {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved && ALLOWED_THEMES.includes(saved)) {
        return saved;
      }
    } catch (_err) {
      // Ignore storage access errors
    }
    return "light";
  }

  function applyTheme(theme, persist = true) {
    const nextTheme = ALLOWED_THEMES.includes(theme) ? theme : "light";
    activeTheme = nextTheme;
    document.documentElement.setAttribute("data-theme", nextTheme);
    if (nextTheme === "custom") {
      applyCustomThemeVars(customTheme);
    } else {
      clearCustomThemeVars();
    }
    if (els.themeSwitcher) {
      els.themeSwitcher.value = nextTheme;
    }
    if (els.customThemeBar) {
      els.customThemeBar.hidden = nextTheme !== "custom";
    }
    syncCustomColorInputs();
    if (persist) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      } catch (_err) {
        // Ignore storage errors
      }
    }
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(Engine.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          Array.isArray(parsed.members) &&
          Array.isArray(parsed.offers) &&
          Array.isArray(parsed.bookings) &&
          parsed.sequences
        ) {
          return parsed;
        }
      }
    } catch (_err) {
      // Fall back to clean seed state if localStorage is unavailable or corrupted
    }
    const fresh = Engine.buildDemoState(new Date());
    saveState(fresh);
    return fresh;
  }

  function saveState(nextState = state) {
    try {
      window.localStorage.setItem(Engine.STORAGE_KEY, JSON.stringify(nextState));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatLocalDateTime(iso) {
    return new Date(iso).toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatTimeRange(startIso, durationMinutes) {
    const start = new Date(startIso);
    const end = new Date(start.getTime() + durationMinutes * 60000);
    const day = start.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    const t1 = start.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    const t2 = end.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    return `${day} · ${t1}–${t2}`;
  }

  function toLocalInputValue(date) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
      date.getHours()
    )}:${pad(date.getMinutes())}`;
  }

  function showToast(message, variant = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${
      variant === "error" ? "is-error" : variant === "success" ? "is-success" : ""
    }`;
    toast.textContent = message;
    els.toastRegion.appendChild(toast);
    window.setTimeout(() => toast.remove(), 4000);
  }

  function setInlineAlert(el, message, variant = "error") {
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = "";
      el.className = "inline-alert";
      return;
    }
    el.hidden = false;
    el.textContent = message;
    el.className = `inline-alert ${variant === "success" ? "is-success" : "is-error"}`;
  }

  function getActiveMember() {
    const found = state.members.find((m) => m.id === state.activeMemberId);
    if (found) return found;
    state.activeMemberId = state.members[0].id;
    return state.members[0];
  }

  function switchTab(tabName) {
    activeTab = tabName;
    els.workspaceRoot.setAttribute("data-active-tab", tabName);
    els.navTabs.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.tab === tabName);
    });
  }

  function populateStaticControls() {
    els.categoryPills.innerHTML = ["All", ...Engine.ALLOWED_CATEGORIES]
      .map(
        (cat) =>
          `<button type="button" class="filter-pill ${
            cat === selectedCategory ? "is-active" : ""
          }" data-category-pill="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
      )
      .join("");

    els.offerCategory.innerHTML = Engine.ALLOWED_CATEGORIES.map(
      (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`
    ).join("");

    const defaultSlot = new Date(Date.now() + 24 * 3600000);
    defaultSlot.setMinutes(0, 0, 0);
    els.slotDatetimeInput.value = toLocalInputValue(defaultSlot);
  }

  function renderHeaderAndNav() {
    const active = getActiveMember();
    const activeBookings = Engine.activeBookingsForLearner(state, active.id);
    const mentorBookings = state.bookings.filter((b) => b.mentorId === active.id);

    if (els.activeAvatarBtn) {
      els.activeAvatarBtn.innerHTML = `${renderMemberAvatar(active, "member-avatar-sm")}<span>Avatar</span>`;
    }

    els.memberSwitcher.innerHTML = state.members
      .map((m) => {
        const bal = Engine.computeWalletBalance(m.ledger);
        const badge = getAvatarSpec(m.id).badge || "●";
        return `<option value="${escapeHtml(m.id)}" ${
          m.id === active.id ? "selected" : ""
        }>${escapeHtml(badge)} ${escapeHtml(m.name)} (${bal} cr)</option>`;
      })
      .join("");

    els.navOffersCount.textContent = String(state.offers.length);
    els.navActiveCount.textContent = `${activeBookings.length}/${Engine.MAX_ACTIVE_BOOKINGS}`;
    els.navMentorCount.textContent = String(mentorBookings.length);
  }

  function renderWallet() {
    const active = getActiveMember();
    const balance = Engine.computeWalletBalance(active.ledger);
    const sumLedger = active.ledger.reduce((acc, e) => acc + e.amount, 0);
    const totalBooked = active.ledger
      .filter((e) => e.type === "booking")
      .reduce((acc, e) => acc + Math.abs(e.amount), 0);
    const totalRefunded = active.ledger
      .filter((e) => e.type === "refund")
      .reduce((acc, e) => acc + e.amount, 0);
    const totalEarned = active.ledger
      .filter((e) => e.type === "earning")
      .reduce((acc, e) => acc + e.amount, 0);

    if (els.walletAvatarSlot) {
      els.walletAvatarSlot.innerHTML = renderMemberAvatar(active, "member-avatar-md");
    }
    els.walletMemberLabel.textContent = `${active.name} · ${active.role}`;
    els.walletBalanceBadge.textContent = `${balance} Credits`;
    const formulaText = `${Engine.INITIAL_CREDITS} start + (${
      sumLedger >= 0 ? "+" : ""
    }${sumLedger} ledger) = ${balance} Credits`;
    els.walletFormulaText.textContent = formulaText;
    els.modalWalletFormula.textContent = `${active.name} · ${formulaText}`;

    els.walletMiniBreakdown.innerHTML = `
      <div class="mini-stat"><span>Earned</span><strong>+${totalEarned}</strong></div>
      <div class="mini-stat"><span>Booked</span><strong>-${totalBooked}</strong></div>
      <div class="mini-stat"><span>Refunded</span><strong>+${totalRefunded}</strong></div>
    `;

    const chrono = [...active.ledger].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || a.id.localeCompare(b.id)
    );
    let running = Engine.INITIAL_CREDITS;
    const rows = chrono.map((entry) => {
      running += entry.amount;
      return { ...entry, running };
    });

    const recent = [...rows].reverse().slice(0, 4);
    if (recent.length === 0) {
      els.walletRecentList.innerHTML = `<li class="recent-ledger-item"><span>Starting Balance</span><span class="amt-pos">10 cr</span></li>`;
    } else {
      els.walletRecentList.innerHTML = recent
        .map((entry) => {
          const verb =
            entry.type === "earning"
              ? "Earned"
              : entry.type === "refund"
                ? "Refunded"
                : "Booked";
          const amtText = entry.amount >= 0 ? `+${entry.amount} ${verb}` : `${entry.amount} ${verb}`;
          return `
            <li class="recent-ledger-item">
              <div style="min-width:0;">
                <div class="recent-ledger-meta">${escapeHtml(entry.relatedSession)}</div>
              </div>
              <span class="${entry.amount >= 0 ? "amt-pos" : "amt-neg"}">${escapeHtml(amtText)}</span>
            </li>
          `;
        })
        .join("");
    }

    if (rows.length === 0) {
      els.ledgerTbody.innerHTML = `<tr><td colspan="6">No ledger entries yet. Starting balance: 10 credits.</td></tr>`;
    } else {
      els.ledgerTbody.innerHTML = [...rows]
        .reverse()
        .map((entry) => {
          const typeBadge =
            entry.type === "earning"
              ? "badge-emerald"
              : entry.type === "refund"
                ? "badge-amber"
                : "badge-neutral";
          const amtText = entry.amount >= 0 ? `+${entry.amount}` : String(entry.amount);
          return `
            <tr>
              <td class="mono-id">${escapeHtml(entry.id)}</td>
              <td>${escapeHtml(formatLocalDateTime(entry.date))}</td>
              <td><span class="badge ${typeBadge}">${escapeHtml(entry.type)}</span></td>
              <td>${escapeHtml(entry.relatedSession)}</td>
              <td class="num ${entry.amount >= 0 ? "amt-pos" : "amt-neg"}">${amtText} cr</td>
              <td class="num">${entry.running} cr</td>
            </tr>
          `;
        })
        .join("");
    }
  }

  function renderLeaderboard() {
    const board = Engine.getLeaderboard(state);
    const memberById = Object.fromEntries(state.members.map((m) => [m.id, m]));
    els.leaderboardList.innerHTML = board
      .map((row, idx) => {
        const memberObj = memberById[row.memberId] || {
          id: row.memberId,
          name: row.name,
          avatarInitials: row.avatarInitials,
        };
        const ratingStr =
          row.ratingCount > 0 ? `★ ${row.averageRating.toFixed(1)} (${row.ratingCount})` : "New";
        return `
          <li class="leader-item ${idx < 3 ? "is-top" : ""}">
            <div class="leader-left">
              <span class="leader-rank">#${idx + 1}</span>
              ${renderMemberAvatar(memberObj, "member-avatar-sm")}
              <div>
                <div class="leader-name">${escapeHtml(row.name)}</div>
                <div class="leader-sub">${row.completedSessions} completed · ${row.earnedCredits} cr earned</div>
              </div>
            </div>
            <div class="leader-score">${ratingStr}</div>
          </li>
        `;
      })
      .join("");
  }

  function renderRecommendations() {
    const active = getActiveMember();
    const now = new Date();
    const recs = Engine.getRecommendations(state, active.id, now, 2);
    els.recsSubtitle.textContent = `Category-matched for ${active.name}`;

    if (recs.length === 0) {
      els.recsGrid.innerHTML = `<div class="empty-state">No open category recommendations right now.</div>`;
      return;
    }

    els.recsGrid.innerHTML = recs
      .map(({ offer, mentor, metrics }) => {
        const firstSlot = metrics.openSlots[0];
        return `
          <article class="rec-card">
            <div>
              <span class="badge badge-neutral">${escapeHtml(offer.category)}</span>
              <h3>${escapeHtml(offer.title)}</h3>
              <div class="rec-meta inline-person-row">
                ${renderMemberAvatar(mentor || offer.mentorId, "member-avatar-xs")}
                <span>${escapeHtml(mentor ? mentor.name : offer.mentorId)} · ${
          offer.durationMinutes
        } min · ${offer.creditCost} cr</span>
              </div>
            </div>
            <button
              type="button"
              class="btn btn-secondary btn-sm btn-full"
              data-book-offer="${escapeHtml(offer.id)}"
              data-book-slot="${escapeHtml(firstSlot.id)}"
            >
              Book Next Slot (${offer.creditCost} cr)
            </button>
          </article>
        `;
      })
      .join("");
  }

  function getSlotBookingEligibility(offer, slotId, now) {
    const refNow = now ? Engine.parseIso(now) : new Date();
    const active = getActiveMember();
    const balance = Engine.computeWalletBalance(active.ledger);
    const activeBookings = Engine.activeBookingsForLearner(state, active.id);
    const slot = (offer.slots || []).find((s) => s.id === slotId);

    if (offer.mentorId === active.id) {
      return { ok: false, tone: "amber", text: "Blocked: You cannot book your own offer." };
    }
    if (!slot) {
      return { ok: false, tone: "danger", text: "Blocked: Fully Booked (0 open slots remaining)." };
    }
    if (slot.bookedBy || slot.bookingId) {
      return { ok: false, tone: "danger", text: "Blocked: This slot is already taken." };
    }
    if (Engine.parseIso(slot.startAt).getTime() <= refNow.getTime()) {
      return { ok: false, tone: "danger", text: "Blocked: Slot is in the past." };
    }
    if (balance < offer.creditCost) {
      return {
        ok: false,
        tone: "danger",
        text: `Blocked: Low credits (need ${offer.creditCost} cr, have ${balance} cr).`,
      };
    }
    if (activeBookings.length >= Engine.MAX_ACTIVE_BOOKINGS) {
      return {
        ok: false,
        tone: "amber",
        text: `Blocked: ${Engine.MAX_ACTIVE_BOOKINGS}-booking active cap reached.`,
      };
    }
    for (const existing of activeBookings) {
      if (
        Engine.slotsOverlap(
          slot.startAt,
          offer.durationMinutes,
          existing.startAt,
          existing.durationMinutes
        )
      ) {
        return {
          ok: false,
          tone: "amber",
          text: `Blocked: Overlaps ${existing.id} (${existing.skillTitle}).`,
        };
      }
    }
    return {
      ok: true,
      tone: "emerald",
      text: `Ready to book · -${offer.creditCost} cr from your wallet.`,
    };
  }

  function renderMarketplace() {
    const active = getActiveMember();
    const now = new Date();
    const items = Engine.filterOffers(state, {
      query: els.searchInput.value,
      category: selectedCategory,
      level: selectedLevel,
      sortBy: els.sortSelect.value,
      now,
    });

    els.marketResultsMeta.textContent = `Showing ${items.length} of ${state.offers.length} offers`;

    if (items.length === 0) {
      els.offersGrid.innerHTML = `
        <div class="empty-state">
          <div>No skill offers match your search or filters.</div>
          <button type="button" class="btn btn-secondary btn-sm" style="margin-top:10px;" data-clear-filters="true">
            Clear Filters
          </button>
        </div>
      `;
      return;
    }

    els.offersGrid.innerHTML = items
      .map(({ offer, mentor, metrics }) => {
        const isOwn = offer.mentorId === active.id;
        const ratingLabel =
          metrics.ratingCount > 0
            ? `★ ${metrics.averageRating.toFixed(1)} (${metrics.ratingCount})`
            : "★ New";
        const levelBadge =
          offer.level === "Advanced"
            ? "badge-brand"
            : offer.level === "Intermediate"
              ? "badge-amber"
              : "badge-emerald";

        let bookingBarHtml = "";
        let initialSlotId = null;
        if (metrics.fullyBooked) {
          bookingBarHtml = `
            <div class="offer-book-bar">
              <span class="rec-meta">0 open slots remaining in the next 7 days.</span>
              <span class="badge badge-danger">Fully Booked</span>
            </div>
          `;
        } else {
          initialSlotId = metrics.openSlots[0].id;
          const slotOptions = metrics.openSlots
            .map(
              (s) =>
                `<option value="${escapeHtml(s.id)}">${escapeHtml(
                  formatTimeRange(s.startAt, offer.durationMinutes)
                )}</option>`
            )
            .join("");

          bookingBarHtml = `
            <div class="offer-book-bar">
              <div class="slot-select-wrap">
                <select class="control-select" aria-label="Select time slot for ${escapeHtml(
                  offer.title
                )}" data-slot-select="${escapeHtml(offer.id)}">
                  ${slotOptions}
                </select>
              </div>
              <button
                type="button"
                class="btn ${isOwn ? "btn-secondary" : "btn-primary"} btn-sm"
                data-book-selected="${escapeHtml(offer.id)}"
              >
                ${isOwn ? "Book Session (Own)" : `Book Session (${offer.creditCost} cr)`}
              </button>
            </div>
          `;
        }

        const elig = getSlotBookingEligibility(offer, initialSlotId, now);

        return `
          <article class="offer-card ${metrics.fullyBooked ? "is-fully-booked" : ""}">
            <div class="offer-top-badges">
              <span class="badge badge-neutral">${escapeHtml(offer.category)}</span>
              <span class="badge ${levelBadge}">${escapeHtml(offer.level)}</span>
              ${
                metrics.fullyBooked
                  ? `<span class="badge badge-danger">Fully Booked</span>`
                  : `<span class="badge badge-emerald">${metrics.openSlotCount} open slot${
                      metrics.openSlotCount === 1 ? "" : "s"
                    }</span>`
              }
              ${isOwn ? `<span class="badge badge-mono">Your Offer</span>` : ""}
            </div>

            <div class="offer-title-row">
              <div>
                <h3 class="offer-title">${escapeHtml(offer.title)}</h3>
                <div class="offer-mentor inline-person-row">
                  ${renderMemberAvatar(mentor || offer.mentorId, "member-avatar-xs")}
                  <span>Mentor: ${escapeHtml(mentor ? mentor.name : offer.mentorId)}</span>
                </div>
              </div>
            </div>

            <p class="offer-desc">${escapeHtml(offer.description)}</p>

            <div class="offer-metrics">
              <span>${offer.durationMinutes} min</span>
              <span>·</span>
              <span>${offer.creditCost} credit${offer.creditCost === 1 ? "" : "s"}</span>
              <span>·</span>
              <span>${ratingLabel}</span>
            </div>

            ${bookingBarHtml}
            <div class="slot-eligibility-line is-${elig.tone}" data-eligibility-for="${escapeHtml(
              offer.id
            )}">${escapeHtml(elig.text)}</div>
          </article>
        `;
      })
      .join("");
  }

  function getLocalDayKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function renderScheduleDrawer() {
    const active = getActiveMember();
    const memberById = Object.fromEntries(state.members.map((m) => [m.id, m]));
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(startOfToday.getFullYear(), startOfToday.getMonth(), startOfToday.getDate() + i);
      days.push({
        index: i,
        key: getLocalDayKey(d),
        label: d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }),
      });
    }
    const validKeys = new Set(days.map((d) => d.key));
    const items = [];
    for (const b of state.bookings) {
      if (b.status !== "Booked" && b.status !== "Completed") continue;
      const key = getLocalDayKey(b.startAt);
      if (!validKeys.has(key)) continue;
      if (b.learnerId === active.id) items.push({ b, role: "Learner", key });
      if (b.mentorId === active.id) items.push({ b, role: "Mentor", key });
    }
    items.sort((a, b) => new Date(a.b.startAt).getTime() - new Date(b.b.startAt).getTime());

    els.scheduleDaysList.innerHTML = days
      .map((day) => {
        const dayItems = items.filter((it) => it.key === day.key);
        const rowsHtml =
          dayItems.length === 0
            ? `<div class="rec-meta">No sessions scheduled</div>`
            : dayItems
                .map(({ b, role }) => {
                  const s = new Date(b.startAt).toLocaleTimeString(undefined, {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const e = new Date(b.endAt).toLocaleTimeString(undefined, {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const otherId = role === "Learner" ? b.mentorId : b.learnerId;
                  const other = memberById[otherId];
                  return `
                    <div class="schedule-slot-row">
                      <span class="inline-person-row">
                        ${renderMemberAvatar(other || otherId, "member-avatar-xs")}
                        <span><strong>${escapeHtml(`${s}–${e}`)}</strong> · ${escapeHtml(b.skillTitle)}</span>
                      </span>
                      <span class="badge ${b.status === "Booked" ? "badge-brand" : "badge-emerald"}">${escapeHtml(
                        role
                      )} · ${escapeHtml(other ? other.name : otherId)}</span>
                    </div>
                  `;
                })
                .join("");
        return `
          <div class="schedule-day-card">
            <div class="schedule-day-header">
              <span>${escapeHtml(day.label)}${day.index === 0 ? " (Today)" : ""}</span>
              <span class="mono-id">${dayItems.length} session${dayItems.length === 1 ? "" : "s"}</span>
            </div>
            ${rowsHtml}
          </div>
        `;
      })
      .join("");
  }

  function renderSessions() {
    const active = getActiveMember();
    const now = new Date();
    const memberById = Object.fromEntries(state.members.map((m) => [m.id, m]));
    const activeCount = Engine.activeBookingsForLearner(state, active.id).length;
    els.sessionsLimitMeta.textContent = `${activeCount}/${Engine.MAX_ACTIVE_BOOKINGS} active Booked · >=2h full refund, <2h 50% floor`;

    let sessions = state.bookings
      .filter((b) => b.learnerId === active.id)
      .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());

    if (sessionStatusFilter !== "All") {
      sessions = sessions.filter((b) => b.status === sessionStatusFilter);
    }

    if (sessions.length === 0) {
      els.sessionsList.innerHTML = `<div class="empty-state">No ${
        sessionStatusFilter === "All" ? "" : sessionStatusFilter.toLowerCase() + " "
      }sessions for ${escapeHtml(active.name)}.</div>`;
    } else {
      els.sessionsList.innerHTML = sessions
        .map((b) => {
          const mentor = memberById[b.mentorId];
          const statusBadge =
            b.status === "Booked"
              ? "badge-brand"
              : b.status === "Completed"
                ? "badge-emerald"
                : "badge-neutral";

          let actionsHtml = "";
          if (b.status === "Booked") {
            const { amount, tier } = Engine.computeRefundAmount(b.creditCost, b.startAt, now);
            const refundText =
              tier === "full"
                ? `Cancel now: 100% full refund (+${amount} cr · >= 2h)`
                : `Cancel now: 50% rounded-down refund (+${amount} cr · < 2h)`;
            actionsHtml = `
              <span class="badge ${tier === "full" ? "badge-emerald" : "badge-amber"}">${escapeHtml(
                refundText
              )}</span>
              <button type="button" class="btn btn-danger-outline btn-sm" data-cancel-booking="${escapeHtml(
                b.id
              )}">
                Cancel
              </button>
            `;
          } else if (b.status === "Completed") {
            if (b.rating !== null && b.rating !== undefined) {
              actionsHtml = `<span class="badge badge-emerald">Rated ${b.rating}/5 ★</span>`;
            } else {
              actionsHtml = `
                <div class="rating-row" aria-label="Rate completed session">
                  <span class="rec-meta">Rate:</span>
                  ${[1, 2, 3, 4, 5]
                    .map(
                      (stars) =>
                        `<button type="button" class="star-btn" data-rate-booking="${escapeHtml(
                          b.id
                        )}" data-rate-stars="${stars}">${stars}★</button>`
                    )
                    .join("")}
                </div>
              `;
            }
          } else {
            actionsHtml = `<span class="badge badge-neutral">Refunded +${b.refundAmount ?? 0} cr</span>`;
          }

          return `
            <article class="session-card">
              <div>
                <div class="session-id-row">
                  <span class="mono-id">${escapeHtml(b.id)}</span>
                  <span class="badge ${statusBadge}">${escapeHtml(b.status)}</span>
                  <span class="badge badge-neutral">${b.creditCost} cr</span>
                </div>
                <h4 class="session-title">${escapeHtml(b.skillTitle)}</h4>
                <div class="session-meta inline-person-row">
                  ${renderMemberAvatar(mentor || b.mentorId, "member-avatar-xs")}
                  <span>${escapeHtml(mentor ? mentor.name : b.mentorId)} · ${escapeHtml(
                    formatTimeRange(b.startAt, b.durationMinutes)
                  )}</span>
                </div>
              </div>
              <div class="session-actions">${actionsHtml}</div>
            </article>
          `;
        })
        .join("");
    }

    renderScheduleDrawer();
  }

  function renderDraftSlots() {
    if (draftSlots.length === 0) {
      els.draftSlotsList.innerHTML = `<li class="rec-meta">No slots added yet (>= 1 future slot required).</li>`;
      return;
    }
    els.draftSlotsList.innerHTML = [...draftSlots]
      .sort()
      .map(
        (iso) => `
          <li class="draft-slot-item">
            <span>${escapeHtml(formatLocalDateTime(iso))}</span>
            <button type="button" class="chip-btn" data-remove-draft-slot="${escapeHtml(iso)}">Remove</button>
          </li>
        `
      )
      .join("");
  }

  function renderMentorDesk() {
    const active = getActiveMember();
    const now = new Date();
    const memberById = Object.fromEntries(state.members.map((m) => [m.id, m]));

    if (els.mentorAvatarSlot) {
      els.mentorAvatarSlot.innerHTML = renderMemberAvatar(active, "member-avatar-md");
    }

    const mentorBookings = state.bookings
      .filter((b) => b.mentorId === active.id)
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

    if (mentorBookings.length === 0) {
      els.mentorBookingsList.innerHTML = `<div class="empty-state">No bookings on ${escapeHtml(
        active.name
      )}'s offers yet.</div>`;
    } else {
      els.mentorBookingsList.innerHTML = mentorBookings
        .map((b) => {
          const learner = memberById[b.learnerId];
          const hasStarted = now.getTime() >= new Date(b.startAt).getTime();
          let actionHtml = "";
          if (b.status === "Booked") {
            if (hasStarted) {
              actionHtml = `
                <button type="button" class="btn btn-emerald btn-sm" data-complete-booking="${escapeHtml(
                  b.id
                )}">
                  Mark Completed (+${b.creditCost} cr)
                </button>
              `;
            } else {
              actionHtml = `<span class="badge badge-neutral">Completes after start time</span>`;
            }
          } else if (b.status === "Completed") {
            actionHtml = `<span class="badge badge-emerald">Completed (+${b.creditCost} cr)</span>`;
          } else {
            actionHtml = `<span class="badge badge-neutral">Cancelled</span>`;
          }

          return `
            <div class="mentor-row-card">
              <div>
                <div class="session-id-row">
                  <span class="mono-id">${escapeHtml(b.id)}</span>
                  <span class="badge ${
                    b.status === "Booked"
                      ? "badge-brand"
                      : b.status === "Completed"
                        ? "badge-emerald"
                        : "badge-neutral"
                  }">${escapeHtml(b.status)}</span>
                </div>
                <strong style="font-size:13.5px;">${escapeHtml(b.skillTitle)}</strong>
                <div class="rec-meta inline-person-row">
                  ${renderMemberAvatar(learner || b.learnerId, "member-avatar-xs")}
                  <span>${escapeHtml(
                    learner ? learner.name : b.learnerId
                  )} · ${escapeHtml(formatTimeRange(b.startAt, b.durationMinutes))}</span>
                </div>
              </div>
              <div>${actionHtml}</div>
            </div>
          `;
        })
        .join("");
    }

    const myOffers = state.offers.filter((o) => o.mentorId === active.id);
    if (myOffers.length === 0) {
      els.mentorOffersList.innerHTML = `<div class="empty-state">No published offers yet.</div>`;
    } else {
      els.mentorOffersList.innerHTML = myOffers
        .map((offer) => {
          const metrics = Engine.computeOfferMetrics(offer, now);
          return `
            <div class="mentor-row-card">
              <div class="header-with-avatar">
                ${renderMemberAvatar(active, "member-avatar-sm")}
                <div>
                  <strong style="font-size:13.5px;">${escapeHtml(offer.title)}</strong>
                  <div class="rec-meta">${escapeHtml(offer.level)} · ${offer.durationMinutes} min · ${
              offer.creditCost
            } cr · ★ ${metrics.averageRating > 0 ? metrics.averageRating.toFixed(1) : "New"}</div>
                </div>
              </div>
              <span class="badge ${metrics.fullyBooked ? "badge-danger" : "badge-emerald"}">${
            metrics.fullyBooked ? "Fully Booked" : `${metrics.openSlotCount} open`
          }</span>
            </div>
          `;
        })
        .join("");
    }
  }

  function loadBuddyState() {
    try {
      const raw = window.localStorage.getItem(BUDDY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            paused: Boolean(parsed.paused),
            dismissed: Boolean(parsed.dismissed),
            mood: String(parsed.mood || DEFAULT_BUDDY_STATE.mood),
            message: String(parsed.message || DEFAULT_BUDDY_STATE.message),
            tipIndex: Number.isInteger(parsed.tipIndex) ? parsed.tipIndex : 0,
          };
        }
      }
    } catch (_err) {
      // Ignore storage access errors
    }
    const fresh = { ...DEFAULT_BUDDY_STATE };
    saveBuddyState(fresh);
    return fresh;
  }

  function saveBuddyState(next = buddyState) {
    try {
      window.localStorage.setItem(BUDDY_STORAGE_KEY, JSON.stringify(next));
    } catch (_err) {
      // Ignore storage write errors
    }
  }

  function renderBuddySpriteSvg(mood) {
    const faceMap = {
      cozy: { eyes: '<circle cx="20" cy="23" r="2"/><circle cx="30" cy="23" r="2"/>', mouth: '<path d="M22.5 27.5q2.5 2 5 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>', leaf: "#1f6e58" },
      happy: { eyes: '<path d="M18 23q2-2.2 4 0M28 23q2-2.2 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', mouth: '<path d="M21 27.2q4 3.6 8 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', leaf: "#15803d" },
      calm: { eyes: '<line x1="18" y1="23" x2="22" y2="23" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><line x1="28" y1="23" x2="32" y2="23" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>', mouth: '<path d="M22.5 28h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>', leaf: "#0f766e" },
      proud: { eyes: '<circle cx="20" cy="22.5" r="2"/><circle cx="30" cy="22.5" r="2"/>', mouth: '<path d="M20.5 27q4.5 3.6 9 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', leaf: "#b45309" },
      alert: { eyes: '<circle cx="20" cy="22.5" r="2.2"/><circle cx="30" cy="22.5" r="2.2"/>', mouth: '<circle cx="25" cy="28" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/>', leaf: "#b42318" },
    };
    const f = faceMap[mood] || faceMap.cozy;
    return `
      <svg viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M25 13V7" stroke="${f.leaf}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M25 8c4-4 9-3 10 1-4 3-7 2-10-1z" fill="${f.leaf}"/>
        <path d="M25 10c-4-4-8-2-9 1 3 3 6 2 9-1z" fill="${f.leaf}" fill-opacity="0.72"/>
        <rect x="11" y="13.5" width="28" height="22" rx="11" fill="var(--surface)" stroke="var(--border-strong)" stroke-width="2"/>
        <rect x="15" y="30" width="20" height="4" rx="2" fill="${f.leaf}" fill-opacity="0.22"/>
        <g class="buddy-leg-a">
          <line x1="20" y1="35.5" x2="20" y2="43" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>
          <ellipse cx="21.5" cy="43.5" rx="3" ry="1.8" fill="${f.leaf}"/>
        </g>
        <g class="buddy-leg-b">
          <line x1="30" y1="35.5" x2="30" y2="43" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>
          <ellipse cx="31.5" cy="43.5" rx="3" ry="1.8" fill="${f.leaf}"/>
        </g>
        <g fill="var(--ink)" color="var(--ink)">
          ${f.eyes}
          ${f.mouth}
        </g>
      </svg>
    `;
  }

  function renderBuddy() {
    if (!els.buddyCard) return;
    els.buddyCard.hidden = buddyState.dismissed;
    els.buddyRestoreRow.hidden = !buddyState.dismissed;
    els.buddyCard.classList.toggle("is-paused", Boolean(buddyState.paused));
    els.buddyPauseBtn.textContent = buddyState.paused ? "Walk" : "Pause Walk";
    els.buddyPauseBtn.setAttribute("aria-pressed", String(Boolean(buddyState.paused)));

    const moodLabel =
      buddyState.mood.charAt(0).toUpperCase() + buddyState.mood.slice(1);
    const badgeClass =
      buddyState.mood === "happy" || buddyState.mood === "calm"
        ? "badge-emerald"
        : buddyState.mood === "proud"
          ? "badge-amber"
          : buddyState.mood === "alert"
            ? "badge-danger"
            : "badge-brand";
    els.buddyMoodBadge.className = `badge ${badgeClass}`;
    els.buddyMoodBadge.textContent = moodLabel;

    els.buddySpriteBtn.innerHTML = renderBuddySpriteSvg(buddyState.mood);
    els.buddyStatusText.textContent = buddyState.message;

    const active = getActiveMember();
    const activeCount = Engine.activeBookingsForLearner(state, active.id).length;
    const balance = Engine.computeWalletBalance(active.ledger);
    els.buddySubMeta.textContent = `${active.name}: ${balance} cr · ${activeCount}/${Engine.MAX_ACTIVE_BOOKINGS} booked · Tap Sprout for tip`;
  }

  function setBuddyReaction(mood, message) {
    buddyState.mood = mood;
    buddyState.message = message;
    saveBuddyState();
    renderBuddy();
  }

  function renderAll() {
    renderHeaderAndNav();
    renderBuddy();
    renderWallet();
    renderLeaderboard();
    renderRecommendations();
    renderMarketplace();
    renderSessions();
    renderDraftSlots();
    renderMentorDesk();
  }

  // Event Wiring
  els.themeSwitcher.addEventListener("change", (e) => {
    const nextTheme = e.target.value;
    applyTheme(nextTheme, true);
    showToast(`Theme switched to ${THEME_LABELS[nextTheme] || nextTheme}`);
  });

  function handleCustomColorInput() {
    customTheme = {
      bg: normalizeHex(els.customBgInput.value, DEFAULT_CUSTOM_THEME.bg),
      surface: normalizeHex(els.customSurfaceInput.value, DEFAULT_CUSTOM_THEME.surface),
      text: normalizeHex(els.customTextInput.value, DEFAULT_CUSTOM_THEME.text),
      accent: normalizeHex(els.customAccentInput.value, DEFAULT_CUSTOM_THEME.accent),
    };
    saveCustomTheme(customTheme);
    applyTheme("custom", true);
  }

  [els.customBgInput, els.customSurfaceInput, els.customTextInput, els.customAccentInput].forEach(
    (inputEl) => {
      inputEl.addEventListener("input", handleCustomColorInput);
      inputEl.addEventListener("change", handleCustomColorInput);
    }
  );

  els.resetThemeBtn.addEventListener("click", () => {
    customTheme = { ...DEFAULT_CUSTOM_THEME };
    saveCustomTheme(customTheme);
    applyTheme("light", true);
    showToast("Theme reset to Light default.", "success");
  });

  els.activeAvatarBtn.addEventListener("click", () => {
    const active = getActiveMember();
    const current = getAvatarSpec(active.id);
    const currentIdx = AVATAR_STYLE_CYCLE.findIndex(
      (s) => s.bg === current.bg && s.shirt === current.shirt
    );
    const next = AVATAR_STYLE_CYCLE[(currentIdx + 1) % AVATAR_STYLE_CYCLE.length];
    memberAvatars[active.id] = {
      ...current,
      bg: next.bg,
      shirt: next.shirt,
      glasses: next.glasses,
      badge: next.badge,
    };
    saveMemberAvatars(memberAvatars);
    renderAll();
    showToast(`Updated portrait style for ${active.name}`, "success");
  });

  els.memberSwitcher.addEventListener("change", (e) => {
    state.activeMemberId = e.target.value;
    draftSlots = [];
    els.createOfferForm.reset();
    els.offerCost.value = "3";
    const defaultSlot = new Date(Date.now() + 24 * 3600000);
    defaultSlot.setMinutes(0, 0, 0);
    els.slotDatetimeInput.value = toLocalInputValue(defaultSlot);
    els.historyModal.hidden = true;
    setInlineAlert(els.marketFeedback, "");
    setInlineAlert(els.sessionsFeedback, "");
    setInlineAlert(els.createOfferFeedback, "");
    setInlineAlert(els.mentorBookingsFeedback, "");
    setInlineAlert(els.feedbackStatus, "");
    saveState();
    renderAll();
    const switched = getActiveMember();
    setBuddyReaction(
      "cozy",
      `Switched to ${switched.name} (${Engine.computeWalletBalance(switched.ledger)} cr). Ready for a new exchange!`
    );
    showToast(`Switched active member to ${switched.name}`);
  });

  els.resetDemoBtn.addEventListener("click", () => {
    state = Engine.buildDemoState(new Date());
    memberAvatars = cloneDefaultAvatars();
    saveMemberAvatars(memberAvatars);
    buddyState = { ...DEFAULT_BUDDY_STATE };
    saveBuddyState(buddyState);
    draftSlots = [];
    selectedCategory = "All";
    selectedLevel = "All";
    sessionStatusFilter = "All";
    scheduleOpen = false;
    els.scheduleDrawer.hidden = true;
    els.toggleScheduleBtn.textContent = "7-Day Schedule";
    els.toggleScheduleBtn.setAttribute("aria-expanded", "false");
    els.historyModal.hidden = true;
    els.createOfferForm.reset();
    els.offerCost.value = "3";
    els.fbNotes.value = "";
    els.searchInput.value = "";
    els.sortSelect.value = "rating_desc";
    customTheme = { ...DEFAULT_CUSTOM_THEME };
    saveCustomTheme(customTheme);
    applyTheme("light", true);
    populateStaticControls();
    switchTab("marketplace");
    els.levelPills.forEach((b) => b.classList.toggle("is-active", b.dataset.levelPill === "All"));
    els.sessionFilterBtns.forEach((b) =>
      b.classList.toggle("is-active", b.dataset.sessionFilter === "All")
    );
    setInlineAlert(els.marketFeedback, "");
    setInlineAlert(els.sessionsFeedback, "");
    setInlineAlert(els.createOfferFeedback, "");
    setInlineAlert(els.mentorBookingsFeedback, "");
    setInlineAlert(els.feedbackStatus, "");
    els.simOutputBox.className = "sim-output-box";
    els.simOutputBox.textContent =
      "Click any preset above to verify refund math or booking guardrails.";
    saveState();
    renderAll();
    showToast("Demo data and theme reset to clean initial SkillSwap state.", "success");
  });

  els.navTabs.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.addEventListener("click", (e) => {
    const tabJump = e.target.closest("[data-tab-jump]");
    if (tabJump) {
      switchTab(tabJump.dataset.tabJump);
      return;
    }

    const clearFiltersBtn = e.target.closest("[data-clear-filters]");
    if (clearFiltersBtn) {
      selectedCategory = "All";
      selectedLevel = "All";
      els.searchInput.value = "";
      els.sortSelect.value = "rating_desc";
      populateStaticControls();
      els.levelPills.forEach((b) => b.classList.toggle("is-active", b.dataset.levelPill === "All"));
      setInlineAlert(els.marketFeedback, "");
      renderMarketplace();
      showToast("Marketplace filters cleared.");
      return;
    }

    const catPill = e.target.closest("[data-category-pill]");
    if (catPill) {
      selectedCategory = catPill.dataset.categoryPill;
      Array.from(els.categoryPills.querySelectorAll("[data-category-pill]")).forEach((b) =>
        b.classList.toggle("is-active", b.dataset.categoryPill === selectedCategory)
      );
      renderMarketplace();
      return;
    }

    const lvlPill = e.target.closest("[data-level-pill]");
    if (lvlPill) {
      selectedLevel = lvlPill.dataset.levelPill;
      els.levelPills.forEach((b) =>
        b.classList.toggle("is-active", b.dataset.levelPill === selectedLevel)
      );
      renderMarketplace();
      return;
    }

    const bookSelectedBtn = e.target.closest("[data-book-selected]");
    if (bookSelectedBtn) {
      const offerId = bookSelectedBtn.dataset.bookSelected;
      const selectEl = document.querySelector(`[data-slot-select="${offerId}"]`);
      const slotId = selectEl ? selectEl.value : "";
      handleBook(offerId, slotId);
      return;
    }

    const quickBookBtn = e.target.closest("[data-book-offer]");
    if (quickBookBtn) {
      handleBook(quickBookBtn.dataset.bookOffer, quickBookBtn.dataset.bookSlot);
      return;
    }

    const cancelBtn = e.target.closest("[data-cancel-booking]");
    if (cancelBtn) {
      const bookingId = cancelBtn.dataset.cancelBooking;
      const active = getActiveMember();
      try {
        const { booking, refundAmount, policyTier } = Engine.cancelBooking(
          state,
          active.id,
          bookingId,
          new Date()
        );
        saveState();
        const label = policyTier === "full" ? "100% full refund" : "50% floor refund";
        setInlineAlert(
          els.sessionsFeedback,
          `Cancelled ${booking.id}: +${refundAmount} credit(s) refunded (${label}) and slot freed.`,
          "success"
        );
        showToast(`Cancelled ${booking.id} (+${refundAmount} cr)`, "success");
        setBuddyReaction(
          policyTier === "full" ? "calm" : "alert",
          policyTier === "full"
            ? `Cancelled ${booking.id} >= 2h early — 100% refund (+${refundAmount} cr) & slot reopened!`
            : `Cancelled ${booking.id} < 2h before start — 50% floor refund (+${refundAmount} cr) applied.`
        );
        renderAll();
      } catch (err) {
        setInlineAlert(els.sessionsFeedback, err.message, "error");
        setBuddyReaction("alert", err.message);
        showToast(err.message, "error");
      }
      return;
    }

    const rateBtn = e.target.closest("[data-rate-booking]");
    if (rateBtn) {
      const bookingId = rateBtn.dataset.rateBooking;
      const stars = Number(rateBtn.dataset.rateStars);
      const active = getActiveMember();
      try {
        const offer = Engine.rateBooking(state, active.id, bookingId, stars, new Date());
        const metrics = Engine.computeOfferMetrics(offer, new Date());
        saveState();
        setInlineAlert(
          els.sessionsFeedback,
          `Rated ${bookingId} ${stars}/5 ★. "${offer.title}" average is now ${metrics.averageRating.toFixed(
            2
          )}.`,
          "success"
        );
        showToast(`Rating saved (${stars}/5 ★)`, "success");
        setBuddyReaction(
          "happy",
          `Rated ${bookingId} ${stars}/5 ★! Mentor rating is now ${metrics.averageRating.toFixed(2)}.`
        );
        renderAll();
      } catch (err) {
        setInlineAlert(els.sessionsFeedback, err.message, "error");
        setBuddyReaction("alert", err.message);
        showToast(err.message, "error");
      }
      return;
    }

    const completeBtn = e.target.closest("[data-complete-booking]");
    if (completeBtn) {
      const bookingId = completeBtn.dataset.completeBooking;
      const active = getActiveMember();
      try {
        const booking = Engine.completeBooking(state, active.id, bookingId, new Date());
        saveState();
        setInlineAlert(
          els.mentorBookingsFeedback,
          `Marked ${booking.id} Completed! +${booking.creditCost} credits added to your wallet.`,
          "success"
        );
        showToast(`Session ${booking.id} completed (+${booking.creditCost} cr)`, "success");
        setBuddyReaction(
          "proud",
          `Nice mentoring! ${booking.id} completed and +${booking.creditCost} cr earned.`
        );
        renderAll();
      } catch (err) {
        setInlineAlert(els.mentorBookingsFeedback, err.message, "error");
        setBuddyReaction("alert", err.message);
        showToast(err.message, "error");
      }
      return;
    }

    const removeDraftBtn = e.target.closest("[data-remove-draft-slot]");
    if (removeDraftBtn) {
      const iso = removeDraftBtn.dataset.removeDraftSlot;
      draftSlots = draftSlots.filter((s) => s !== iso);
      renderDraftSlots();
      return;
    }

    const simBtn = e.target.closest("[data-run-sim]");
    if (simBtn) {
      const presetId = simBtn.dataset.runSim;
      const res = Engine.runSimulationPreset(presetId, new Date());
      els.simOutputBox.className = `sim-output-box ${
        res.outcome === "ALLOWED" ? "is-allowed" : "is-blocked"
      }`;
      els.simOutputBox.innerHTML = `
        <div class="session-id-row" style="margin-bottom:4px;">
          <span class="badge ${res.outcome === "ALLOWED" ? "badge-emerald" : "badge-amber"}">${escapeHtml(
            res.outcome
          )}</span>
          ${res.errorCode ? `<span class="mono-id">Rule: ${escapeHtml(res.errorCode)}</span>` : ""}
          <span class="mono-id">Wallet: ${res.beforeBalance} → ${res.afterBalance} cr</span>
        </div>
        <div><strong>${escapeHtml(res.title)}:</strong> ${escapeHtml(res.message)}</div>
      `;
    }
  });

  function handleBook(offerId, slotId) {
    const active = getActiveMember();
    try {
      const booking = Engine.bookSession(state, active.id, offerId, slotId, new Date());
      saveState();
      setInlineAlert(
        els.marketFeedback,
        `Booked ${booking.id} (${booking.skillTitle}) for ${booking.creditCost} credits.`,
        "success"
      );
      showToast(`Booked ${booking.id} (-${booking.creditCost} cr)`, "success");
      setBuddyReaction(
        "happy",
        `Booked ${booking.id} (${booking.skillTitle})! -${booking.creditCost} cr logged in ledger.`
      );
      renderAll();
    } catch (err) {
      setInlineAlert(els.marketFeedback, err.message, "error");
      setBuddyReaction("alert", `Booking blocked: ${err.message}`);
      showToast(err.message, "error");
    }
  }

  els.searchInput.addEventListener("input", renderMarketplace);
  els.sortSelect.addEventListener("change", renderMarketplace);

  document.addEventListener("change", (e) => {
    const slotSelect = e.target.closest("[data-slot-select]");
    if (!slotSelect) return;
    const offerId = slotSelect.dataset.slotSelect;
    const offer = state.offers.find((o) => o.id === offerId);
    const eligEl = document.querySelector(`[data-eligibility-for="${offerId}"]`);
    if (!offer || !eligEl) return;
    const elig = getSlotBookingEligibility(offer, slotSelect.value, new Date());
    eligEl.className = `slot-eligibility-line is-${elig.tone}`;
    eligEl.textContent = elig.text;
  });

  els.sessionFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      sessionStatusFilter = btn.dataset.sessionFilter;
      els.sessionFilterBtns.forEach((b) =>
        b.classList.toggle("is-active", b.dataset.sessionFilter === sessionStatusFilter)
      );
      renderSessions();
    });
  });

  els.toggleScheduleBtn.addEventListener("click", () => {
    scheduleOpen = !scheduleOpen;
    els.scheduleDrawer.hidden = !scheduleOpen;
    els.toggleScheduleBtn.textContent = scheduleOpen ? "Hide Schedule" : "7-Day Schedule";
    els.toggleScheduleBtn.setAttribute("aria-expanded", String(scheduleOpen));
  });

  function downloadCsv() {
    const active = getActiveMember();
    const csv = Engine.exportLedgerCsv(state, active.id);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `skillswap-ledger-${active.id}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported CSV ledger for ${active.name}`, "success");
  }

  els.exportCsvBtn.addEventListener("click", downloadCsv);
  els.modalExportCsvBtn.addEventListener("click", downloadCsv);

  els.openHistoryBtn.addEventListener("click", () => {
    els.historyModal.hidden = false;
  });
  els.closeHistoryBtn.addEventListener("click", () => {
    els.historyModal.hidden = true;
  });
  els.historyModal.addEventListener("click", (e) => {
    if (e.target === els.historyModal) {
      els.historyModal.hidden = true;
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.historyModal.hidden) {
      els.historyModal.hidden = true;
    }
  });

  els.addSlotBtn.addEventListener("click", () => {
    const raw = els.slotDatetimeInput.value;
    if (!raw) {
      setInlineAlert(els.createOfferFeedback, "Choose a date and time before clicking Add Slot.");
      showToast("Choose a date and time first.", "error");
      return;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      setInlineAlert(els.createOfferFeedback, "Invalid slot date/time.");
      showToast("Invalid slot date/time.", "error");
      return;
    }
    const iso = Engine.formatIso(parsed);
    if (draftSlots.includes(iso)) {
      setInlineAlert(els.createOfferFeedback, "That slot is already in your list.");
      showToast("That slot is already in your list.", "error");
      return;
    }
    draftSlots.push(iso);
    setInlineAlert(els.createOfferFeedback, "");
    renderDraftSlots();
    showToast(`Added slot (${formatLocalDateTime(iso)})`, "success");
  });

  els.quickSlotBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const hours = Number(btn.dataset.quickHours);
      const dt = new Date(Date.now() + hours * 3600000);
      dt.setSeconds(0, 0);
      const iso = Engine.formatIso(dt);
      if (draftSlots.includes(iso)) {
        setInlineAlert(
          els.createOfferFeedback,
          `Quick slot (+${hours}h) is already in your list.`
        );
        showToast(`Quick slot (+${hours}h) already added.`, "error");
        return;
      }
      draftSlots.push(iso);
      setInlineAlert(els.createOfferFeedback, "");
      renderDraftSlots();
      showToast(`Added slot (+${hours}h)`, "success");
    });
  });

  els.createOfferForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const active = getActiveMember();
    try {
      const offer = Engine.createOffer(
        state,
        active.id,
        {
          title: els.offerTitle.value,
          category: els.offerCategory.value,
          level: els.offerLevel.value,
          durationMinutes: Number(els.offerDuration.value),
          creditCost: Number(els.offerCost.value),
          description: els.offerDescription.value,
          slotStarts: draftSlots,
        },
        new Date()
      );
      draftSlots = [];
      els.createOfferForm.reset();
      els.offerCost.value = "3";
      const defaultSlot = new Date(Date.now() + 24 * 3600000);
      defaultSlot.setMinutes(0, 0, 0);
      els.slotDatetimeInput.value = toLocalInputValue(defaultSlot);
      saveState();
      setInlineAlert(
        els.createOfferFeedback,
        `Published "${offer.title}" (${offer.id}) with ${offer.slots.length} slot(s).`,
        "success"
      );
      showToast(`Published offer ${offer.id}`, "success");
      setBuddyReaction(
        "proud",
        `Published "${offer.title}" with ${offer.slots.length} open slot(s)!`
      );
      renderAll();
    } catch (err) {
      setInlineAlert(els.createOfferFeedback, err.message, "error");
      setBuddyReaction("alert", err.message);
      showToast(err.message, "error");
    }
  });

  els.buddyPauseBtn.addEventListener("click", () => {
    buddyState.paused = !buddyState.paused;
    saveBuddyState();
    renderBuddy();
    showToast(buddyState.paused ? "Study Buddy paused." : "Study Buddy walking!");
  });

  els.buddyDismissBtn.addEventListener("click", () => {
    buddyState.dismissed = true;
    saveBuddyState();
    renderBuddy();
    showToast("Study Buddy hidden. You can restore it anytime.");
  });

  els.buddyRestoreBtn.addEventListener("click", () => {
    buddyState.dismissed = false;
    buddyState.paused = false;
    saveBuddyState();
    renderBuddy();
    showToast("Study Buddy restored.", "success");
  });

  els.buddySpriteBtn.addEventListener("click", () => {
    const tip = BUDDY_TIPS[buddyState.tipIndex % BUDDY_TIPS.length];
    buddyState.tipIndex = (buddyState.tipIndex + 1) % BUDDY_TIPS.length;
    setBuddyReaction("cozy", tip);
  });

  els.copyEmailBtn.addEventListener("click", async () => {
    const email = "snehaakumari26@gmail.com";
    try {
      await navigator.clipboard.writeText(email);
      setInlineAlert(els.feedbackStatus, `Copied ${email} to clipboard.`, "success");
      showToast(`Copied ${email} to clipboard.`, "success");
    } catch (_err) {
      setInlineAlert(els.feedbackStatus, `Direct contact email: ${email}`, "success");
      showToast(`Contact email: ${email}`);
    }
  });

  els.feedbackForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const notes = els.fbNotes.value.trim();
    const topicLabel = els.fbTopic.value;
    const topic = encodeURIComponent(`[PeerLearning SkillSwap] ${topicLabel}`);
    const body = encodeURIComponent(
      `${notes || "Feedback notes:"}\n\n---\nProject: PeerLearning (SkillSwap)\nRoll No: 2601030086`
    );
    setInlineAlert(
      els.feedbackStatus,
      `Prepared email draft to snehaakumari26@gmail.com (${topicLabel}).`,
      "success"
    );
    showToast("Prepared feedback email to snehaakumari26@gmail.com.", "success");
    window.location.href = `mailto:snehaakumari26@gmail.com?subject=${topic}&body=${body}`;
  });

  applyTheme(activeTheme, false);
  populateStaticControls();
  renderAll();
})();
