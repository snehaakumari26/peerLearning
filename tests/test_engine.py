"""Core domain unit tests for PeerLearning (SkillSwap)."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timedelta, timezone

import pytest

from peerlearning import (
    INITIAL_CREDITS,
    DomainError,
    Slot,
    build_demo_engine,
    compute_refund_amount,
    compute_wallet_balance,
    format_iso,
    slots_overlap,
)


FIXED_NOW = datetime(2026, 12, 15, 9, 0, tzinfo=timezone.utc)


def test_seed_has_at_least_12_offers_and_wallet_invariant_holds():
    engine = build_demo_engine(FIXED_NOW)
    assert len(engine.offers) >= 12
    assert len(engine.members) >= 6

    for member in engine.members.values():
        assert member.balance == compute_wallet_balance(member.ledger)
        assert member.balance == INITIAL_CREDITS + sum(e.amount for e in member.ledger)

    # OFF-112 is intentionally fully booked out of the box
    assert engine.get_offer("OFF-112").is_fully_booked(FIXED_NOW) is True


def test_marketplace_search_filter_and_sort():
    engine = build_demo_engine(FIXED_NOW)

    # Combined search by title/mentor + category + level
    filtered = engine.filter_offers(
        query="maya",
        category="Design & UX",
        level="Intermediate",
        sort_by="credit_asc",
        now=FIXED_NOW,
    )
    assert [o.id for o in filtered] == ["OFF-101"]

    by_cost_asc = engine.filter_offers(sort_by="credit_asc", now=FIXED_NOW)
    costs = [o.credit_cost for o in by_cost_asc]
    assert costs == sorted(costs)

    by_rating_desc = engine.filter_offers(sort_by="rating_desc", now=FIXED_NOW)
    ratings = [o.average_rating for o in by_rating_desc]
    assert ratings == sorted(ratings, reverse=True)


def test_booking_deducts_credits_logs_ledger_and_updates_slot():
    engine = build_demo_engine(FIXED_NOW)
    aarav = engine.get_member("m-aarav")
    before = aarav.balance

    booking = engine.book_session("m-aarav", "OFF-107", "SLT-107A", now=FIXED_NOW)
    assert booking.id.startswith("BK-")
    assert booking.status == "Booked"
    assert aarav.balance == before - 1
    assert aarav.balance == INITIAL_CREDITS + sum(e.amount for e in aarav.ledger)
    assert aarav.ledger[-1].entry_type == "booking"
    assert aarav.ledger[-1].amount == -1
    assert any(s.id == "SLT-107A" and s.booked_by == "m-aarav" for s in engine.get_offer("OFF-107").slots)


def test_booking_guards_all_five_rules():
    engine = build_demo_engine(FIXED_NOW)

    # (e) Self-booking blocked
    with pytest.raises(DomainError) as exc_self:
        engine.book_session("m-maya", "OFF-101", "SLT-101C", now=FIXED_NOW)
    assert exc_self.value.code == "self_booking"

    # (b) Slot already taken blocked
    with pytest.raises(DomainError) as exc_taken:
        engine.book_session("m-chloe", "OFF-112", "SLT-112A", now=FIXED_NOW)
    assert exc_taken.value.code == "slot_taken"

    # (b) Past slot blocked
    past_slot = Slot(id="SLT-PAST", start_at=format_iso(FIXED_NOW - timedelta(minutes=1)))
    engine.get_offer("OFF-107").slots.append(past_slot)
    with pytest.raises(DomainError) as exc_past:
        engine.book_session("m-aarav", "OFF-107", "SLT-PAST", now=FIXED_NOW)
    assert exc_past.value.code == "slot_past"

    # (d) Overlapping slot blocked
    ovl_slot = Slot(id="SLT-OVL", start_at=format_iso(FIXED_NOW + timedelta(hours=26, minutes=30)))
    engine.get_offer("OFF-106").slots.append(ovl_slot)
    with pytest.raises(DomainError) as exc_ovl:
        engine.book_session("m-maya", "OFF-106", "SLT-OVL", now=FIXED_NOW)
    assert exc_ovl.value.code == "overlapping_slot"

    # Adjacent non-overlapping slot is allowed (BK-903 ends at +27h, so +27h is fine)
    adj_slot = Slot(id="SLT-ADJ", start_at=format_iso(FIXED_NOW + timedelta(hours=27)))
    engine.get_offer("OFF-107").slots.append(adj_slot)
    third = engine.book_session("m-maya", "OFF-107", "SLT-ADJ", now=FIXED_NOW)
    assert third.status == "Booked"

    # (c) 3 active booking limit blocked on 4th
    with pytest.raises(DomainError) as exc_limit:
        engine.book_session("m-maya", "OFF-111", "SLT-111A", now=FIXED_NOW)
    assert exc_limit.value.code == "max_active_bookings"

    # (a) Insufficient credits blocked (Priya has 9 credits: 10 - 4 + 3 = 9; spend 5 + 4? Let's test 5+5)
    # Book 5-credit OFF-109 twice -> second attempt blocked for insufficient credits
    engine.book_session("m-priya", "OFF-109", "SLT-109A", now=FIXED_NOW)
    assert engine.get_member("m-priya").balance == 4
    with pytest.raises(DomainError) as exc_credits:
        engine.book_session("m-priya", "OFF-109", "SLT-109B", now=FIXED_NOW)
    assert exc_credits.value.code == "insufficient_credits"


def test_refund_math_two_hour_boundary_and_floor():
    start = FIXED_NOW + timedelta(hours=2)
    assert compute_refund_amount(3, start, FIXED_NOW) == (3, "full")
    assert compute_refund_amount(5, start, FIXED_NOW + timedelta(seconds=1)) == (2, "half_floor")
    assert compute_refund_amount(1, start, FIXED_NOW + timedelta(minutes=30)) == (0, "half_floor")


def test_cancel_booking_frees_slot_and_logs_refund():
    engine = build_demo_engine(FIXED_NOW)
    maya = engine.get_member("m-maya")
    before = maya.balance

    # BK-902 starts in +45m (< 2h), cost 3 -> floor(1.5) = 1
    booking, refund, tier = engine.cancel_booking("m-maya", "BK-902", now=FIXED_NOW)
    assert booking.status == "Cancelled"
    assert refund == 1
    assert tier == "half_floor"
    assert maya.balance == before + 1
    assert maya.ledger[-1].entry_type == "refund"
    assert maya.ledger[-1].amount == 1
    # Slot SLT-105A is freed and open again
    slot = next(s for s in engine.get_offer("OFF-105").slots if s.id == "SLT-105A")
    assert slot.is_booked is False

    # Cannot cancel twice
    with pytest.raises(DomainError) as exc_twice:
        engine.cancel_booking("m-maya", "BK-902", now=FIXED_NOW)
    assert exc_twice.value.code == "invalid_booking_status"


def test_rating_completed_session_recalculates_average():
    engine = build_demo_engine(FIXED_NOW)
    offer = engine.get_offer("OFF-103")
    assert offer.average_rating == 5.0

    # BK-901 is Completed and unrated
    updated = engine.rate_booking("m-maya", "BK-901", 3, now=FIXED_NOW)
    assert updated.rating_count == 2
    assert updated.average_rating == 4.0

    # Cannot rate a second time
    with pytest.raises(DomainError) as exc_dup:
        engine.rate_booking("m-maya", "BK-901", 5, now=FIXED_NOW)
    assert exc_dup.value.code == "already_rated"

    # Cannot rate a Booked session
    with pytest.raises(DomainError) as exc_booked:
        engine.rate_booking("m-maya", "BK-903", 5, now=FIXED_NOW)
    assert exc_booked.value.code == "invalid_booking_status"


def test_mentor_desk_create_offer_and_completion_rules():
    engine = build_demo_engine(FIXED_NOW)

    # Reject invalid offer inputs
    with pytest.raises(DomainError):
        engine.create_offer("m-maya", "  ", "Coding & Systems", "Beginner", 30, 2, [FIXED_NOW + timedelta(hours=5)], now=FIXED_NOW)
    with pytest.raises(DomainError):
        engine.create_offer("m-maya", "Valid Title", "Coding & Systems", "Beginner", 45, 2, [FIXED_NOW + timedelta(hours=5)], now=FIXED_NOW)
    with pytest.raises(DomainError):
        engine.create_offer("m-maya", "Valid Title", "Coding & Systems", "Beginner", 30, 6, [FIXED_NOW + timedelta(hours=5)], now=FIXED_NOW)
    with pytest.raises(DomainError):
        engine.create_offer("m-maya", "Valid Title", "Coding & Systems", "Beginner", 30, 2, [], now=FIXED_NOW)
    with pytest.raises(DomainError):
        engine.create_offer("m-maya", "Valid Title", "Coding & Systems", "Beginner", 30, 2, [FIXED_NOW - timedelta(minutes=5)], now=FIXED_NOW)
    with pytest.raises(DomainError):
        engine.create_offer("m-maya", "Valid Title", "Coding & Systems", "Beginner", 30, 2, [FIXED_NOW + timedelta(days=8)], now=FIXED_NOW)

    created = engine.create_offer(
        "m-maya",
        "Design Tokens Workshop",
        "Design & UX",
        "Intermediate",
        30,
        3,
        [FIXED_NOW + timedelta(days=2), FIXED_NOW + timedelta(days=1)],
        now=FIXED_NOW,
    )
    assert created.id in engine.offers
    assert len(created.slots) == 2

    # Mentor bookings sorted by start time ascending
    mentor_bookings = engine.get_mentor_bookings("m-maya")
    starts = [b.start_at for b in mentor_bookings]
    assert starts == sorted(starts)

    # Cannot complete BK-905 before start time (+28h)
    with pytest.raises(DomainError) as exc_early:
        engine.complete_booking("m-maya", "BK-905", now=FIXED_NOW)
    assert exc_early.value.code == "before_start_time"

    # Can complete BK-904 after start time (-40m) -> credits mentor wallet
    maya = engine.get_member("m-maya")
    before = maya.balance
    completed = engine.complete_booking("m-maya", "BK-904", now=FIXED_NOW)
    assert completed.status == "Completed"
    assert maya.balance == before + 2
    assert maya.ledger[-1].entry_type == "earning"
    assert maya.ledger[-1].amount == 2

    # Cannot complete a Cancelled booking
    engine.cancel_booking("m-devon", "BK-905", now=FIXED_NOW)
    with pytest.raises(DomainError) as exc_cancelled:
        engine.complete_booking("m-maya", "BK-905", now=FIXED_NOW + timedelta(hours=30))
    assert exc_cancelled.value.code == "invalid_booking_status"


def test_wow_features_leaderboard_recommendations_csv():
    engine = build_demo_engine(FIXED_NOW)

    board = engine.get_leaderboard()
    assert len(board) == len(engine.members)
    assert board[0]["averageRating"] >= board[-1]["averageRating"]

    recs = engine.get_recommendations("m-maya", now=FIXED_NOW, limit=4)
    assert len(recs) <= 4
    assert all(r.mentor_id != "m-maya" for r in recs)
    assert all(not r.is_fully_booked(FIXED_NOW) for r in recs)

    csv_text = engine.export_ledger_csv("m-maya")
    rows = list(csv.reader(io.StringIO(csv_text)))
    assert rows[0] == ["entry_id", "date", "type", "amount", "related_session", "running_balance"]
    assert int(rows[-1][-1]) == engine.get_member("m-maya").balance


def test_overlap_helper_strict_intervals():
    t0 = FIXED_NOW
    # 09:00-09:30 vs 09:30-10:00 -> False
    assert slots_overlap(t0, 30, t0 + timedelta(minutes=30), 30) is False
    # 09:00-10:00 vs 09:30-10:00 -> True
    assert slots_overlap(t0, 60, t0 + timedelta(minutes=30), 30) is True
