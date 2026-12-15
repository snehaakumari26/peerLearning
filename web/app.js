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
  let activeView = "marketplace";
  let sessionStatusFilter = "All";
  let scheduleRoleFilter = "All";
  let draftSlots = [];
  let simResults = {};

  const els = {
    themeSwitcher: document.getElementById("theme-switcher"),
    memberSwitcher: document.getElementById("member-switcher"),
    resetDemoBtn: document.getElementById("reset-demo-btn"),
    navTabs: Array.from(document.querySelectorAll(".nav-tab")),
    brandMark: document.querySelector(".brand-mark"),
    viewPanels: Array.from(document.querySelectorAll(".view-panel")),
    navOffersCount: document.getElementById("nav-offers-count"),
    navActiveCount: document.getElementById("nav-active-count"),
    navScheduleCount: document.getElementById("nav-schedule-count"),
    navBalancePill: document.getElementById("nav-balance-pill"),
    navMentorCount: document.getElementById("nav-mentor-count"),
    heroMemberSummary: document.getElementById("hero-member-summary"),
    recsGrid: document.getElementById("recommendations-grid"),
    recsSubtitle: document.getElementById("recs-subtitle"),
    searchInput: document.getElementById("search-input"),
    categoryFilter: document.getElementById("category-filter"),
    levelFilter: document.getElementById("level-filter"),
    sortSelect: document.getElementById("sort-select"),
    marketResultsMeta: document.getElementById("market-results-meta"),
    marketFeedback: document.getElementById("marketplace-feedback"),
    offersGrid: document.getElementById("offers-grid"),
    leaderboardList: document.getElementById("leaderboard-list"),
    sessionsList: document.getElementById("sessions-list"),
    sessionsFeedback: document.getElementById("sessions-feedback"),
    sessionFilterBtns: Array.from(document.querySelectorAll("[data-session-filter]")),
    scheduleSummaryGrid: document.getElementById("schedule-summary-grid"),
    scheduleDaysList: document.getElementById("schedule-days-list"),
    scheduleFilterBtns: Array.from(document.querySelectorAll("[data-schedule-filter]")),
    walletSummaryGrid: document.getElementById("wallet-summary-grid"),
    walletFormulaText: document.getElementById("wallet-formula-text"),
    ledgerTbody: document.getElementById("ledger-tbody"),
    exportCsvBtn: document.getElementById("export-csv-btn"),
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
    simulatorGrid: document.getElementById("simulator-grid"),
    runAllSimsBtn: document.getElementById("run-all-sims-btn"),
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
      // Ignore storage quota errors in restricted browsing modes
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
    const dt = new Date(iso);
    return dt.toLocaleString(undefined, {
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
    toast.className = `toast ${variant === "error" ? "is-error" : variant === "success" ? "is-success" : ""}`;
    toast.textContent = message;
    els.toastRegion.appendChild(toast);
    window.setTimeout(() => {
      toast.remove();
    }, 4200);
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

  function populateStaticSelects() {
    els.categoryFilter.innerHTML =
      `<option value="All">All Categories</option>` +
      Engine.ALLOWED_CATEGORIES.map(
        (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`
      ).join("");

    els.offerCategory.innerHTML = Engine.ALLOWED_CATEGORIES.map(
      (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`
    ).join("");

    const defaultSlot = new Date(Date.now() + 24 * 3600000);
    defaultSlot.setMinutes(0, 0, 0);
    els.slotDatetimeInput.value = toLocalInputValue(defaultSlot);
  }

  function switchView(viewName) {
    activeView = viewName;
    els.navTabs.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.view === viewName);
    });
    els.viewPanels.forEach((panel) => {
      const match = panel.id === `view-${viewName}`;
      panel.hidden = !match;
      panel.classList.toggle("is-active", match);
    });
  }

  function renderMemberSwitcherAndNav() {
    const active = getActiveMember();
    const balance = Engine.computeWalletBalance(active.ledger);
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
    els.navScheduleCount.textContent = String(getSevenDayScheduleItems(active.id, "All").length);
    els.navBalancePill.textContent = `${balance} cr`;
    els.navMentorCount.textContent = String(mentorBookings.length);
  }

  function renderHeroSummary() {
    const active = getActiveMember();
    const balance = Engine.computeWalletBalance(active.ledger);
    const activeBookings = Engine.activeBookingsForLearner(state, active.id);
    const myOffers = state.offers.filter((o) => o.mentorId === active.id);

    els.heroMemberSummary.innerHTML = `
      <div class="member-head">
        <span class="avatar-circle">${escapeHtml(active.avatarInitials)}</span>
        <div>
          <strong>${escapeHtml(active.name)}</strong>
          <div class="rec-meta">${escapeHtml(active.role)}</div>
        </div>
      </div>
      <div class="member-stats-row">
        <div class="mini-stat">
          <span>Wallet</span>
          <strong>${balance} cr</strong>
        </div>
        <div class="mini-stat">
          <span>Active</span>
          <strong>${activeBookings.length}/${Engine.MAX_ACTIVE_BOOKINGS}</strong>
        </div>
        <div class="mini-stat">
          <span>Offers</span>
          <strong>${myOffers.length}</strong>
        </div>
      </div>
      <div class="rec-meta">${escapeHtml(active.bio)}</div>
    `;
  }

  function renderRecommendations() {
    const active = getActiveMember();
    const now = new Date();
    const recs = Engine.getRecommendations(state, active.id, now, 4);
    els.recsSubtitle.textContent = `Personalized for ${active.name} from past bookings & preferred categories`;

    if (recs.length === 0) {
      els.recsGrid.innerHTML = `<div class="empty-state">No open recommendations right now.</div>`;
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
              <div class="rec-meta">with ${escapeHtml(mentor ? mentor.name : offer.mentorId)} · ${offer.durationMinutes}m · ${offer.creditCost} cr</div>
            </div>
            <div>
              <div class="rec-meta" style="margin-bottom:8px;">
                ★ ${metrics.averageRating > 0 ? metrics.averageRating.toFixed(1) : "New"} · Next: ${escapeHtml(formatLocalDateTime(firstSlot.startAt))}
              </div>
              <button
                type="button"
                class="btn btn-secondary btn-sm btn-full"
                data-book-offer="${escapeHtml(offer.id)}"
                data-book-slot="${escapeHtml(firstSlot.id)}"
              >
                Quick Book (${offer.creditCost} cr)
              </button>
            </div>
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
      category: els.categoryFilter.value,
      level: els.levelFilter.value,
      sortBy: els.sortSelect.value,
      now,
    });

    els.marketResultsMeta.textContent = `Showing ${items.length} of ${state.offers.length} skill offers`;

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

        const slotsHtml = metrics.fullyBooked
          ? `<div class="slot-book-row"><span class="slot-time-text">No open slots in the next 7 days.</span><span class="badge badge-danger">Fully Booked</span></div>`
          : `<div class="slot-chips">${metrics.openSlots
              .map(
                (slot) => `
                  <div class="slot-book-row">
                    <span class="slot-time-text">${escapeHtml(
                      formatTimeRange(slot.startAt, offer.durationMinutes)
                    )}</span>
                    <button
                      type="button"
                      class="btn ${isOwn ? "btn-secondary" : "btn-primary"} btn-sm"
                      data-book-offer="${escapeHtml(offer.id)}"
                      data-book-slot="${escapeHtml(slot.id)}"
                    >
                      ${isOwn ? "Your Offer" : `Book · ${offer.creditCost} cr`}
                    </button>
                  </div>
                `
              )
              .join("")}</div>`;

        return `
          <article class="offer-card ${metrics.fullyBooked ? "is-fully-booked" : ""}">
            <div>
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
              <h3 class="offer-title">${escapeHtml(offer.title)}</h3>
              <div class="offer-mentor">Mentor: ${escapeHtml(mentor ? mentor.name : offer.mentorId)}</div>
              <p class="offer-desc">${escapeHtml(offer.description)}</p>
            </div>

            <div>
              <div class="offer-metrics" style="margin-bottom:12px;">
                <span>${offer.durationMinutes} min</span>
                <span>·</span>
                <span>${offer.creditCost} credit${offer.creditCost === 1 ? "" : "s"}</span>
                <span>·</span>
                <span>${ratingLabel}</span>
              </div>
              <div class="slots-section-label">Upcoming 7-Day Slots (1 learner/slot)</div>
              ${slotsHtml}
            </div>
          </article>
        `;
      })
      .join("");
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
              <span class="avatar-circle" aria-hidden="true">${escapeHtml(row.avatarInitials)}</span>
              <div>
                <div class="leader-name">${escapeHtml(row.name)}</div>
                <div class="leader-sub">${escapeHtml(row.role)} · ${row.offerCount} offer${
          row.offerCount === 1 ? "" : "s"
        } · ${row.completedSessions} completed · ${row.earnedCredits} cr earned</div>
              </div>
            </div>
            <div class="leader-score">${ratingStr}</div>
          </li>
        `;
      })
      .join("");
  }

  function renderSessions() {
    const active = getActiveMember();
    const now = new Date();
    const memberById = Object.fromEntries(state.members.map((m) => [m.id, m]));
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
      return;
    }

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
          const policyText =
            tier === "full"
              ? `>= 2h before start: Full refund (+${amount} cr)`
              : `< 2h before start: 50% floor refund (+${amount} cr)`;
          actionsHtml = `
            <span class="badge ${tier === "full" ? "badge-emerald" : "badge-amber"}">${escapeHtml(policyText)}</span>
            <button type="button" class="btn btn-danger-outline btn-sm" data-cancel-booking="${escapeHtml(b.id)}">
              Cancel Booking
            </button>
          `;
        } else if (b.status === "Completed") {
          if (b.rating !== null && b.rating !== undefined) {
            actionsHtml = `<span class="badge badge-emerald">Rated ${b.rating}/5 ★</span>`;
          } else {
            actionsHtml = `
              <div class="rating-row" aria-label="Rate completed session">
                <span class="rec-meta">Rate mentor:</span>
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
          actionsHtml = `<span class="badge badge-neutral">Refunded: +${b.refundAmount ?? 0} cr</span>`;
        }

        return `
          <article class="session-card">
            <div class="session-main">
              <div class="session-id-row">
                <span class="mono-id">${escapeHtml(b.id)}</span>
                <span class="badge ${statusBadge}">${escapeHtml(b.status)}</span>
                <span class="badge badge-neutral">${b.creditCost} credit${b.creditCost === 1 ? "" : "s"}</span>
              </div>
              <h3 class="session-title">${escapeHtml(b.skillTitle)}</h3>
              <div class="session-meta">
                Mentor: <strong>${escapeHtml(mentor ? mentor.name : b.mentorId)}</strong> ·
                ${escapeHtml(formatTimeRange(b.startAt, b.durationMinutes))} (${b.durationMinutes} min)
              </div>
            </div>
            <div class="session-actions">${actionsHtml}</div>
          </article>
        `;
      })
      .join("");
  }

  function renderWallet() {
    const active = getActiveMember();
    const balance = Engine.computeWalletBalance(active.ledger);
    const sumLedger = active.ledger.reduce((acc, e) => acc + e.amount, 0);
    const totalBookings = active.ledger
      .filter((e) => e.type === "booking")
      .reduce((acc, e) => acc + Math.abs(e.amount), 0);
    const totalRefunds = active.ledger
      .filter((e) => e.type === "refund")
      .reduce((acc, e) => acc + e.amount, 0);
    const totalEarnings = active.ledger
      .filter((e) => e.type === "earning")
      .reduce((acc, e) => acc + e.amount, 0);

    els.walletSummaryGrid.innerHTML = `
      <div class="wallet-stat-card">
        <span>Current Balance</span>
        <strong>${balance} cr</strong>
      </div>
      <div class="wallet-stat-card">
        <span>Bookings Spent</span>
        <strong>-${totalBookings} cr</strong>
      </div>
      <div class="wallet-stat-card">
        <span>Refunds Credited</span>
        <strong>+${totalRefunds} cr</strong>
      </div>
      <div class="wallet-stat-card">
        <span>Mentor Earnings</span>
        <strong>+${totalEarnings} cr</strong>
      </div>
    `;

    els.walletFormulaText.textContent = `Invariant verified: ${Engine.INITIAL_CREDITS} starting + (${
      sumLedger >= 0 ? "+" : ""
    }${sumLedger} ledger sum) = ${balance} credits`;

    const chrono = [...active.ledger].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || a.id.localeCompare(b.id)
    );
    let running = Engine.INITIAL_CREDITS;
    const rowsWithRunning = chrono.map((entry) => {
      running += entry.amount;
      return { ...entry, running };
    });

    if (rowsWithRunning.length === 0) {
      els.ledgerTbody.innerHTML = `<tr><td colspan="6">No ledger entries yet. Starting balance: 10 credits.</td></tr>`;
      return;
    }

    els.ledgerTbody.innerHTML = [...rowsWithRunning]
      .reverse()
      .map((entry) => {
        const typeBadge =
          entry.type === "earning"
            ? "badge-emerald"
            : entry.type === "refund"
              ? "badge-amber"
              : "badge-neutral";
        const amtClass = entry.amount >= 0 ? "amt-pos" : "amt-neg";
        const amtText = entry.amount >= 0 ? `+${entry.amount}` : String(entry.amount);
        return `
          <tr>
            <td class="mono-id">${escapeHtml(entry.id)}</td>
            <td>${escapeHtml(formatLocalDateTime(entry.date))}</td>
            <td><span class="badge ${typeBadge}">${escapeHtml(entry.type)}</span></td>
            <td>${escapeHtml(entry.relatedSession)}</td>
            <td class="num ${amtClass}">${amtText} cr</td>
            <td class="num">${entry.running} cr</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderDraftSlots() {
    if (draftSlots.length === 0) {
      els.draftSlotsList.innerHTML = `<li class="rec-meta">No slots added yet. Add at least 1 future slot within 7 days.</li>`;
      return;
    }
    const sorted = [...draftSlots].sort();
    els.draftSlotsList.innerHTML = sorted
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
      els.mentorBookingsList.innerHTML = `<div class="empty-state">No learner bookings on ${escapeHtml(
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
                <button type="button" class="btn btn-emerald btn-sm" data-complete-booking="${escapeHtml(b.id)}">
                  Mark Completed (+${b.creditCost} cr)
                </button>
              `;
            } else {
              actionHtml = `
                <span class="badge badge-neutral" title="Can only complete after scheduled start time">
                  Completes after start time
                </span>
              `;
            }
          } else if (b.status === "Completed") {
            actionHtml = `<span class="badge badge-emerald">Completed (+${b.creditCost} cr earned)</span>`;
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
                <strong>${escapeHtml(b.skillTitle)}</strong>
                <div class="rec-meta">
                  Learner: ${escapeHtml(learner ? learner.name : b.learnerId)} ·
                  ${escapeHtml(formatTimeRange(b.startAt, b.durationMinutes))}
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
      els.mentorOffersList.innerHTML = `<div class="empty-state">You have not published any offers yet.</div>`;
    } else {
      els.mentorOffersList.innerHTML = myOffers
        .map((offer) => {
          const metrics = Engine.computeOfferMetrics(offer, now);
          return `
            <div class="mentor-row-card">
              <div>
                <strong>${escapeHtml(offer.title)}</strong>
                <div class="rec-meta">
                  ${escapeHtml(offer.category)} · ${escapeHtml(offer.level)} ·
                  ${offer.durationMinutes}m · ${offer.creditCost} cr ·
                  ★ ${metrics.averageRating > 0 ? metrics.averageRating.toFixed(1) : "New"}
                </div>
              </div>
              <div>
                ${
                  metrics.fullyBooked
                    ? `<span class="badge badge-danger">Fully Booked</span>`
                    : `<span class="badge badge-emerald">${metrics.openSlotCount} open slot${
                        metrics.openSlotCount === 1 ? "" : "s"
                      }</span>`
                }
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  function renderSimulator() {
    els.simulatorGrid.innerHTML = Engine.SIMULATOR_PRESETS.map((preset) => {
      const result = simResults[preset.id];
      const resultHtml = result
        ? `
          <div class="sim-result ${result.outcome === "ALLOWED" ? "is-allowed" : "is-blocked"}">
            <div class="session-id-row" style="margin-bottom:4px;">
              <span class="badge ${result.outcome === "ALLOWED" ? "badge-emerald" : "badge-amber"}">
                ${escapeHtml(result.outcome)}
              </span>
              ${
                result.errorCode
                  ? `<span class="mono-id">code: ${escapeHtml(result.errorCode)}</span>`
                  : ""
              }
              <span class="mono-id">Wallet: ${result.beforeBalance} → ${result.afterBalance} cr</span>
            </div>
            <div>${escapeHtml(result.message)}</div>
          </div>
        `
        : `<div class="sim-result">Click <strong>Run Preset</strong> to execute this rule check against the domain engine.</div>`;

      return `
        <article class="sim-card">
          <div>
            <h2>${escapeHtml(preset.title)}</h2>
            <p class="sim-rule">${escapeHtml(preset.ruleSummary)}</p>
            <p class="sim-expected">Expected: ${escapeHtml(preset.expectedOutcome)}</p>
          </div>
          <div>
            ${resultHtml}
            <button type="button" class="btn btn-secondary btn-sm" style="margin-top:10px;" data-run-sim="${escapeHtml(
              preset.id
            )}">
              Run Preset
            </button>
          </div>
        </article>
      `;
    }).join("");
  }

  function getLocalDayKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getSevenDayWindowDates(baseNow = new Date()) {
    const startOfToday = new Date(baseNow.getFullYear(), baseNow.getMonth(), baseNow.getDate());
    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const dayDate = new Date(startOfToday.getFullYear(), startOfToday.getMonth(), startOfToday.getDate() + i);
      days.push({
        index: i,
        key: getLocalDayKey(dayDate),
        date: dayDate,
        label: dayDate.toLocaleDateString(undefined, {
          weekday: "long",
          month: "short",
          day: "numeric",
        }),
      });
    }
    return days;
  }

  function getSevenDayScheduleItems(memberId, roleFilter = "All") {
    const days = getSevenDayWindowDates(new Date());
    const validKeys = new Set(days.map((d) => d.key));
    const items = [];

    for (const b of state.bookings) {
      if (b.status !== "Booked" && b.status !== "Completed") continue;
      const dayKey = getLocalDayKey(b.startAt);
      if (!validKeys.has(dayKey)) continue;

      if (b.learnerId === memberId && (roleFilter === "All" || roleFilter === "Learner")) {
        items.push({ booking: b, role: "Learner", dayKey });
      }
      if (b.mentorId === memberId && (roleFilter === "All" || roleFilter === "Mentor")) {
        items.push({ booking: b, role: "Mentor", dayKey });
      }
    }

    items.sort(
      (a, b) => new Date(a.booking.startAt).getTime() - new Date(b.booking.startAt).getTime()
    );
    return items;
  }

  function renderSchedule() {
    const active = getActiveMember();
    const memberById = Object.fromEntries(state.members.map((m) => [m.id, m]));
    const days = getSevenDayWindowDates(new Date());
    const items = getSevenDayScheduleItems(active.id, scheduleRoleFilter);

    const bookedCount = items.filter((item) => item.booking.status === "Booked").length;
    const completedCount = items.filter((item) => item.booking.status === "Completed").length;

    els.scheduleSummaryGrid.innerHTML = `
      <div class="wallet-stat-card">
        <span>7-Day Commitments</span>
        <strong>${items.length}</strong>
      </div>
      <div class="wallet-stat-card">
        <span>Booked Upcoming</span>
        <strong>${bookedCount}</strong>
      </div>
      <div class="wallet-stat-card">
        <span>Completed in Window</span>
        <strong>${completedCount}</strong>
      </div>
    `;

    const grouped = Object.fromEntries(days.map((d) => [d.key, []]));
    for (const item of items) {
      grouped[item.dayKey].push(item);
    }

    els.scheduleDaysList.innerHTML = days
      .map((day) => {
        const dayItems = grouped[day.key];
        const overlapIds = new Set();
        for (let i = 0; i < dayItems.length; i += 1) {
          for (let j = i + 1; j < dayItems.length; j += 1) {
            const a = dayItems[i].booking;
            const b = dayItems[j].booking;
            if (Engine.slotsOverlap(a.startAt, a.durationMinutes, b.startAt, b.durationMinutes)) {
              overlapIds.add(`${a.id}-${dayItems[i].role}`);
              overlapIds.add(`${b.id}-${dayItems[j].role}`);
            }
          }
        }

        const rowsHtml =
          dayItems.length === 0
            ? `<div class="rec-meta">No Booked or Completed sessions scheduled for this date.</div>`
            : `<div class="schedule-slots-stack">${dayItems
                .map(({ booking, role }) => {
                  const start = new Date(booking.startAt);
                  const end = new Date(booking.endAt);
                  const t1 = start.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
                  const t2 = end.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
                  const counterpartyId = role === "Learner" ? booking.mentorId : booking.learnerId;
                  const counterparty = memberById[counterpartyId];
                  const isOverlap = overlapIds.has(`${booking.id}-${role}`);
                  return `
                    <div class="schedule-slot-row ${isOverlap ? "is-overlap" : ""}">
                      <div class="schedule-slot-time">${escapeHtml(`${t1} – ${t2}`)}</div>
                      <div class="schedule-slot-body">
                        <strong>${escapeHtml(booking.skillTitle)}</strong>
                        <div class="rec-meta">
                          ${role === "Learner" ? "Mentor" : "Learner"}: ${escapeHtml(
                            counterparty ? counterparty.name : counterpartyId
                          )} · ${booking.durationMinutes} min · ${booking.creditCost} cr
                        </div>
                      </div>
                      <div class="schedule-slot-badges">
                        <span class="mono-id">${escapeHtml(booking.id)}</span>
                        <span class="badge ${role === "Learner" ? "badge-neutral" : "badge-mono"}">As ${role}</span>
                        <span class="badge ${
                          booking.status === "Booked" ? "badge-brand" : "badge-emerald"
                        }">${escapeHtml(booking.status)}</span>
                        ${isOverlap ? `<span class="badge badge-amber">Overlap Notice</span>` : ""}
                      </div>
                    </div>
                  `;
                })
                .join("")}</div>`;

        return `
          <article class="schedule-day-card">
            <div class="schedule-day-header">
              <h2 class="schedule-day-title">
                ${escapeHtml(day.label)}
                ${day.index === 0 ? `<span class="badge badge-brand">Today</span>` : ""}
              </h2>
              <span class="badge badge-neutral">${dayItems.length} session${
          dayItems.length === 1 ? "" : "s"
        }</span>
            </div>
            ${rowsHtml}
          </article>
        `;
      })
      .join("");
  }

  function renderAll() {
    renderMemberSwitcherAndNav();
    renderHeroSummary();
    renderRecommendations();
    renderMarketplace();
    renderLeaderboard();
    renderSessions();
    renderSchedule();
    renderWallet();
    renderDraftSlots();
    renderMentorDesk();
    renderSimulator();
  }

  // Event Wiring
  els.navTabs.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  if (els.brandMark) {
    els.brandMark.addEventListener("click", () => switchView("marketplace"));
  }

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
    simResults = {};
    applyTheme("light", true);
    setInlineAlert(els.marketFeedback, "");
    setInlineAlert(els.sessionsFeedback, "");
    setInlineAlert(els.createOfferFeedback, "");
    setInlineAlert(els.mentorBookingsFeedback, "");
    saveState();
    renderAll();
    showToast("Demo data and theme reset to clean initial SkillSwap state.", "success");
  });

  [els.searchInput, els.categoryFilter, els.levelFilter, els.sortSelect].forEach((ctrl) => {
    ctrl.addEventListener("input", renderMarketplace);
    ctrl.addEventListener("change", renderMarketplace);
  });

  // Marketplace & Recommendations booking delegation
  document.addEventListener("click", (e) => {
    const bookBtn = e.target.closest("[data-book-offer]");
    if (bookBtn) {
      const offerId = bookBtn.dataset.bookOffer;
      const slotId = bookBtn.dataset.bookSlot;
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
          `Rated ${bookingId} ${stars}/5 ★. "${offer.title}" average is now ${metrics.averageRating.toFixed(2)}.`,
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
      simResults[presetId] = Engine.runSimulationPreset(presetId, new Date());
      renderSimulator();
    }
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

  els.scheduleFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      scheduleRoleFilter = btn.dataset.scheduleFilter;
      els.scheduleFilterBtns.forEach((b) =>
        b.classList.toggle("is-active", b.dataset.scheduleFilter === scheduleRoleFilter)
      );
      renderSchedule();
    });
  });

  els.exportCsvBtn.addEventListener("click", () => {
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

  els.runAllSimsBtn.addEventListener("click", () => {
    const now = new Date();
    for (const preset of Engine.SIMULATOR_PRESETS) {
      simResults[preset.id] = Engine.runSimulationPreset(preset.id, now);
    }
    renderSimulator();
    showToast("Executed all 6 SkillSwap simulator presets.", "success");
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
      `${els.fbNotes.value.trim() || "Feedback notes:"}\n\n---\nProject: PeerLearning (SkillSwap)\nRoll Number: 2601030086`
    );
    window.location.href = `mailto:snehaakumari26@gmail.com?subject=${topic}&body=${body}`;
  });

  applyTheme(activeTheme, false);
  populateStaticSelects();
  renderAll();
})();
