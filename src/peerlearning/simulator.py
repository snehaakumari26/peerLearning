"""Edge-case & refund simulation presets exercising real SkillSwap domain rules."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Callable, Optional

from .models import DomainError, Slot, format_iso, parse_iso
from .rules import SkillSwapEngine
from .seed import build_demo_engine


@dataclass(frozen=True)
class SimulationPreset:
    id: str
    title: str
    rule_summary: str
    expected_outcome: str


PRESETS: dict[str, SimulationPreset] = {
    "refund_ge_2h": SimulationPreset(
        id="refund_ge_2h",
        title=">= 2h Cancellation (100% Full Refund)",
        rule_summary="Cancelling a Booked session at least 2 hours before start returns 100% of credits and frees the slot.",
        expected_outcome="Allowed: full refund (+4 credits), slot reopened, ledger updated.",
    ),
    "refund_lt_2h": SimulationPreset(
        id="refund_lt_2h",
        title="< 2h Cancellation (50% Floor Refund)",
        rule_summary="Cancelling a 3-credit Booked session 45m before start refunds math.floor(3 * 0.5) = 1 credit.",
        expected_outcome="Allowed: 1-credit refund (+1), slot reopened, ledger updated.",
    ),
    "booking_limit_3": SimulationPreset(
        id="booking_limit_3",
        title="3 Active Booking Limit",
        rule_summary="A learner with 3 active Booked sessions cannot book a 4th until one completes or cancels.",
        expected_outcome="Blocked with max_active_bookings error.",
    ),
    "overlapping_slot": SimulationPreset(
        id="overlapping_slot",
        title="Overlapping Time Slot Guard",
        rule_summary="Booking a slot whose [start, start + duration) overlaps an existing Booked session is rejected.",
        expected_outcome="Blocked with overlapping_slot error.",
    ),
    "past_slot": SimulationPreset(
        id="past_slot",
        title="Past Slot Guard",
        rule_summary="Booking a slot whose start time is in the past relative to real current time is rejected.",
        expected_outcome="Blocked with slot_past error.",
    ),
    "self_booking": SimulationPreset(
        id="self_booking",
        title="Self-Booking Guard",
        rule_summary="A member cannot book a slot on their own SkillOffer.",
        expected_outcome="Blocked with self_booking error.",
    ),
}


def list_simulation_presets() -> list[dict]:
    return [
        {
            "id": p.id,
            "title": p.title,
            "ruleSummary": p.rule_summary,
            "expectedOutcome": p.expected_outcome,
        }
        for p in PRESETS.values()
    ]


def run_simulation_preset(
    preset_id: str,
    base_now: Optional[str | datetime] = None,
) -> dict:
    """Execute one of the 6 required SkillSwap edge-case simulator presets."""
    if preset_id not in PRESETS:
        raise DomainError("unknown_preset", f"Unknown simulator preset: {preset_id}")

    now = parse_iso(base_now) if base_now is not None else datetime.now(timezone.utc)
    now = now.replace(second=0, microsecond=0)
    engine = build_demo_engine(now)
    preset = PRESETS[preset_id]

    runners: dict[str, Callable[[SkillSwapEngine, datetime], dict]] = {
        "refund_ge_2h": _sim_refund_ge_2h,
        "refund_lt_2h": _sim_refund_lt_2h,
        "booking_limit_3": _sim_booking_limit_3,
        "overlapping_slot": _sim_overlapping_slot,
        "past_slot": _sim_past_slot,
        "self_booking": _sim_self_booking,
    }
    outcome = runners[preset_id](engine, now)
    return {
        "presetId": preset.id,
        "title": preset.title,
        "ruleSummary": preset.rule_summary,
        "expectedOutcome": preset.expected_outcome,
        **outcome,
    }


def _sim_refund_ge_2h(engine: SkillSwapEngine, now: datetime) -> dict:
    member = engine.get_member("m-maya")
    before_balance = member.balance
    # BK-903 is 4 credits, starts in +26h (>= 2h)
    booking, refund_amount, tier = engine.cancel_booking("m-maya", "BK-903", now=now)
    after_balance = member.balance
    return {
        "outcome": "ALLOWED",
        "errorCode": None,
        "message": f"Cancelled {booking.id} 26h before start -> refunded {refund_amount} of {booking.credit_cost} credits ({tier}).",
        "beforeBalance": before_balance,
        "afterBalance": after_balance,
        "refundAmount": refund_amount,
        "policyTier": tier,
        "slotFreed": True,
    }


def _sim_refund_lt_2h(engine: SkillSwapEngine, now: datetime) -> dict:
    member = engine.get_member("m-maya")
    before_balance = member.balance
    # BK-902 is 3 credits, starts in +45m (< 2h) -> math.floor(3 * 0.5) = 1
    booking, refund_amount, tier = engine.cancel_booking("m-maya", "BK-902", now=now)
    after_balance = member.balance
    return {
        "outcome": "ALLOWED",
        "errorCode": None,
        "message": f"Cancelled {booking.id} 45m before start -> refunded {refund_amount} of {booking.credit_cost} credits (50% floor).",
        "beforeBalance": before_balance,
        "afterBalance": after_balance,
        "refundAmount": refund_amount,
        "policyTier": tier,
        "slotFreed": True,
    }


def _sim_booking_limit_3(engine: SkillSwapEngine, now: datetime) -> dict:
    member = engine.get_member("m-maya")
    before_balance = member.balance
    # Maya starts with 2 active bookings (BK-902, BK-903) and 5 credits; book a 3rd first (1 credit)
    third = engine.book_session("m-maya", "OFF-107", "SLT-107A", now=now)
    balance_after_3 = member.balance
    try:
        # Attempt 4th active booking
        engine.book_session("m-maya", "OFF-111", "SLT-111A", now=now)
        raise AssertionError("Expected 4th active booking to be blocked")
    except DomainError as exc:
        return {
            "outcome": "BLOCKED",
            "errorCode": exc.code,
            "message": f"Booked 3rd active session ({third.id}); 4th attempt blocked -> {exc.message}",
            "beforeBalance": before_balance,
            "afterBalance": balance_after_3,
            "activeBookingCount": len(engine.active_bookings_for_learner("m-maya")),
        }


def _sim_overlapping_slot(engine: SkillSwapEngine, now: datetime) -> dict:
    member = engine.get_member("m-maya")
    before_balance = member.balance
    # Maya has BK-903 on OFF-104 from +26h to +27h. Add an overlapping slot at +26h30m on OFF-106.
    overlap_slot_id = "SLT-SIM-OVL"
    engine.get_offer("OFF-106").slots.append(
        Slot(id=overlap_slot_id, start_at=format_iso(now + timedelta(hours=26, minutes=30)))
    )
    try:
        engine.book_session("m-maya", "OFF-106", overlap_slot_id, now=now)
        raise AssertionError("Expected overlapping slot booking to be blocked")
    except DomainError as exc:
        return {
            "outcome": "BLOCKED",
            "errorCode": exc.code,
            "message": f"Attempted +26h30m slot overlapping BK-903 (+26h..+27h) -> {exc.message}",
            "beforeBalance": before_balance,
            "afterBalance": member.balance,
        }


def _sim_past_slot(engine: SkillSwapEngine, now: datetime) -> dict:
    member = engine.get_member("m-aarav")
    before_balance = member.balance
    past_slot_id = "SLT-SIM-PAST"
    engine.get_offer("OFF-107").slots.append(
        Slot(id=past_slot_id, start_at=format_iso(now - timedelta(minutes=30)))
    )
    try:
        engine.book_session("m-aarav", "OFF-107", past_slot_id, now=now)
        raise AssertionError("Expected past slot booking to be blocked")
    except DomainError as exc:
        return {
            "outcome": "BLOCKED",
            "errorCode": exc.code,
            "message": f"Attempted slot 30m in the past -> {exc.message}",
            "beforeBalance": before_balance,
            "afterBalance": member.balance,
        }


def _sim_self_booking(engine: SkillSwapEngine, now: datetime) -> dict:
    member = engine.get_member("m-maya")
    before_balance = member.balance
    try:
        # OFF-101 belongs to m-maya; SLT-101C is an open slot
        engine.book_session("m-maya", "OFF-101", "SLT-101C", now=now)
        raise AssertionError("Expected self-booking to be blocked")
    except DomainError as exc:
        return {
            "outcome": "BLOCKED",
            "errorCode": exc.code,
            "message": f"Maya attempted to book her own offer OFF-101 -> {exc.message}",
            "beforeBalance": before_balance,
            "afterBalance": member.balance,
        }
