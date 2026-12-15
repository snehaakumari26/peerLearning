/**
 * PeerLearning (SkillSwap) Core JS Domain Engine
 * Mirrors src/peerlearning/ Python rules 1:1 for offline static browser persistence (localStorage).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkillSwapEngineLib = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const INITIAL_CREDITS = 10;
  const MAX_ACTIVE_BOOKINGS = 3;
  const REFUND_FULL_THRESHOLD_MS = 2 * 3600 * 1000;
  const BOOKING_WINDOW_DAYS = 7;

  const ALLOWED_LEVELS = ["Beginner", "Intermediate", "Advanced"];
  const ALLOWED_DURATIONS = [30, 60];
  const MIN_CREDIT_COST = 1;
  const MAX_CREDIT_COST = 5;
  const MIN_RATING = 1;
  const MAX_RATING = 5;

  const ALLOWED_CATEGORIES = [
    "Coding & Systems",
    "Design & UX",
    "Data & AI",
    "Languages",
    "Career & Writing",
    "Music & Craft",
  ];

  const STORAGE_KEY = "peerlearning_skillswap_state_v1";

  class DomainError extends Error {
    constructor(code, message) {
      super(message);
      this.name = "DomainError";
      this.code = code;
      this.message = message;
    }
  }

  function parseIso(value) {
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) {
        throw new DomainError("invalid_timestamp", "Invalid Date object.");
      }
      return new Date(value.getTime());
    }
    if (typeof value === "string" && value.trim()) {
      const parsed = new Date(value.trim());
      if (Number.isNaN(parsed.getTime())) {
        throw new DomainError("invalid_timestamp", `Invalid ISO timestamp: ${value}`);
      }
      return parsed;
    }
    throw new DomainError("invalid_timestamp", "Timestamp must be a non-empty ISO string.");
  }

  function formatIso(value) {
    return parseIso(value).toISOString().replace(/\.\d{3}Z$/, "Z");
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function computeWalletBalance(ledger) {
    return (
      INITIAL_CREDITS +
      (ledger || []).reduce((acc, entry) => acc + Number(entry.amount || 0), 0)
    );
  }

  function computeRefundAmount(creditCost, startAt, cancelAt) {
    const startMs = parseIso(startAt).getTime();
    const cancelMs = parseIso(cancelAt).getTime();
    if (startMs - cancelMs >= REFUND_FULL_THRESHOLD_MS) {
      return { amount: creditCost, tier: "full" };
    }
    return { amount: Math.floor(creditCost * 0.5), tier: "half_floor" };
  }

  function slotsOverlap(startA, durationA, startB, durationB) {
    const aStart = parseIso(startA).getTime();
    const aEnd = aStart + durationA * 60 * 1000;
    const bStart = parseIso(startB).getTime();
    const bEnd = bStart + durationB * 60 * 1000;
    return aStart < bEnd && bStart < aEnd;
  }

  function computeOfferMetrics(offer, now) {
    const refMs = parseIso(now || new Date()).getTime();
    const ratings = offer.ratings || [];
    const ratingCount = ratings.length;
    const averageRating =
      ratingCount > 0
        ? Math.round((ratings.reduce((sum, r) => sum + r.stars, 0) / ratingCount) * 100) / 100
        : 0;
    const openSlots = (offer.slots || [])
      .filter((s) => !s.bookedBy && !s.bookingId && parseIso(s.startAt).getTime() > refMs)
      .sort((a, b) => parseIso(a.startAt).getTime() - parseIso(b.startAt).getTime());
    return {
      ratingCount,
      averageRating,
      openSlots,
      openSlotCount: openSlots.length,
      fullyBooked: openSlots.length === 0,
    };
  }

  function buildDemoState(baseNow) {
    const now = baseNow ? parseIso(baseNow) : new Date();
    now.setUTCSeconds(0, 0);

    function ts(hours = 0, minutes = 0) {
      return formatIso(new Date(now.getTime() + hours * 3600000 + minutes * 60000));
    }

    const members = [
      {
        id: "m-maya",
        name: "Maya Lin",
        role: "Design Systems Lead",
        bio: "Builds accessible component libraries and responsive grid layouts.",
        avatarInitials: "ML",
        favoriteCategories: ["Data & AI", "Languages", "Coding & Systems"],
        ledger: [],
      },
      {
        id: "m-aarav",
        name: "Aarav Mehta",
        role: "Backend Engineer",
        bio: "Enjoys async Python, API ergonomics, and practical SQL tuning.",
        avatarInitials: "AM",
        favoriteCategories: ["Coding & Systems", "Design & UX"],
        ledger: [],
      },
      {
        id: "m-elena",
        name: "Elena Rostova",
        role: "Applied ML Mentor",
        bio: "Focuses on RAG evaluation, feature engineering, and clear data visuals.",
        avatarInitials: "ER",
        favoriteCategories: ["Career & Writing", "Data & AI"],
        ledger: [],
      },
      {
        id: "m-mateo",
        name: "Mateo Silva",
        role: "Bilingual Product Coach",
        bio: "Helps teams run confident bilingual demos and concise product pitches.",
        avatarInitials: "MS",
        favoriteCategories: ["Design & UX", "Music & Craft"],
        ledger: [],
      },
      {
        id: "m-chloe",
        name: "Chloe Park",
        role: "UX Researcher",
        bio: "Specializes in rapid usability testing, Figma flows, and synthesis.",
        avatarInitials: "CP",
        favoriteCategories: ["Coding & Systems", "Career & Writing"],
        ledger: [],
      },
      {
        id: "m-devon",
        name: "Devon Brooks",
        role: "Audio & Guitar Instructor",
        bio: "Teaches fingerstyle guitar phrasing and clean home-studio vocal mixing.",
        avatarInitials: "DB",
        favoriteCategories: ["Design & UX", "Languages"],
        ledger: [],
      },
      {
        id: "m-priya",
        name: "Priya Nair",
        role: "Staff Technical Writer",
        bio: "Reviews architecture RFCs, portfolio case studies, and engineering CVs.",
        avatarInitials: "PN",
        favoriteCategories: ["Data & AI", "Coding & Systems"],
        ledger: [],
      },
      {
        id: "m-lucas",
        name: "Lucas Vance",
        role: "Systems & CLI Crafter",
        bio: "Mentors on Rust ownership, graph algorithms, and developer tooling.",
        avatarInitials: "LV",
        favoriteCategories: ["Music & Craft", "Career & Writing"],
        ledger: [],
      },
    ];

    const memberMap = Object.fromEntries(members.map((m) => [m.id, m]));

    const offers = [
      {
        id: "OFF-101",
        title: "Accessible React & Component Tokens",
        mentorId: "m-maya",
        category: "Design & UX",
        level: "Intermediate",
        durationMinutes: 60,
        creditCost: 4,
        description:
          "Audit focus states, ARIA patterns, and semantic spacing tokens on a live UI component.",
        slots: [
          { id: "SLT-101A", startAt: ts(-72), bookedBy: "m-priya", bookingId: "BK-906" },
          { id: "SLT-101B", startAt: ts(28), bookedBy: "m-devon", bookingId: "BK-905" },
          { id: "SLT-101C", startAt: ts(52), bookedBy: null, bookingId: null },
          { id: "SLT-101D", startAt: ts(98), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-906", learnerId: "m-priya", stars: 5, createdAt: ts(-70) },
          { bookingId: "BK-801", learnerId: "m-chloe", stars: 5, createdAt: ts(-120) },
        ],
      },
      {
        id: "OFF-102",
        title: "CSS Grid & Responsive Layouts Lab",
        mentorId: "m-maya",
        category: "Coding & Systems",
        level: "Beginner",
        durationMinutes: 30,
        creditCost: 2,
        description:
          "Hands-on breakdown of minmax(), subgrid, and zero-overflow mobile cards.",
        slots: [
          { id: "SLT-102A", startAt: ts(0, -40), bookedBy: "m-chloe", bookingId: "BK-904" },
          { id: "SLT-102B", startAt: ts(18), bookedBy: null, bookingId: null },
          { id: "SLT-102C", startAt: ts(74), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-802", learnerId: "m-mateo", stars: 4, createdAt: ts(-90) },
        ],
      },
      {
        id: "OFF-103",
        title: "Async Python & FastAPI Patterns",
        mentorId: "m-aarav",
        category: "Coding & Systems",
        level: "Intermediate",
        durationMinutes: 30,
        creditCost: 2,
        description:
          "Structure clean dependency injection, validation schemas, and async task pools.",
        slots: [
          { id: "SLT-103A", startAt: ts(-48), bookedBy: "m-maya", bookingId: "BK-901" },
          { id: "SLT-103B", startAt: ts(5), bookedBy: null, bookingId: null },
          { id: "SLT-103C", startAt: ts(30), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-803", learnerId: "m-elena", stars: 5, createdAt: ts(-110) },
        ],
      },
      {
        id: "OFF-104",
        title: "Applied RAG & Evaluation Pipelines",
        mentorId: "m-elena",
        category: "Data & AI",
        level: "Advanced",
        durationMinutes: 60,
        creditCost: 4,
        description:
          "Design retrieval benchmarks, chunking ablations, and groundedness checks.",
        slots: [
          { id: "SLT-104A", startAt: ts(26), bookedBy: "m-maya", bookingId: "BK-903" },
          { id: "SLT-104B", startAt: ts(54), bookedBy: null, bookingId: null },
          { id: "SLT-104C", startAt: ts(110), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-804", learnerId: "m-aarav", stars: 5, createdAt: ts(-95) },
          { bookingId: "BK-805", learnerId: "m-lucas", stars: 5, createdAt: ts(-80) },
        ],
      },
      {
        id: "OFF-105",
        title: "Conversational Spanish for Tech Teams",
        mentorId: "m-mateo",
        category: "Languages",
        level: "Beginner",
        durationMinutes: 30,
        creditCost: 3,
        description:
          "Practice everyday standup phrases, clarifying questions, and friendly pairing vocabulary.",
        slots: [
          { id: "SLT-105A", startAt: ts(0, 45), bookedBy: "m-maya", bookingId: "BK-902" },
          { id: "SLT-105B", startAt: ts(22), bookedBy: null, bookingId: null },
          { id: "SLT-105C", startAt: ts(68), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-806", learnerId: "m-devon", stars: 5, createdAt: ts(-100) },
        ],
      },
      {
        id: "OFF-106",
        title: "Rapid Usability Testing & Interviewing",
        mentorId: "m-chloe",
        category: "Design & UX",
        level: "Beginner",
        durationMinutes: 30,
        creditCost: 2,
        description:
          "Write unbiased user prompts and synthesize 5-user test notes in under 20 minutes.",
        slots: [
          { id: "SLT-106A", startAt: ts(6), bookedBy: null, bookingId: null },
          { id: "SLT-106B", startAt: ts(46), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-807", learnerId: "m-mateo", stars: 4, createdAt: ts(-60) },
        ],
      },
      {
        id: "OFF-107",
        title: "Fingerstyle Guitar Rhythm & Groove",
        mentorId: "m-devon",
        category: "Music & Craft",
        level: "Beginner",
        durationMinutes: 30,
        creditCost: 1,
        description:
          "Build thumb independence and clean chord transitions for acoustic arrangements.",
        slots: [
          { id: "SLT-107A", startAt: ts(4), bookedBy: null, bookingId: null },
          { id: "SLT-107B", startAt: ts(29), bookedBy: null, bookingId: null },
          { id: "SLT-107C", startAt: ts(80), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-808", learnerId: "m-lucas", stars: 5, createdAt: ts(-75) },
        ],
      },
      {
        id: "OFF-108",
        title: "Technical RFC & Portfolio Critique",
        mentorId: "m-priya",
        category: "Career & Writing",
        level: "Intermediate",
        durationMinutes: 60,
        creditCost: 3,
        description:
          "Tighten problem statements, trade-off tables, and measurable impact bullets.",
        slots: [
          { id: "SLT-108A", startAt: ts(-30), bookedBy: "m-elena", bookingId: "BK-908" },
          { id: "SLT-108B", startAt: ts(20), bookedBy: null, bookingId: null },
          { id: "SLT-108C", startAt: ts(90), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-908", learnerId: "m-elena", stars: 5, createdAt: ts(-25) },
          { bookingId: "BK-809", learnerId: "m-chloe", stars: 4, createdAt: ts(-140) },
        ],
      },
      {
        id: "OFF-109",
        title: "SQL Query Plans & Indexing Clinic",
        mentorId: "m-aarav",
        category: "Data & AI",
        level: "Advanced",
        durationMinutes: 60,
        creditCost: 5,
        description:
          "Read EXPLAIN ANALYZE plans and eliminate sequential scan bottlenecks.",
        slots: [
          { id: "SLT-109A", startAt: ts(19), bookedBy: null, bookingId: null },
          { id: "SLT-109B", startAt: ts(70), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-810", learnerId: "m-priya", stars: 5, createdAt: ts(-130) },
        ],
      },
      {
        id: "OFF-110",
        title: "Product Storyboarding in Figma",
        mentorId: "m-chloe",
        category: "Design & UX",
        level: "Intermediate",
        durationMinutes: 60,
        creditCost: 3,
        description:
          "Turn ambiguous feature briefs into clickable multi-state prototype flows.",
        slots: [
          { id: "SLT-110A", startAt: ts(27), bookedBy: null, bookingId: null },
          { id: "SLT-110B", startAt: ts(64), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-811", learnerId: "m-maya", stars: 4, createdAt: ts(-150) },
        ],
      },
      {
        id: "OFF-111",
        title: "Data Storytelling & Chart Critique",
        mentorId: "m-elena",
        category: "Data & AI",
        level: "Beginner",
        durationMinutes: 30,
        creditCost: 2,
        description:
          "Choose clear encodings, direct labels, and narrative headlines for stakeholder decks.",
        slots: [
          { id: "SLT-111A", startAt: ts(3), bookedBy: null, bookingId: null },
          { id: "SLT-111B", startAt: ts(40), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-812", learnerId: "m-devon", stars: 4, createdAt: ts(-50) },
        ],
      },
      {
        id: "OFF-112",
        title: "Rust Ownership & Memory Mental Models",
        mentorId: "m-lucas",
        category: "Coding & Systems",
        level: "Advanced",
        durationMinutes: 60,
        creditCost: 5,
        description:
          "Demystify lifetimes, borrowing across structs, and zero-cost iterators.",
        slots: [
          { id: "SLT-112A", startAt: ts(32), bookedBy: "m-aarav", bookingId: "BK-907" },
        ],
        ratings: [
          { bookingId: "BK-813", learnerId: "m-aarav", stars: 5, createdAt: ts(-160) },
        ],
      },
      {
        id: "OFF-113",
        title: "Home Studio Vocal & Podcast Mixing",
        mentorId: "m-devon",
        category: "Music & Craft",
        level: "Intermediate",
        durationMinutes: 60,
        creditCost: 3,
        description:
          "Clean room noise, dial in gentle compression, and hit consistent loudness targets.",
        slots: [
          { id: "SLT-113A", startAt: ts(16), bookedBy: null, bookingId: null },
          { id: "SLT-113B", startAt: ts(84), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-814", learnerId: "m-mateo", stars: 4, createdAt: ts(-65) },
        ],
      },
      {
        id: "OFF-114",
        title: "Japanese Pitch Accent & Travel Phrases",
        mentorId: "m-mateo",
        category: "Languages",
        level: "Intermediate",
        durationMinutes: 30,
        creditCost: 2,
        description:
          "Sharpen polite requests, shadowing drills, and natural listening cadence.",
        slots: [
          { id: "SLT-114A", startAt: ts(8), bookedBy: null, bookingId: null },
          { id: "SLT-114B", startAt: ts(49), bookedBy: null, bookingId: null },
        ],
        ratings: [
          { bookingId: "BK-815", learnerId: "m-priya", stars: 5, createdAt: ts(-85) },
        ],
      },
    ];

    const bookings = [
      {
        id: "BK-901",
        offerId: "OFF-103",
        slotId: "SLT-103A",
        learnerId: "m-maya",
        mentorId: "m-aarav",
        skillTitle: "Async Python & FastAPI Patterns",
        category: "Coding & Systems",
        startAt: ts(-48),
        endAt: ts(-48, 30),
        durationMinutes: 30,
        creditCost: 2,
        status: "Completed",
        createdAt: ts(-72),
        cancelledAt: null,
        completedAt: ts(-47),
        refundAmount: null,
        rating: null,
      },
      {
        id: "BK-902",
        offerId: "OFF-105",
        slotId: "SLT-105A",
        learnerId: "m-maya",
        mentorId: "m-mateo",
        skillTitle: "Conversational Spanish for Tech Teams",
        category: "Languages",
        startAt: ts(0, 45),
        endAt: ts(0, 75),
        durationMinutes: 30,
        creditCost: 3,
        status: "Booked",
        createdAt: ts(-10),
        cancelledAt: null,
        completedAt: null,
        refundAmount: null,
        rating: null,
      },
      {
        id: "BK-903",
        offerId: "OFF-104",
        slotId: "SLT-104A",
        learnerId: "m-maya",
        mentorId: "m-elena",
        skillTitle: "Applied RAG & Evaluation Pipelines",
        category: "Data & AI",
        startAt: ts(26),
        endAt: ts(27),
        durationMinutes: 60,
        creditCost: 4,
        status: "Booked",
        createdAt: ts(-6),
        cancelledAt: null,
        completedAt: null,
        refundAmount: null,
        rating: null,
      },
      {
        id: "BK-904",
        offerId: "OFF-102",
        slotId: "SLT-102A",
        learnerId: "m-chloe",
        mentorId: "m-maya",
        skillTitle: "CSS Grid & Responsive Layouts Lab",
        category: "Coding & Systems",
        startAt: ts(0, -40),
        endAt: ts(0, -10),
        durationMinutes: 30,
        creditCost: 2,
        status: "Booked",
        createdAt: ts(-20),
        cancelledAt: null,
        completedAt: null,
        refundAmount: null,
        rating: null,
      },
      {
        id: "BK-905",
        offerId: "OFF-101",
        slotId: "SLT-101B",
        learnerId: "m-devon",
        mentorId: "m-maya",
        skillTitle: "Accessible React & Component Tokens",
        category: "Design & UX",
        startAt: ts(28),
        endAt: ts(29),
        durationMinutes: 60,
        creditCost: 4,
        status: "Booked",
        createdAt: ts(-8),
        cancelledAt: null,
        completedAt: null,
        refundAmount: null,
        rating: null,
      },
      {
        id: "BK-906",
        offerId: "OFF-101",
        slotId: "SLT-101A",
        learnerId: "m-priya",
        mentorId: "m-maya",
        skillTitle: "Accessible React & Component Tokens",
        category: "Design & UX",
        startAt: ts(-72),
        endAt: ts(-71),
        durationMinutes: 60,
        creditCost: 4,
        status: "Completed",
        createdAt: ts(-96),
        cancelledAt: null,
        completedAt: ts(-70),
        refundAmount: null,
        rating: 5,
      },
      {
        id: "BK-907",
        offerId: "OFF-112",
        slotId: "SLT-112A",
        learnerId: "m-aarav",
        mentorId: "m-lucas",
        skillTitle: "Rust Ownership & Memory Mental Models",
        category: "Coding & Systems",
        startAt: ts(32),
        endAt: ts(33),
        durationMinutes: 60,
        creditCost: 5,
        status: "Booked",
        createdAt: ts(-5),
        cancelledAt: null,
        completedAt: null,
        refundAmount: null,
        rating: null,
      },
      {
        id: "BK-908",
        offerId: "OFF-108",
        slotId: "SLT-108A",
        learnerId: "m-elena",
        mentorId: "m-priya",
        skillTitle: "Technical RFC & Portfolio Critique",
        category: "Career & Writing",
        startAt: ts(-30),
        endAt: ts(-29),
        durationMinutes: 60,
        creditCost: 3,
        status: "Completed",
        createdAt: ts(-60),
        cancelledAt: null,
        completedAt: ts(-28),
        refundAmount: null,
        rating: 5,
      },
    ];

    let ledgerSeq = 4001;
    const sortedBookings = [...bookings].sort(
      (a, b) => parseIso(a.createdAt).getTime() - parseIso(b.createdAt).getTime()
    );
    for (const b of sortedBookings) {
      memberMap[b.learnerId].ledger.push({
        id: `LED-${ledgerSeq++}`,
        memberId: b.learnerId,
        type: "booking",
        date: b.createdAt,
        amount: -b.creditCost,
        relatedSession: `${b.id} · ${b.skillTitle}`,
      });
      if (b.status === "Completed") {
        memberMap[b.mentorId].ledger.push({
          id: `LED-${ledgerSeq++}`,
          memberId: b.mentorId,
          type: "earning",
          date: b.completedAt || b.startAt,
          amount: b.creditCost,
          relatedSession: `${b.id} · ${b.skillTitle}`,
        });
      }
    }

    return {
      activeMemberId: "m-maya",
      members,
      offers,
      bookings,
      sequences: {
        booking: 1001,
        offer: 115,
        ledger: 5001,
        slot: 9001,
      },
    };
  }

  function getMember(state, memberId) {
    const member = state.members.find((m) => m.id === memberId);
    if (!member) {
      throw new DomainError("member_not_found", `Unknown member: ${memberId}`);
    }
    return member;
  }

  function getOffer(state, offerId) {
    const offer = state.offers.find((o) => o.id === offerId);
    if (!offer) {
      throw new DomainError("offer_not_found", `Unknown skill offer: ${offerId}`);
    }
    return offer;
  }

  function getBooking(state, bookingId) {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      throw new DomainError("booking_not_found", `Unknown booking: ${bookingId}`);
    }
    return booking;
  }

  function nextId(state, key, prefix, existingSet) {
    let seq = state.sequences[key];
    let candidate = `${prefix}-${seq}`;
    seq += 1;
    while (existingSet && existingSet.has(candidate)) {
      candidate = `${prefix}-${seq}`;
      seq += 1;
    }
    state.sequences[key] = seq;
    return candidate;
  }

  function activeBookingsForLearner(state, learnerId) {
    return state.bookings.filter(
      (b) => b.learnerId === learnerId && b.status === "Booked"
    );
  }

  function filterOffers(state, { query = "", category = "All", level = "All", sortBy = "rating_desc", now } = {}) {
    const refNow = now ? parseIso(now) : new Date();
    const q = String(query || "").trim().toLowerCase();
    const memberById = Object.fromEntries(state.members.map((m) => [m.id, m]));

    const enriched = state.offers
      .filter((offer) => {
        const mentor = memberById[offer.mentorId];
        const mentorName = mentor ? mentor.name.toLowerCase() : "";
        if (q && !offer.title.toLowerCase().includes(q) && !mentorName.includes(q)) {
          return false;
        }
        if (category && category !== "All" && offer.category !== category) {
          return false;
        }
        if (level && level !== "All" && offer.level !== level) {
          return false;
        }
        return true;
      })
      .map((offer) => ({
        offer,
        mentor: memberById[offer.mentorId],
        metrics: computeOfferMetrics(offer, refNow),
      }));

    if (sortBy === "credit_asc") {
      enriched.sort(
        (a, b) =>
          a.offer.creditCost - b.offer.creditCost ||
          b.metrics.averageRating - a.metrics.averageRating ||
          a.offer.title.localeCompare(b.offer.title)
      );
    } else if (sortBy === "credit_desc") {
      enriched.sort(
        (a, b) =>
          b.offer.creditCost - a.offer.creditCost ||
          b.metrics.averageRating - a.metrics.averageRating ||
          a.offer.title.localeCompare(b.offer.title)
      );
    } else {
      enriched.sort(
        (a, b) =>
          b.metrics.averageRating - a.metrics.averageRating ||
          b.metrics.ratingCount - a.metrics.ratingCount ||
          Number(a.metrics.fullyBooked) - Number(b.metrics.fullyBooked) ||
          a.offer.creditCost - b.offer.creditCost
      );
    }
    return enriched;
  }

  function bookSession(state, learnerId, offerId, slotId, now) {
    const refNow = now ? parseIso(now) : new Date();
    const learner = getMember(state, learnerId);
    const offer = getOffer(state, offerId);
    const slot = (offer.slots || []).find((s) => s.id === slotId);
    if (!slot) {
      throw new DomainError("slot_not_found", `Slot ${slotId} not found on offer ${offerId}.`);
    }

    if (offer.mentorId === learnerId) {
      throw new DomainError("self_booking", "You cannot book your own skill offer.");
    }
    if (slot.bookedBy || slot.bookingId) {
      throw new DomainError("slot_taken", "This slot has already been booked by another learner.");
    }

    const slotStart = parseIso(slot.startAt);
    if (slotStart.getTime() <= refNow.getTime()) {
      throw new DomainError("slot_past", "Cannot book a slot that is in the past.");
    }

    const balance = computeWalletBalance(learner.ledger);
    if (balance < offer.creditCost) {
      throw new DomainError(
        "insufficient_credits",
        `Insufficient credits: need ${offer.creditCost}, available ${balance}.`
      );
    }

    const active = activeBookingsForLearner(state, learnerId);
    if (active.length >= MAX_ACTIVE_BOOKINGS) {
      throw new DomainError(
        "max_active_bookings",
        `Booking limit reached: you already have ${MAX_ACTIVE_BOOKINGS} active Booked sessions.`
      );
    }

    for (const existing of active) {
      if (slotsOverlap(slotStart, offer.durationMinutes, existing.startAt, existing.durationMinutes)) {
        throw new DomainError(
          "overlapping_slot",
          `Overlaps with your active booking ${existing.id} (${existing.skillTitle}).`
        );
      }
    }

    const bookingIds = new Set(state.bookings.map((b) => b.id));
    const bookingId = nextId(state, "booking", "BK", bookingIds);
    const nowIso = formatIso(refNow);
    const endIso = formatIso(new Date(slotStart.getTime() + offer.durationMinutes * 60000));

    const booking = {
      id: bookingId,
      offerId: offer.id,
      slotId: slot.id,
      learnerId: learner.id,
      mentorId: offer.mentorId,
      skillTitle: offer.title,
      category: offer.category,
      startAt: formatIso(slotStart),
      endAt: endIso,
      durationMinutes: offer.durationMinutes,
      creditCost: offer.creditCost,
      status: "Booked",
      createdAt: nowIso,
      cancelledAt: null,
      completedAt: null,
      refundAmount: null,
      rating: null,
    };

    slot.bookedBy = learner.id;
    slot.bookingId = bookingId;
    state.bookings.push(booking);
    learner.ledger.push({
      id: nextId(state, "ledger", "LED"),
      memberId: learner.id,
      type: "booking",
      date: nowIso,
      amount: -offer.creditCost,
      relatedSession: `${bookingId} · ${offer.title}`,
    });

    return booking;
  }

  function cancelBooking(state, memberId, bookingId, now) {
    const refNow = now ? parseIso(now) : new Date();
    const learner = getMember(state, memberId);
    const booking = getBooking(state, bookingId);

    if (booking.learnerId !== memberId) {
      throw new DomainError("forbidden", "Only the learner who booked this session can cancel it.");
    }
    if (booking.status !== "Booked") {
      throw new DomainError(
        "invalid_booking_status",
        `Only Booked sessions can be cancelled (current status: ${booking.status}).`
      );
    }

    const { amount: refundAmount, tier } = computeRefundAmount(
      booking.creditCost,
      booking.startAt,
      refNow
    );

    const offer = getOffer(state, booking.offerId);
    const slot = (offer.slots || []).find((s) => s.id === booking.slotId);
    if (slot) {
      slot.bookedBy = null;
      slot.bookingId = null;
    }

    const nowIso = formatIso(refNow);
    booking.status = "Cancelled";
    booking.cancelledAt = nowIso;
    booking.refundAmount = refundAmount;

    const tierLabel = tier === "full" ? "Full refund (>= 2h)" : "50% floor refund (< 2h)";
    learner.ledger.push({
      id: nextId(state, "ledger", "LED"),
      memberId: learner.id,
      type: "refund",
      date: nowIso,
      amount: refundAmount,
      relatedSession: `${booking.id} · ${tierLabel}`,
    });

    return { booking, refundAmount, policyTier: tier };
  }

  function rateBooking(state, memberId, bookingId, stars, now) {
    const refNow = now ? parseIso(now) : new Date();
    getMember(state, memberId);
    const booking = getBooking(state, bookingId);

    if (booking.learnerId !== memberId) {
      throw new DomainError("forbidden", "Only the learner who attended can rate this session.");
    }
    if (booking.status !== "Completed") {
      throw new DomainError(
        "invalid_booking_status",
        "You can only rate a session after it is marked Completed."
      );
    }
    if (booking.rating !== null && booking.rating !== undefined) {
      throw new DomainError("already_rated", "This completed session has already been rated.");
    }
    if (!Number.isInteger(stars) || stars < MIN_RATING || stars > MAX_RATING) {
      throw new DomainError(
        "invalid_rating",
        `Rating must be an integer between ${MIN_RATING} and ${MAX_RATING}.`
      );
    }

    const offer = getOffer(state, booking.offerId);
    booking.rating = stars;
    offer.ratings.push({
      bookingId: booking.id,
      learnerId: memberId,
      stars,
      createdAt: formatIso(refNow),
    });
    return offer;
  }

  function createOffer(
    state,
    mentorId,
    { title, category, level, durationMinutes, creditCost, slotStarts, description = "" },
    now
  ) {
    const refNow = now ? parseIso(now) : new Date();
    getMember(state, mentorId);

    const cleanTitle = String(title || "").trim();
    if (cleanTitle.length < 3) {
      throw new DomainError("invalid_title", "Offer title must be at least 3 characters.");
    }
    if (!ALLOWED_CATEGORIES.includes(category)) {
      throw new DomainError("invalid_category", "Select a valid category.");
    }
    if (!ALLOWED_LEVELS.includes(level)) {
      throw new DomainError("invalid_level", "Level must be Beginner, Intermediate, or Advanced.");
    }
    const dur = Number(durationMinutes);
    if (!Number.isInteger(dur) || !ALLOWED_DURATIONS.includes(dur)) {
      throw new DomainError("invalid_duration", "Duration must be 30 or 60 minutes.");
    }
    const cost = Number(creditCost);
    if (!Number.isInteger(cost) || cost < MIN_CREDIT_COST || cost > MAX_CREDIT_COST) {
      throw new DomainError(
        "invalid_credit_cost",
        `Credit cost must be an integer between ${MIN_CREDIT_COST} and ${MAX_CREDIT_COST}.`
      );
    }
    if (!Array.isArray(slotStarts) || slotStarts.length < 1) {
      throw new DomainError(
        "missing_slots",
        "Provide at least 1 future time slot within the next 7 days."
      );
    }

    const windowEndMs = refNow.getTime() + BOOKING_WINDOW_DAYS * 24 * 3600 * 1000;
    const seenIso = new Set();
    const parsedSlots = [];

    for (const raw of slotStarts) {
      const dt = parseIso(raw);
      if (dt.getTime() <= refNow.getTime()) {
        throw new DomainError("slot_past", "All new offer slots must be strictly in the future.");
      }
      if (dt.getTime() > windowEndMs) {
        throw new DomainError(
          "slot_out_of_window",
          `All slots must be within the next ${BOOKING_WINDOW_DAYS} days.`
        );
      }
      const iso = formatIso(dt);
      if (seenIso.has(iso)) {
        throw new DomainError("duplicate_slot", `Duplicate slot timestamp: ${iso}`);
      }
      seenIso.add(iso);
      parsedSlots.push(dt);
    }

    parsedSlots.sort((a, b) => a.getTime() - b.getTime());
    const slots = parsedSlots.map((dt) => ({
      id: nextId(state, "slot", "SLT"),
      startAt: formatIso(dt),
      bookedBy: null,
      bookingId: null,
    }));

    const offerIds = new Set(state.offers.map((o) => o.id));
    const offer = {
      id: nextId(state, "offer", "OFF", offerIds),
      title: cleanTitle,
      mentorId,
      category,
      level,
      durationMinutes: dur,
      creditCost: cost,
      description:
        String(description || "").trim() ||
        `Interactive ${dur}-minute ${level.toLowerCase()} mentoring session on ${cleanTitle}.`,
      slots,
      ratings: [],
    };
    state.offers.push(offer);
    return offer;
  }

  function completeBooking(state, mentorId, bookingId, now) {
    const refNow = now ? parseIso(now) : new Date();
    const mentor = getMember(state, mentorId);
    const booking = getBooking(state, bookingId);

    if (booking.mentorId !== mentorId) {
      throw new DomainError("forbidden", "Only the offer's mentor can mark this session Completed.");
    }
    if (booking.status !== "Booked") {
      throw new DomainError(
        "invalid_booking_status",
        `Cannot complete a session with status ${booking.status}.`
      );
    }
    if (refNow.getTime() < parseIso(booking.startAt).getTime()) {
      throw new DomainError(
        "before_start_time",
        "Cannot mark session Completed before its scheduled start time."
      );
    }

    const nowIso = formatIso(refNow);
    booking.status = "Completed";
    booking.completedAt = nowIso;
    mentor.ledger.push({
      id: nextId(state, "ledger", "LED"),
      memberId: mentor.id,
      type: "earning",
      date: nowIso,
      amount: booking.creditCost,
      relatedSession: `${booking.id} · ${booking.skillTitle}`,
    });
    return booking;
  }

  function getLeaderboard(state) {
    const rows = state.members.map((member) => {
      const mentorOffers = state.offers.filter((o) => o.mentorId === member.id);
      const allRatings = mentorOffers.flatMap((o) => o.ratings || []);
      const completed = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === "Completed"
      );
      const earnedCredits = member.ledger
        .filter((e) => e.type === "earning")
        .reduce((sum, e) => sum + e.amount, 0);
      const averageRating =
        allRatings.length > 0
          ? Math.round((allRatings.reduce((s, r) => s + r.stars, 0) / allRatings.length) * 100) /
            100
          : 0;
      return {
        memberId: member.id,
        name: member.name,
        role: member.role,
        avatarInitials: member.avatarInitials,
        offerCount: mentorOffers.length,
        completedSessions: completed.length,
        earnedCredits,
        ratingCount: allRatings.length,
        averageRating,
      };
    });

    rows.sort(
      (a, b) =>
        b.averageRating - a.averageRating ||
        b.completedSessions - a.completedSessions ||
        b.earnedCredits - a.earnedCredits ||
        a.name.localeCompare(b.name)
    );
    return rows;
  }

  function getRecommendations(state, memberId, now, limit = 4) {
    const refNow = now ? parseIso(now) : new Date();
    const member = getMember(state, memberId);
    const memberById = Object.fromEntries(state.members.map((m) => [m.id, m]));

    const categoryScores = {};
    for (const cat of member.favoriteCategories || []) {
      categoryScores[cat] = (categoryScores[cat] || 0) + 1;
    }
    for (const booking of state.bookings) {
      if (booking.learnerId === memberId && booking.status !== "Cancelled") {
        categoryScores[booking.category] = (categoryScores[booking.category] || 0) + 2;
      }
    }

    const candidates = state.offers
      .map((offer) => ({
        offer,
        mentor: memberById[offer.mentorId],
        metrics: computeOfferMetrics(offer, refNow),
        score: categoryScores[offer.category] || 0,
      }))
      .filter((item) => item.offer.mentorId !== memberId && !item.metrics.fullyBooked);

    candidates.sort(
      (a, b) =>
        b.score - a.score ||
        b.metrics.averageRating - a.metrics.averageRating ||
        b.metrics.ratingCount - a.metrics.ratingCount ||
        a.offer.creditCost - b.offer.creditCost ||
        a.offer.title.localeCompare(b.offer.title)
    );
    return candidates.slice(0, limit);
  }

  function csvEscape(value) {
    const str = String(value ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportLedgerCsv(state, memberId) {
    const member = getMember(state, memberId);
    const rows = [
      ["entry_id", "date", "type", "amount", "related_session", "running_balance"],
    ];
    const sorted = [...member.ledger].sort(
      (a, b) => parseIso(a.date).getTime() - parseIso(b.date).getTime() || a.id.localeCompare(b.id)
    );
    let running = INITIAL_CREDITS;
    for (const entry of sorted) {
      running += entry.amount;
      rows.push([
        entry.id,
        entry.date,
        entry.type,
        entry.amount,
        entry.relatedSession,
        running,
      ]);
    }
    return rows.map((row) => row.map(csvEscape).join(",")).join("\n") + "\n";
  }

  const SIMULATOR_PRESETS = [
    {
      id: "refund_ge_2h",
      title: ">= 2h Cancellation (100% Full Refund)",
      ruleSummary:
        "Cancelling a Booked session at least 2 hours before start returns 100% of credits and frees the slot.",
      expectedOutcome: "Allowed: full refund (+4 credits), slot reopened, ledger updated.",
    },
    {
      id: "refund_lt_2h",
      title: "< 2h Cancellation (50% Floor Refund)",
      ruleSummary:
        "Cancelling a 3-credit Booked session 45m before start refunds Math.floor(3 * 0.5) = 1 credit.",
      expectedOutcome: "Allowed: 1-credit refund (+1), slot reopened, ledger updated.",
    },
    {
      id: "booking_limit_3",
      title: "3 Active Booking Limit",
      ruleSummary:
        "A learner with 3 active Booked sessions cannot book a 4th until one completes or cancels.",
      expectedOutcome: "Blocked with max_active_bookings error.",
    },
    {
      id: "overlapping_slot",
      title: "Overlapping Time Slot Guard",
      ruleSummary:
        "Booking a slot whose [start, start + duration) overlaps an existing Booked session is rejected.",
      expectedOutcome: "Blocked with overlapping_slot error.",
    },
    {
      id: "past_slot",
      title: "Past Slot Guard",
      ruleSummary:
        "Booking a slot whose start time is in the past relative to real current time is rejected.",
      expectedOutcome: "Blocked with slot_past error.",
    },
    {
      id: "self_booking",
      title: "Self-Booking Guard",
      ruleSummary: "A member cannot book a slot on their own SkillOffer.",
      expectedOutcome: "Blocked with self_booking error.",
    },
  ];

  function runSimulationPreset(presetId, baseNow) {
    const preset = SIMULATOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) {
      throw new DomainError("unknown_preset", `Unknown simulator preset: ${presetId}`);
    }
    const now = baseNow ? parseIso(baseNow) : new Date();
    now.setUTCSeconds(0, 0);
    const state = buildDemoState(now);

    if (presetId === "refund_ge_2h") {
      const maya = getMember(state, "m-maya");
      const beforeBalance = computeWalletBalance(maya.ledger);
      const { booking, refundAmount, policyTier } = cancelBooking(state, "m-maya", "BK-903", now);
      return {
        ...preset,
        presetId,
        outcome: "ALLOWED",
        errorCode: null,
        beforeBalance,
        afterBalance: computeWalletBalance(maya.ledger),
        refundAmount,
        policyTier,
        message: `Cancelled ${booking.id} 26h before start -> refunded ${refundAmount} of ${booking.creditCost} credits (${policyTier}).`,
      };
    }

    if (presetId === "refund_lt_2h") {
      const maya = getMember(state, "m-maya");
      const beforeBalance = computeWalletBalance(maya.ledger);
      const { booking, refundAmount, policyTier } = cancelBooking(state, "m-maya", "BK-902", now);
      return {
        ...preset,
        presetId,
        outcome: "ALLOWED",
        errorCode: null,
        beforeBalance,
        afterBalance: computeWalletBalance(maya.ledger),
        refundAmount,
        policyTier,
        message: `Cancelled ${booking.id} 45m before start -> refunded ${refundAmount} of ${booking.creditCost} credits (50% floor).`,
      };
    }

    if (presetId === "booking_limit_3") {
      const maya = getMember(state, "m-maya");
      const beforeBalance = computeWalletBalance(maya.ledger);
      const third = bookSession(state, "m-maya", "OFF-107", "SLT-107A", now);
      const balanceAfter3 = computeWalletBalance(maya.ledger);
      try {
        bookSession(state, "m-maya", "OFF-111", "SLT-111A", now);
        throw new Error("Expected 4th booking to fail");
      } catch (err) {
        return {
          ...preset,
          presetId,
          outcome: "BLOCKED",
          errorCode: err.code,
          beforeBalance,
          afterBalance: balanceAfter3,
          activeBookingCount: activeBookingsForLearner(state, "m-maya").length,
          message: `Booked 3rd active session (${third.id}); 4th attempt blocked -> ${err.message}`,
        };
      }
    }

    if (presetId === "overlapping_slot") {
      const maya = getMember(state, "m-maya");
      const beforeBalance = computeWalletBalance(maya.ledger);
      const ovlSlot = {
        id: "SLT-SIM-OVL",
        startAt: formatIso(new Date(now.getTime() + 26.5 * 3600000)),
        bookedBy: null,
        bookingId: null,
      };
      getOffer(state, "OFF-106").slots.push(ovlSlot);
      try {
        bookSession(state, "m-maya", "OFF-106", ovlSlot.id, now);
        throw new Error("Expected overlapping booking to fail");
      } catch (err) {
        return {
          ...preset,
          presetId,
          outcome: "BLOCKED",
          errorCode: err.code,
          beforeBalance,
          afterBalance: computeWalletBalance(maya.ledger),
          message: `Attempted +26h30m slot overlapping BK-903 (+26h..+27h) -> ${err.message}`,
        };
      }
    }

    if (presetId === "past_slot") {
      const aarav = getMember(state, "m-aarav");
      const beforeBalance = computeWalletBalance(aarav.ledger);
      const pastSlot = {
        id: "SLT-SIM-PAST",
        startAt: formatIso(new Date(now.getTime() - 30 * 60000)),
        bookedBy: null,
        bookingId: null,
      };
      getOffer(state, "OFF-107").slots.push(pastSlot);
      try {
        bookSession(state, "m-aarav", "OFF-107", pastSlot.id, now);
        throw new Error("Expected past slot booking to fail");
      } catch (err) {
        return {
          ...preset,
          presetId,
          outcome: "BLOCKED",
          errorCode: err.code,
          beforeBalance,
          afterBalance: computeWalletBalance(aarav.ledger),
          message: `Attempted slot 30m in the past -> ${err.message}`,
        };
      }
    }

    // self_booking
    const maya = getMember(state, "m-maya");
    const beforeBalance = computeWalletBalance(maya.ledger);
    try {
      bookSession(state, "m-maya", "OFF-101", "SLT-101C", now);
      throw new Error("Expected self-booking to fail");
    } catch (err) {
      return {
        ...preset,
        presetId,
        outcome: "BLOCKED",
        errorCode: err.code,
        beforeBalance,
        afterBalance: computeWalletBalance(maya.ledger),
        message: `Maya attempted to book her own offer OFF-101 -> ${err.message}`,
      };
    }
  }

  return {
    INITIAL_CREDITS,
    MAX_ACTIVE_BOOKINGS,
    BOOKING_WINDOW_DAYS,
    ALLOWED_LEVELS,
    ALLOWED_DURATIONS,
    ALLOWED_CATEGORIES,
    STORAGE_KEY,
    DomainError,
    parseIso,
    formatIso,
    deepClone,
    computeWalletBalance,
    computeRefundAmount,
    slotsOverlap,
    computeOfferMetrics,
    buildDemoState,
    filterOffers,
    activeBookingsForLearner,
    bookSession,
    cancelBooking,
    rateBooking,
    createOffer,
    completeBooking,
    getLeaderboard,
    getRecommendations,
    exportLedgerCsv,
    SIMULATOR_PRESETS,
    runSimulationPreset,
  };
});
