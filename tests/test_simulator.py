"""Tests for all 6 SkillSwap Edge-Case & Refund Simulator Presets."""

from __future__ import annotations

from datetime import datetime, timezone

from peerlearning import PRESETS, list_simulation_presets, run_simulation_preset

FIXED_NOW = datetime(2026, 12, 15, 9, 0, tzinfo=timezone.utc)


def test_all_six_presets_are_registered():
    presets = list_simulation_presets()
    ids = {p["id"] for p in presets}
    assert ids == {
        "refund_ge_2h",
        "refund_lt_2h",
        "booking_limit_3",
        "overlapping_slot",
        "past_slot",
        "self_booking",
    }
    assert len(PRESETS) == 6


def test_run_each_simulation_preset():
    r_full = run_simulation_preset("refund_ge_2h", FIXED_NOW)
    assert r_full["outcome"] == "ALLOWED"
    assert r_full["refundAmount"] == 4
    assert r_full["afterBalance"] == r_full["beforeBalance"] + 4

    r_half = run_simulation_preset("refund_lt_2h", FIXED_NOW)
    assert r_half["outcome"] == "ALLOWED"
    assert r_half["refundAmount"] == 1
    assert r_half["afterBalance"] == r_half["beforeBalance"] + 1

    r_limit = run_simulation_preset("booking_limit_3", FIXED_NOW)
    assert r_limit["outcome"] == "BLOCKED"
    assert r_limit["errorCode"] == "max_active_bookings"
    assert r_limit["activeBookingCount"] == 3

    r_ovl = run_simulation_preset("overlapping_slot", FIXED_NOW)
    assert r_ovl["outcome"] == "BLOCKED"
    assert r_ovl["errorCode"] == "overlapping_slot"

    r_past = run_simulation_preset("past_slot", FIXED_NOW)
    assert r_past["outcome"] == "BLOCKED"
    assert r_past["errorCode"] == "slot_past"

    r_self = run_simulation_preset("self_booking", FIXED_NOW)
    assert r_self["outcome"] == "BLOCKED"
    assert r_self["errorCode"] == "self_booking"
