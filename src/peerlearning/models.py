"""Domain models, constants, and validation errors for PeerLearning (SkillSwap)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Literal, Optional

INITIAL_CREDITS: int = 10
MAX_ACTIVE_BOOKINGS: int = 3
REFUND_FULL_THRESHOLD_SECONDS: int = 2 * 3600
BOOKING_WINDOW_DAYS: int = 7

ALLOWED_LEVELS: tuple[str, ...] = ("Beginner", "Intermediate", "Advanced")
ALLOWED_DURATIONS: tuple[int, ...] = (30, 60)
MIN_CREDIT_COST: int = 1
MAX_CREDIT_COST: int = 5
MIN_RATING: int = 1
MAX_RATING: int = 5

ALLOWED_CATEGORIES: tuple[str, ...] = (
    "Coding & Systems",
    "Design & UX",
    "Data & AI",
    "Languages",
    "Career & Writing",
    "Music & Craft",
)

BookingStatus = Literal["Booked", "Completed", "Cancelled"]
LedgerType = Literal["booking", "refund", "earning"]


class DomainError(ValueError):
    """Structured domain validation/rule error raised by SkillSwap operations."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def parse_iso(value: str | datetime) -> datetime:
    """Parse an ISO-8601 string or datetime into a timezone-aware UTC datetime."""
    if isinstance(value, datetime):
        dt = value
    elif isinstance(value, str) and value.strip():
        normalized = value.strip()
        if normalized.endswith("Z"):
            normalized = normalized[:-1] + "+00:00"
        try:
            dt = datetime.fromisoformat(normalized)
        except ValueError as exc:
            raise DomainError("invalid_timestamp", f"Invalid ISO timestamp: {value!r}") from exc
    else:
        raise DomainError("invalid_timestamp", "Timestamp must be a non-empty ISO string.")

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def format_iso(dt: datetime) -> str:
    """Format a datetime as canonical UTC ISO-8601 string with Z suffix."""
    utc_dt = parse_iso(dt)
    return utc_dt.isoformat().replace("+00:00", "Z")


@dataclass
class LedgerEntry:
    """Single immutable credit ledger event tied to a member and session."""

    id: str
    member_id: str
    entry_type: LedgerType
    date: str
    amount: int
    related_session: str

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "memberId": self.member_id,
            "type": self.entry_type,
            "date": self.date,
            "amount": self.amount,
            "relatedSession": self.related_session,
        }


@dataclass
class Member:
    """Fictional SkillSwap community member."""

    id: str
    name: str
    role: str
    bio: str
    avatar_initials: str
    favorite_categories: list[str] = field(default_factory=list)
    ledger: list[LedgerEntry] = field(default_factory=list)

    @property
    def balance(self) -> int:
        """Compute current credit balance strictly from initial 10 + ledger entries."""
        return INITIAL_CREDITS + sum(entry.amount for entry in self.ledger)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "role": self.role,
            "bio": self.bio,
            "avatarInitials": self.avatar_initials,
            "favoriteCategories": list(self.favorite_categories),
            "balance": self.balance,
            "ledger": [e.to_dict() for e in self.ledger],
        }


@dataclass
class Slot:
    """Single 1-learner time slot on a skill offer."""

    id: str
    start_at: str
    booked_by: Optional[str] = None
    booking_id: Optional[str] = None

    @property
    def is_booked(self) -> bool:
        return self.booked_by is not None or self.booking_id is not None

    def is_open(self, now: datetime) -> bool:
        """Return True if slot is unbooked and strictly in the future relative to `now`."""
        return (not self.is_booked) and (parse_iso(self.start_at) > parse_iso(now))

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "startAt": self.start_at,
            "bookedBy": self.booked_by,
            "bookingId": self.booking_id,
        }


@dataclass
class RatingRecord:
    """Single learner rating on a completed session."""

    booking_id: str
    learner_id: str
    stars: int
    created_at: str

    def to_dict(self) -> dict:
        return {
            "bookingId": self.booking_id,
            "learnerId": self.learner_id,
            "stars": self.stars,
            "createdAt": self.created_at,
        }


@dataclass
class SkillOffer:
    """Peer skill exchange offer listed in the SkillSwap Marketplace."""

    id: str
    title: str
    mentor_id: str
    category: str
    level: str
    duration_minutes: int
    credit_cost: int
    description: str
    slots: list[Slot] = field(default_factory=list)
    ratings: list[RatingRecord] = field(default_factory=list)

    @property
    def rating_count(self) -> int:
        return len(self.ratings)

    @property
    def average_rating(self) -> float:
        if not self.ratings:
            return 0.0
        return round(sum(r.stars for r in self.ratings) / len(self.ratings), 2)

    def open_slots(self, now: datetime) -> list[Slot]:
        return sorted(
            (slot for slot in self.slots if slot.is_open(now)),
            key=lambda s: parse_iso(s.start_at),
        )

    def open_slot_count(self, now: datetime) -> int:
        return len(self.open_slots(now))

    def is_fully_booked(self, now: datetime) -> bool:
        return self.open_slot_count(now) == 0

    def to_dict(self, now: Optional[datetime] = None) -> dict:
        ref_now = parse_iso(now or datetime.now(timezone.utc))
        return {
            "id": self.id,
            "title": self.title,
            "mentorId": self.mentor_id,
            "category": self.category,
            "level": self.level,
            "durationMinutes": self.duration_minutes,
            "creditCost": self.credit_cost,
            "description": self.description,
            "averageRating": self.average_rating,
            "ratingCount": self.rating_count,
            "openSlotCount": self.open_slot_count(ref_now),
            "fullyBooked": self.is_fully_booked(ref_now),
            "slots": [s.to_dict() for s in self.slots],
            "ratings": [r.to_dict() for r in self.ratings],
        }


@dataclass
class Booking:
    """Booked, Completed, or Cancelled peer learning session."""

    id: str
    offer_id: str
    slot_id: str
    learner_id: str
    mentor_id: str
    skill_title: str
    category: str
    start_at: str
    end_at: str
    duration_minutes: int
    credit_cost: int
    status: BookingStatus
    created_at: str
    cancelled_at: Optional[str] = None
    completed_at: Optional[str] = None
    refund_amount: Optional[int] = None
    rating: Optional[int] = None

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "offerId": self.offer_id,
            "slotId": self.slot_id,
            "learnerId": self.learner_id,
            "mentorId": self.mentor_id,
            "skillTitle": self.skill_title,
            "category": self.category,
            "startAt": self.start_at,
            "endAt": self.end_at,
            "durationMinutes": self.duration_minutes,
            "creditCost": self.credit_cost,
            "status": self.status,
            "createdAt": self.created_at,
            "cancelledAt": self.cancelled_at,
            "completedAt": self.completed_at,
            "refundAmount": self.refund_amount,
            "rating": self.rating,
        }
