"""Core SkillSwap domain engine, credit/ledger math, refund math, and wow analytics."""

from __future__ import annotations

import copy
import csv
import io
import math
from datetime import datetime, timedelta, timezone
from typing import Iterable, Optional

from .models import (
    ALLOWED_CATEGORIES,
    ALLOWED_DURATIONS,
    ALLOWED_LEVELS,
    BOOKING_WINDOW_DAYS,
    INITIAL_CREDITS,
    MAX_ACTIVE_BOOKINGS,
    MAX_CREDIT_COST,
    MAX_RATING,
    MIN_CREDIT_COST,
    MIN_RATING,
    REFUND_FULL_THRESHOLD_SECONDS,
    Booking,
    DomainError,
    LedgerEntry,
    Member,
    RatingRecord,
    SkillOffer,
    Slot,
    format_iso,
    parse_iso,
)


def compute_wallet_balance(ledger: Iterable[LedgerEntry]) -> int:
    """Return wallet balance strictly as INITIAL_CREDITS (10) + sum(ledger entries)."""
    return INITIAL_CREDITS + sum(entry.amount for entry in ledger)


def compute_refund_amount(
    credit_cost: int,
    start_at: str | datetime,
    cancel_at: str | datetime,
) -> tuple[int, str]:
    """Compute cancellation refund amount and policy tier.

    - >= 2 hours (7200s) before start: full refund (`credit_cost`)
    - < 2 hours before start: 50% refund rounded down (`math.floor(credit_cost * 0.5)`)
    """
    start_dt = parse_iso(start_at)
    cancel_dt = parse_iso(cancel_at)
    seconds_until_start = (start_dt - cancel_dt).total_seconds()
    if seconds_until_start >= REFUND_FULL_THRESHOLD_SECONDS:
        return credit_cost, "full"
    return math.floor(credit_cost * 0.5), "half_floor"


def slots_overlap(
    start_a: str | datetime,
    duration_a: int,
    start_b: str | datetime,
    duration_b: int,
) -> bool:
    """Return True when two [start, start + duration) intervals overlap strictly."""
    a_start = parse_iso(start_a)
    a_end = a_start + timedelta(minutes=duration_a)
    b_start = parse_iso(start_b)
    b_end = b_start + timedelta(minutes=duration_b)
    return a_start < b_end and b_start < a_end


class SkillSwapEngine:
    """Stateful in-memory domain engine enforcing all SkillSwap PeerLearning rules."""

    def __init__(
        self,
        members: list[Member],
        offers: list[SkillOffer],
        bookings: Optional[list[Booking]] = None,
        next_booking_seq: int = 1001,
        next_offer_seq: int = 115,
        next_ledger_seq: int = 5001,
        next_slot_seq: int = 9001,
    ) -> None:
        self.members: dict[str, Member] = {m.id: m for m in members}
        self.offers: dict[str, SkillOffer] = {o.id: o for o in offers}
        self.bookings: dict[str, Booking] = {b.id: b for b in (bookings or [])}
        self.next_booking_seq = next_booking_seq
        self.next_offer_seq = next_offer_seq
        self.next_ledger_seq = next_ledger_seq
        self.next_slot_seq = next_slot_seq

    def clone(self) -> "SkillSwapEngine":
        """Return a deep copy of the engine for isolated simulations."""
        return copy.deepcopy(self)

    @staticmethod
    def _now(now: Optional[str | datetime]) -> datetime:
        if now is None:
            return datetime.now(timezone.utc)
        return parse_iso(now)

    def get_member(self, member_id: str) -> Member:
        member = self.members.get(member_id)
        if member is None:
            raise DomainError("member_not_found", f"Unknown member: {member_id}")
        return member

    def get_offer(self, offer_id: str) -> SkillOffer:
        offer = self.offers.get(offer_id)
        if offer is None:
            raise DomainError("offer_not_found", f"Unknown skill offer: {offer_id}")
        return offer

    def get_booking(self, booking_id: str) -> Booking:
        booking = self.bookings.get(booking_id)
        if booking is None:
            raise DomainError("booking_not_found", f"Unknown booking: {booking_id}")
        return booking

    def _next_booking_id(self) -> str:
        bid = f"BK-{self.next_booking_seq}"
        self.next_booking_seq += 1
        while bid in self.bookings:
            bid = f"BK-{self.next_booking_seq}"
            self.next_booking_seq += 1
        return bid

    def _next_ledger_id(self) -> str:
        lid = f"LED-{self.next_ledger_seq}"
        self.next_ledger_seq += 1
        return lid

    def _next_offer_id(self) -> str:
        oid = f"OFF-{self.next_offer_seq}"
        self.next_offer_seq += 1
        while oid in self.offers:
            oid = f"OFF-{self.next_offer_seq}"
            self.next_offer_seq += 1
        return oid

    def _next_slot_id(self) -> str:
        sid = f"SLT-{self.next_slot_seq}"
        self.next_slot_seq += 1
        return sid

    def active_bookings_for_learner(self, learner_id: str) -> list[Booking]:
        return [
            b
            for b in self.bookings.values()
            if b.learner_id == learner_id and b.status == "Booked"
        ]

    def get_member_sessions(self, member_id: str) -> list[Booking]:
        """Return learner bookings for a member sorted by start time descending."""
        self.get_member(member_id)
        sessions = [b for b in self.bookings.values() if b.learner_id == member_id]
        return sorted(sessions, key=lambda b: parse_iso(b.start_at), reverse=True)

    def get_mentor_bookings(self, mentor_id: str) -> list[Booking]:
        """Return bookings on the mentor's offers sorted by start time ascending."""
        self.get_member(mentor_id)
        sessions = [b for b in self.bookings.values() if b.mentor_id == mentor_id]
        return sorted(sessions, key=lambda b: parse_iso(b.start_at))

    def filter_offers(
        self,
        query: str = "",
        category: str = "All",
        level: str = "All",
        sort_by: str = "rating_desc",
        now: Optional[str | datetime] = None,
    ) -> list[SkillOffer]:
        """Search, filter, and sort marketplace offers."""
        q = query.strip().lower()
        results: list[SkillOffer] = []
        for offer in self.offers.values():
            mentor = self.members.get(offer.mentor_id)
            mentor_name = mentor.name.lower() if mentor else ""
            if q and q not in offer.title.lower() and q not in mentor_name:
                continue
            if category and category != "All" and offer.category != category:
                continue
            if level and level != "All" and offer.level != level:
                continue
            results.append(offer)

        ref_now = self._now(now)
        if sort_by == "credit_asc":
            results.sort(key=lambda o: (o.credit_cost, -o.average_rating, o.title.lower()))
        elif sort_by == "credit_desc":
            results.sort(key=lambda o: (-o.credit_cost, -o.average_rating, o.title.lower()))
        elif sort_by == "rating_desc":
            results.sort(
                key=lambda o: (
                    -o.average_rating,
                    -o.rating_count,
                    o.is_fully_booked(ref_now),
                    o.credit_cost,
                )
            )
        else:
            raise DomainError("invalid_sort", f"Unsupported sort option: {sort_by}")
        return results

    def book_session(
        self,
        learner_id: str,
        offer_id: str,
        slot_id: str,
        now: Optional[str | datetime] = None,
    ) -> Booking:
        """Book a single learner slot enforcing all 5 SkillSwap booking guards."""
        ref_now = self._now(now)
        learner = self.get_member(learner_id)
        offer = self.get_offer(offer_id)

        slot = next((s for s in offer.slots if s.id == slot_id), None)
        if slot is None:
            raise DomainError("slot_not_found", f"Slot {slot_id} not found on offer {offer_id}.")

        # (e) Self-booking check
        if offer.mentor_id == learner_id:
            raise DomainError("self_booking", "You cannot book your own skill offer.")

        # (b) Slot taken or in the past relative to real current time
        if slot.is_booked:
            raise DomainError("slot_taken", "This slot has already been booked by another learner.")
        slot_start = parse_iso(slot.start_at)
        if slot_start <= ref_now:
            raise DomainError("slot_past", "Cannot book a slot that is in the past.")

        # (a) Insufficient credits
        if learner.balance < offer.credit_cost:
            raise DomainError(
                "insufficient_credits",
                f"Insufficient credits: need {offer.credit_cost}, available {learner.balance}.",
            )

        # (c) Max 3 active (Booked) bookings
        active_bookings = self.active_bookings_for_learner(learner_id)
        if len(active_bookings) >= MAX_ACTIVE_BOOKINGS:
            raise DomainError(
                "max_active_bookings",
                f"Booking limit reached: you already have {MAX_ACTIVE_BOOKINGS} active Booked sessions.",
            )

        # (d) Overlapping session at the same time
        for existing in active_bookings:
            if slots_overlap(
                slot_start,
                offer.duration_minutes,
                existing.start_at,
                existing.duration_minutes,
            ):
                raise DomainError(
                    "overlapping_slot",
                    f"Overlaps with your active booking {existing.id} ({existing.skill_title}).",
                )

        booking_id = self._next_booking_id()
        end_at = format_iso(slot_start + timedelta(minutes=offer.duration_minutes))
        now_iso = format_iso(ref_now)

        booking = Booking(
            id=booking_id,
            offer_id=offer.id,
            slot_id=slot.id,
            learner_id=learner.id,
            mentor_id=offer.mentor_id,
            skill_title=offer.title,
            category=offer.category,
            start_at=format_iso(slot_start),
            end_at=end_at,
            duration_minutes=offer.duration_minutes,
            credit_cost=offer.credit_cost,
            status="Booked",
            created_at=now_iso,
        )

        slot.booked_by = learner.id
        slot.booking_id = booking_id
        self.bookings[booking_id] = booking

        learner.ledger.append(
            LedgerEntry(
                id=self._next_ledger_id(),
                member_id=learner.id,
                entry_type="booking",
                date=now_iso,
                amount=-offer.credit_cost,
                related_session=f"{booking_id} · {offer.title}",
            )
        )
        return booking

    def cancel_booking(
        self,
        member_id: str,
        booking_id: str,
        now: Optional[str | datetime] = None,
    ) -> tuple[Booking, int, str]:
        """Cancel a Booked session, apply 2-hour refund math, free slot, and log refund."""
        ref_now = self._now(now)
        learner = self.get_member(member_id)
        booking = self.get_booking(booking_id)

        if booking.learner_id != member_id:
            raise DomainError("forbidden", "Only the learner who booked this session can cancel it.")
        if booking.status != "Booked":
            raise DomainError(
                "invalid_booking_status",
                f"Only Booked sessions can be cancelled (current status: {booking.status}).",
            )

        refund_amount, policy_tier = compute_refund_amount(
            booking.credit_cost,
            booking.start_at,
            ref_now,
        )

        offer = self.get_offer(booking.offer_id)
        slot = next((s for s in offer.slots if s.id == booking.slot_id), None)
        if slot is not None:
            slot.booked_by = None
            slot.booking_id = None

        now_iso = format_iso(ref_now)
        booking.status = "Cancelled"
        booking.cancelled_at = now_iso
        booking.refund_amount = refund_amount

        tier_label = "Full refund (>= 2h)" if policy_tier == "full" else "50% floor refund (< 2h)"
        learner.ledger.append(
            LedgerEntry(
                id=self._next_ledger_id(),
                member_id=learner.id,
                entry_type="refund",
                date=now_iso,
                amount=refund_amount,
                related_session=f"{booking.id} · {tier_label}",
            )
        )
        return booking, refund_amount, policy_tier

    def rate_booking(
        self,
        member_id: str,
        booking_id: str,
        stars: int,
        now: Optional[str | datetime] = None,
    ) -> SkillOffer:
        """Allow one 1-5 rating on a Completed booking and recalculate offer average."""
        ref_now = self._now(now)
        self.get_member(member_id)
        booking = self.get_booking(booking_id)

        if booking.learner_id != member_id:
            raise DomainError("forbidden", "Only the learner who attended can rate this session.")
        if booking.status != "Completed":
            raise DomainError(
                "invalid_booking_status",
                "You can only rate a session after it is marked Completed.",
            )
        if booking.rating is not None:
            raise DomainError("already_rated", "This completed session has already been rated.")
        if isinstance(stars, bool) or not isinstance(stars, int) or not (MIN_RATING <= stars <= MAX_RATING):
            raise DomainError("invalid_rating", f"Rating must be an integer between {MIN_RATING} and {MAX_RATING}.")

        offer = self.get_offer(booking.offer_id)
        booking.rating = stars
        offer.ratings.append(
            RatingRecord(
                booking_id=booking.id,
                learner_id=member_id,
                stars=stars,
                created_at=format_iso(ref_now),
            )
        )
        return offer

    def create_offer(
        self,
        mentor_id: str,
        title: str,
        category: str,
        level: str,
        duration_minutes: int,
        credit_cost: int,
        slot_starts: list[str | datetime],
        description: str = "",
        now: Optional[str | datetime] = None,
    ) -> SkillOffer:
        """Create a new mentor offer with strict validation and >= 1 future slot within 7 days."""
        ref_now = self._now(now)
        self.get_member(mentor_id)

        clean_title = (title or "").strip()
        if len(clean_title) < 3:
            raise DomainError("invalid_title", "Offer title must be at least 3 characters.")

        if category not in ALLOWED_CATEGORIES:
            raise DomainError("invalid_category", f"Category must be one of: {', '.join(ALLOWED_CATEGORIES)}.")

        if level not in ALLOWED_LEVELS:
            raise DomainError("invalid_level", f"Level must be one of: {', '.join(ALLOWED_LEVELS)}.")

        if isinstance(duration_minutes, bool) or duration_minutes not in ALLOWED_DURATIONS:
            raise DomainError("invalid_duration", "Duration must be 30 or 60 minutes.")

        if (
            isinstance(credit_cost, bool)
            or not isinstance(credit_cost, int)
            or not (MIN_CREDIT_COST <= credit_cost <= MAX_CREDIT_COST)
        ):
            raise DomainError(
                "invalid_credit_cost",
                f"Credit cost must be an integer between {MIN_CREDIT_COST} and {MAX_CREDIT_COST}.",
            )

        if not slot_starts or len(slot_starts) < 1:
            raise DomainError("missing_slots", "Provide at least 1 future time slot within the next 7 days.")

        window_end = ref_now + timedelta(days=BOOKING_WINDOW_DAYS)
        parsed_slots: list[datetime] = []
        seen_iso: set[str] = set()
        for raw_start in slot_starts:
            dt = parse_iso(raw_start)
            if dt <= ref_now:
                raise DomainError("slot_past", "All new offer slots must be strictly in the future.")
            if dt > window_end:
                raise DomainError(
                    "slot_out_of_window",
                    f"All slots must be within the next {BOOKING_WINDOW_DAYS} days.",
                )
            iso = format_iso(dt)
            if iso in seen_iso:
                raise DomainError("duplicate_slot", f"Duplicate slot timestamp: {iso}")
            seen_iso.add(iso)
            parsed_slots.append(dt)

        parsed_slots.sort()
        slots = [Slot(id=self._next_slot_id(), start_at=format_iso(dt)) for dt in parsed_slots]

        clean_desc = (description or "").strip() or (
            f"Interactive {duration_minutes}-minute {level.lower()} mentoring session on {clean_title}."
        )
        offer = SkillOffer(
            id=self._next_offer_id(),
            title=clean_title,
            mentor_id=mentor_id,
            category=category,
            level=level,
            duration_minutes=duration_minutes,
            credit_cost=credit_cost,
            description=clean_desc,
            slots=slots,
            ratings=[],
        )
        self.offers[offer.id] = offer
        return offer

    def complete_booking(
        self,
        mentor_id: str,
        booking_id: str,
        now: Optional[str | datetime] = None,
    ) -> Booking:
        """Mark a Booked session Completed ONLY after start time, crediting mentor wallet."""
        ref_now = self._now(now)
        mentor = self.get_member(mentor_id)
        booking = self.get_booking(booking_id)

        if booking.mentor_id != mentor_id:
            raise DomainError("forbidden", "Only the offer's mentor can mark this session Completed.")
        if booking.status != "Booked":
            raise DomainError(
                "invalid_booking_status",
                f"Cannot complete a session with status {booking.status}.",
            )
        if ref_now < parse_iso(booking.start_at):
            raise DomainError(
                "before_start_time",
                "Cannot mark session Completed before its scheduled start time.",
            )

        now_iso = format_iso(ref_now)
        booking.status = "Completed"
        booking.completed_at = now_iso

        mentor.ledger.append(
            LedgerEntry(
                id=self._next_ledger_id(),
                member_id=mentor.id,
                entry_type="earning",
                date=now_iso,
                amount=booking.credit_cost,
                related_session=f"{booking.id} · {booking.skill_title}",
            )
        )
        return booking

    def get_leaderboard(self) -> list[dict]:
        """Return Top Mentors Leaderboard ranked by average rating, completed count, and earnings."""
        rows: list[dict] = []
        for member in self.members.values():
            mentor_offers = [o for o in self.offers.values() if o.mentor_id == member.id]
            all_ratings = [r.stars for o in mentor_offers for r in o.ratings]
            completed = [
                b for b in self.bookings.values() if b.mentor_id == member.id and b.status == "Completed"
            ]
            earned_credits = sum(
                e.amount for e in member.ledger if e.entry_type == "earning"
            )
            avg_rating = round(sum(all_ratings) / len(all_ratings), 2) if all_ratings else 0.0
            rows.append(
                {
                    "memberId": member.id,
                    "name": member.name,
                    "role": member.role,
                    "avatarInitials": member.avatar_initials,
                    "offerCount": len(mentor_offers),
                    "completedSessions": len(completed),
                    "earnedCredits": earned_credits,
                    "ratingCount": len(all_ratings),
                    "averageRating": avg_rating,
                }
            )

        rows.sort(
            key=lambda r: (
                -r["averageRating"],
                -r["completedSessions"],
                -r["earnedCredits"],
                r["name"],
            )
        )
        return rows

    def get_recommendations(
        self,
        member_id: str,
        now: Optional[str | datetime] = None,
        limit: int = 4,
    ) -> list[SkillOffer]:
        """Recommend open non-own offers prioritized by the member's booked/favorite categories."""
        ref_now = self._now(now)
        member = self.get_member(member_id)

        category_scores: dict[str, int] = {}
        for cat in member.favorite_categories:
            category_scores[cat] = category_scores.get(cat, 0) + 1
        for booking in self.bookings.values():
            if booking.learner_id == member_id and booking.status != "Cancelled":
                category_scores[booking.category] = category_scores.get(booking.category, 0) + 2

        candidates = [
            offer
            for offer in self.offers.values()
            if offer.mentor_id != member_id and not offer.is_fully_booked(ref_now)
        ]

        candidates.sort(
            key=lambda o: (
                -category_scores.get(o.category, 0),
                -o.average_rating,
                -o.rating_count,
                o.credit_cost,
                o.title.lower(),
            )
        )
        return candidates[:limit]

    def export_ledger_csv(self, member_id: str) -> str:
        """Export a member's credit ledger as RFC-4180 CSV with running balance."""
        member = self.get_member(member_id)
        buffer = io.StringIO()
        writer = csv.writer(buffer, lineterminator="\n")
        writer.writerow(
            ["entry_id", "date", "type", "amount", "related_session", "running_balance"]
        )

        running = INITIAL_CREDITS
        sorted_entries = sorted(member.ledger, key=lambda e: (parse_iso(e.date), e.id))
        for entry in sorted_entries:
            running += entry.amount
            writer.writerow(
                [
                    entry.id,
                    entry.date,
                    entry.entry_type,
                    entry.amount,
                    entry.related_session,
                    running,
                ]
            )
        return buffer.getvalue()
