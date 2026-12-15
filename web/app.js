(function () {
  "use strict";

  const Engine = window.SkillSwapEngineLib;
  if (!Engine) {
    throw new Error("SkillSwapEngineLib failed to load.");
  }

  const THEME_STORAGE_KEY = "peerlearning_skillswap_theme_v1";
  const ALLOWED_THEMES = ["light", "dark", "red"];

  let state = loadState();
  let activeTheme = loadTheme();
  let activeTab = "marketplace";
  let selectedCategory = "All";
  let selectedLevel = "All";
  let sessionStatusFilter = "All";
  let scheduleOpen = false;
  let draftSlots = [];

  const els = {
    workspaceRoot: document.getElementById("workspace-root"),
    themeSwitcher: document.getElementById("theme-switcher"),
    memberSwitcher: document.getElementById("member-switcher"),
    resetDemoBtn: document.getElementById("reset-demo-btn"),
    navTabs: Array.from(document.querySelectorAll(".nav-tab")),
    navOffersCount: document.getElementById("nav-offers-count"),
    navActiveCount: document.getElementById("nav-active-count"),
    navMentorCount: document.getElementById("nav-mentor-count"),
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
    toastRegion: document.getElementById("toast-region"),
  };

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
    if (els.themeSwitcher) {
      els.themeSwitcher.value = nextTheme;
    }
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

    els.memberSwitcher.innerHTML = state.members
      .map((m) => {
        const bal = Engine.computeWalletBalance(m.ledger);
        return `<option value="${escapeHtml(m.id)}" ${
          m.id === active.id ? "selected" : ""
        }>${escapeHtml(m.name)} (${bal} cr)</option>`;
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
    els.leaderboardList.innerHTML = board
      .map((row, idx) => {
        const ratingStr =
          row.ratingCount > 0 ? `★ ${row.averageRating.toFixed(1)} (${row.ratingCount})` : "New";
        return `
          <li class="leader-item ${idx < 3 ? "is-top" : ""}">
            <div class="leader-left">
              <span class="leader-rank">#${idx + 1}</span>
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
              <div class="rec-meta">${escapeHtml(mentor ? mentor.name : offer.mentorId)} · ${
          offer.durationMinutes
        } min · ${offer.creditCost} cr</div>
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
      els.offersGrid.innerHTML = `<div class="empty-state">No skill offers match your search or filters.</div>`;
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
        if (metrics.fullyBooked) {
          bookingBarHtml = `
            <div class="offer-book-bar">
              <span class="rec-meta">0 open slots remaining in the next 7 days.</span>
              <button type="button" class="btn btn-secondary btn-sm" disabled>
                Fully Booked
              </button>
            </div>
          `;
        } else {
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
                <div class="offer-mentor">Mentor: ${escapeHtml(mentor ? mentor.name : offer.mentorId)}</div>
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
                      <span><strong>${escapeHtml(`${s}–${e}`)}</strong> · ${escapeHtml(b.skillTitle)}</span>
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
                ? `>=2h: +${amount} cr (100%)`
                : `<2h: +${amount} cr (50% floor)`;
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
                <div class="session-meta">
                  ${escapeHtml(mentor ? mentor.name : b.mentorId)} · ${escapeHtml(
                    formatTimeRange(b.startAt, b.durationMinutes)
                  )}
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
                <div class="rec-meta">${escapeHtml(
                  learner ? learner.name : b.learnerId
                )} · ${escapeHtml(formatTimeRange(b.startAt, b.durationMinutes))}</div>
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
              <div>
                <strong style="font-size:13.5px;">${escapeHtml(offer.title)}</strong>
                <div class="rec-meta">${escapeHtml(offer.level)} · ${offer.durationMinutes} min · ${
            offer.creditCost
          } cr · ★ ${metrics.averageRating > 0 ? metrics.averageRating.toFixed(1) : "New"}</div>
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

  function renderAll() {
    renderHeaderAndNav();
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
    applyTheme(e.target.value, true);
    showToast(`Theme switched to ${e.target.value.charAt(0).toUpperCase() + e.target.value.slice(1)}`);
  });

  els.memberSwitcher.addEventListener("change", (e) => {
    state.activeMemberId = e.target.value;
    setInlineAlert(els.marketFeedback, "");
    setInlineAlert(els.sessionsFeedback, "");
    setInlineAlert(els.createOfferFeedback, "");
    setInlineAlert(els.mentorBookingsFeedback, "");
    saveState();
    renderAll();
    showToast(`Switched active member to ${getActiveMember().name}`);
  });

  els.resetDemoBtn.addEventListener("click", () => {
    state = Engine.buildDemoState(new Date());
    draftSlots = [];
    selectedCategory = "All";
    selectedLevel = "All";
    sessionStatusFilter = "All";
    els.searchInput.value = "";
    els.sortSelect.value = "rating_desc";
    applyTheme("light", true);
    populateStaticControls();
    els.levelPills.forEach((b) => b.classList.toggle("is-active", b.dataset.levelPill === "All"));
    els.sessionFilterBtns.forEach((b) =>
      b.classList.toggle("is-active", b.dataset.sessionFilter === "All")
    );
    setInlineAlert(els.marketFeedback, "");
    setInlineAlert(els.sessionsFeedback, "");
    setInlineAlert(els.createOfferFeedback, "");
    setInlineAlert(els.mentorBookingsFeedback, "");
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
        renderAll();
      } catch (err) {
        setInlineAlert(els.sessionsFeedback, err.message, "error");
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
        renderAll();
      } catch (err) {
        setInlineAlert(els.sessionsFeedback, err.message, "error");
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
        renderAll();
      } catch (err) {
        setInlineAlert(els.mentorBookingsFeedback, err.message, "error");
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
          ${res.errorCode ? `<span class="mono-id">code: ${escapeHtml(res.errorCode)}</span>` : ""}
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
      renderAll();
    } catch (err) {
      setInlineAlert(els.marketFeedback, err.message, "error");
      showToast(err.message, "error");
    }
  }

  els.searchInput.addEventListener("input", renderMarketplace);
  els.sortSelect.addEventListener("change", renderMarketplace);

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
      return;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      setInlineAlert(els.createOfferFeedback, "Invalid slot date/time.");
      return;
    }
    const iso = Engine.formatIso(parsed);
    if (draftSlots.includes(iso)) {
      setInlineAlert(els.createOfferFeedback, "That slot is already in your list.");
      return;
    }
    draftSlots.push(iso);
    setInlineAlert(els.createOfferFeedback, "");
    renderDraftSlots();
  });

  els.quickSlotBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const hours = Number(btn.dataset.quickHours);
      const dt = new Date(Date.now() + hours * 3600000);
      dt.setSeconds(0, 0);
      const iso = Engine.formatIso(dt);
      if (!draftSlots.includes(iso)) {
        draftSlots.push(iso);
        setInlineAlert(els.createOfferFeedback, "");
        renderDraftSlots();
      }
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
      renderAll();
    } catch (err) {
      setInlineAlert(els.createOfferFeedback, err.message, "error");
      showToast(err.message, "error");
    }
  });

  els.copyEmailBtn.addEventListener("click", async () => {
    const email = "snehaakumari26@gmail.com";
    try {
      await navigator.clipboard.writeText(email);
      showToast(`Copied ${email} to clipboard.`, "success");
    } catch (_err) {
      showToast(`Contact email: ${email}`);
    }
  });

  els.feedbackForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const topic = encodeURIComponent(`[PeerLearning SkillSwap] ${els.fbTopic.value}`);
    const body = encodeURIComponent(
      `${els.fbNotes.value.trim() || "Feedback notes:"}\n\n---\nProject: PeerLearning (SkillSwap)\nRoll No: 2601030086`
    );
    window.location.href = `mailto:snehaakumari26@gmail.com?subject=${topic}&body=${body}`;
  });

  applyTheme(activeTheme, false);
  populateStaticControls();
  renderAll();
})();
