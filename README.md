# PeerLearning — SkillSwap Hackathon Challenge

**Roll Number:** `2601030086`  
**Theme:** Peer Skill Exchange & Time-Credit Platform (**SkillSwap**)  
**Access:** No sign-in required · Fictional sample data only · `localStorage` persistence

---

## Architecture

PeerLearning separates authoritative domain rules and unit testing in Python from a zero-build responsive static frontend:

```text
peerLearning/
├── index.html                  # Single-page entry point (SkillSwap · PeerLearning)
├── pyproject.toml              # Python project & pytest configuration
├── src/peerlearning/
│   ├── __init__.py             # Public package exports
│   ├── models.py               # Domain dataclasses, constants, ISO helpers, DomainError
│   ├── rules.py                # Credit/ledger math, 2h refund math, slot/overlap guards, Mentor Desk, CSV, leaderboard
│   ├── seed.py                 # 8 fictional members & 14 fictional skill offers
│   └── simulator.py            # 6 deterministic edge-case & refund simulator presets
├── tests/
│   ├── test_engine.py          # Core booking, wallet, refund, rating, mentor desk & analytics tests
│   ├── test_simulator.py       # All 6 edge-case simulator preset tests
│   └── test_js_parity.py       # Cross-checks Python engine vs web/engine.js via Node.js
└── web/
    ├── engine.js               # 1:1 JS mirror of src/peerlearning/ for static browser execution
    ├── app.js                  # View controller, localStorage state, CSV download, Feedback composer
    └── styles.css              # Responsive zero-overflow UI styles
```

### Enforced SkillSwap Rules

1. **Demo Member Switcher & Reset:** Switch between 8 fictional demo members without sign-in; Marketplace, Credit Wallet, My Sessions, and Mentor Desk update consistently. Includes **Reset Demo Data**.
2. **Skill Marketplace (`14` offers):** Shows title, mentor, category, level (`Beginner`, `Intermediate`, `Advanced`), duration (`30` or `60` min), credit cost (`1–5`), average rating, and open slots. Supports search (title/mentor), category & level filters, sorting (rating or credit cost), `Fully Booked` badges, and self-booking protection.
3. **Credit Wallet:** Starts every member at `10` credits and strictly preserves `balance === 10 + sum(ledger entries)` across `booking`, `refund`, and `earning` entries.
4. **Session Booking:** 1 learner per slot over the next 7 days, immediate credit deduction, ledger entry, and unique `BK-XXXX` ID. Blocks insufficient credits, taken/past slots, `3` active (`Booked`) booking limit, overlapping sessions, and self-booking.
5. **My Sessions:** Shows booking ID, skill, mentor, time, credits, and status (`Booked`, `Completed`, `Cancelled`). Allows cancellation only while `Booked` (`>= 2h` before start -> `100%` refund; `< 2h` -> `math.floor(cost * 0.5)`), freeing the slot and logging a refund entry. Allows one `1–5` star rating after `Completed`.
6. **Mentor Desk:** Create offers (with `>= 1` future slot within 7 days and strict input validation), inspect bookings sorted by start time, and mark `Booked` sessions `Completed` only after start time (crediting the mentor's wallet via an `earning` entry).
7. **4 "Wow" Features:** Edge-Case & Refund Simulator Presets (all 6 scenarios), Top Mentors Leaderboard, Category-Based Recommendations, and CSV Ledger Export.
8. **Dedicated Feedback View:** Accessible from its own navigation tab using `snehaakumari26@gmail.com` without repeating a footer across views.

---

## Running `pytest`

Create or use the local virtual environment and run the full test suite:

```bash
python3 -m venv .venv
.venv/bin/pip install pytest
.venv/bin/pytest -v
```

---

## Running Locally & Deploying a Public No-Login Link

### Local Preview
Serve the repository root with any static HTTP server:

```bash
python3 -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

### Public Static Deployment (GitHub Pages / Netlify / Vercel)
Because `index.html` and `web/` require zero backend secrets, zero build steps, and zero login:

1. **GitHub Pages:**
   - Ensure all work is on the single `main` branch (`git branch -M main`).
   - Push to GitHub and enable **Settings -> Pages -> Deploy from a branch (`main`, `/ (root)`)**.
2. **Netlify / Vercel:**
   - Connect the repository with build command empty and publish directory `.` (root).
