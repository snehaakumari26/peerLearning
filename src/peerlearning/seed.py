"""Fictional sample dataset for PeerLearning (SkillSwap). Zero real personal data."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Optional

from .models import (
    Booking,
    LedgerEntry,
    Member,
    RatingRecord,
    SkillOffer,
    Slot,
    format_iso,
    parse_iso,
)
from .rules import SkillSwapEngine


def build_demo_engine(base_now: Optional[str | datetime] = None) -> SkillSwapEngine:
    """Create a fresh deterministic SkillSwapEngine seeded with fictional demo data."""
    now = parse_iso(base_now) if base_now is not None else datetime.now(timezone.utc)
    # Round down to the minute for clean deterministic display timestamps
    now = now.replace(second=0, microsecond=0)

    def ts(hours: float = 0.0, minutes: float = 0.0) -> str:
        return format_iso(now + timedelta(hours=hours, minutes=minutes))

    members = [
        Member(
            id="m-maya",
            name="Maya Lin",
            role="Design Systems Lead",
            bio="Builds accessible component libraries and responsive grid layouts.",
            avatar_initials="ML",
            favorite_categories=["Data & AI", "Languages", "Coding & Systems"],
        ),
        Member(
            id="m-aarav",
            name="Aarav Mehta",
            role="Backend Engineer",
            bio="Enjoys async Python, API ergonomics, and practical SQL tuning.",
            avatar_initials="AM",
            favorite_categories=["Coding & Systems", "Design & UX"],
        ),
        Member(
            id="m-elena",
            name="Elena Rostova",
            role="Applied ML Mentor",
            bio="Focuses on RAG evaluation, feature engineering, and clear data visuals.",
            avatar_initials="ER",
            favorite_categories=["Career & Writing", "Data & AI"],
        ),
        Member(
            id="m-mateo",
            name="Mateo Silva",
            role="Bilingual Product Coach",
            bio="Helps teams run confident bilingual demos and concise product pitches.",
            avatar_initials="MS",
            favorite_categories=["Design & UX", "Music & Craft"],
        ),
        Member(
            id="m-chloe",
            name="Chloe Park",
            role="UX Researcher",
            bio="Specializes in rapid usability testing, Figma flows, and synthesis.",
            avatar_initials="CP",
            favorite_categories=["Coding & Systems", "Career & Writing"],
        ),
        Member(
            id="m-devon",
            name="Devon Brooks",
            role="Audio & Guitar Instructor",
            bio="Teaches fingerstyle guitar phrasing and clean home-studio vocal mixing.",
            avatar_initials="DB",
            favorite_categories=["Design & UX", "Languages"],
        ),
        Member(
            id="m-priya",
            name="Priya Nair",
            role="Staff Technical Writer",
            bio="Reviews architecture RFCs, portfolio case studies, and engineering CVs.",
            avatar_initials="PN",
            favorite_categories=["Data & AI", "Coding & Systems"],
        ),
        Member(
            id="m-lucas",
            name="Lucas Vance",
            role="Systems & CLI Crafter",
            bio="Mentors on Rust ownership, graph algorithms, and developer tooling.",
            avatar_initials="LV",
            favorite_categories=["Music & Craft", "Career & Writing"],
        ),
    ]
    member_map = {m.id: m for m in members}

    # 14 fictional skill offers across all 6 categories & 3 levels
    offers = [
        SkillOffer(
            id="OFF-101",
            title="Accessible React & Component Tokens",
            mentor_id="m-maya",
            category="Design & UX",
            level="Intermediate",
            duration_minutes=60,
            credit_cost=4,
            description="Audit focus states, ARIA patterns, and semantic spacing tokens on a live UI component.",
            slots=[
                Slot(id="SLT-101A", start_at=ts(hours=-72), booked_by="m-priya", booking_id="BK-906"),
                Slot(id="SLT-101B", start_at=ts(hours=28), booked_by="m-devon", booking_id="BK-905"),
                Slot(id="SLT-101C", start_at=ts(hours=52)),
                Slot(id="SLT-101D", start_at=ts(hours=98)),
            ],
            ratings=[
                RatingRecord("BK-906", "m-priya", 5, ts(hours=-70)),
                RatingRecord("BK-801", "m-chloe", 5, ts(hours=-120)),
            ],
        ),
        SkillOffer(
            id="OFF-102",
            title="CSS Grid & Responsive Layouts Lab",
            mentor_id="m-maya",
            category="Coding & Systems",
            level="Beginner",
            duration_minutes=30,
            credit_cost=2,
            description="Hands-on breakdown of minmax(), subgrid, and zero-overflow mobile cards.",
            slots=[
                Slot(id="SLT-102A", start_at=ts(minutes=-40), booked_by="m-chloe", booking_id="BK-904"),
                Slot(id="SLT-102B", start_at=ts(hours=18)),
                Slot(id="SLT-102C", start_at=ts(hours=74)),
            ],
            ratings=[RatingRecord("BK-802", "m-mateo", 4, ts(hours=-90))],
        ),
        SkillOffer(
            id="OFF-103",
            title="Async Python & FastAPI Patterns",
            mentor_id="m-aarav",
            category="Coding & Systems",
            level="Intermediate",
            duration_minutes=30,
            credit_cost=2,
            description="Structure clean dependency injection, validation schemas, and async task pools.",
            slots=[
                Slot(id="SLT-103A", start_at=ts(hours=-48), booked_by="m-maya", booking_id="BK-901"),
                Slot(id="SLT-103B", start_at=ts(hours=5)),
                Slot(id="SLT-103C", start_at=ts(hours=30)),
            ],
            ratings=[RatingRecord("BK-803", "m-elena", 5, ts(hours=-110))],
        ),
        SkillOffer(
            id="OFF-104",
            title="Applied RAG & Evaluation Pipelines",
            mentor_id="m-elena",
            category="Data & AI",
            level="Advanced",
            duration_minutes=60,
            credit_cost=4,
            description="Design retrieval benchmarks, chunking ablations, and groundedness checks.",
            slots=[
                Slot(id="SLT-104A", start_at=ts(hours=26), booked_by="m-maya", booking_id="BK-903"),
                Slot(id="SLT-104B", start_at=ts(hours=54)),
                Slot(id="SLT-104C", start_at=ts(hours=110)),
            ],
            ratings=[
                RatingRecord("BK-804", "m-aarav", 5, ts(hours=-95)),
                RatingRecord("BK-805", "m-lucas", 5, ts(hours=-80)),
            ],
        ),
        SkillOffer(
            id="OFF-105",
            title="Conversational Spanish for Tech Teams",
            mentor_id="m-mateo",
            category="Languages",
            level="Beginner",
            duration_minutes=30,
            credit_cost=3,
            description="Practice everyday standup phrases, clarifying questions, and friendly pairing vocabulary.",
            slots=[
                Slot(id="SLT-105A", start_at=ts(minutes=45), booked_by="m-maya", booking_id="BK-902"),
                Slot(id="SLT-105B", start_at=ts(hours=22)),
                Slot(id="SLT-105C", start_at=ts(hours=68)),
            ],
            ratings=[RatingRecord("BK-806", "m-devon", 5, ts(hours=-100))],
        ),
        SkillOffer(
            id="OFF-106",
            title="Rapid Usability Testing & Interviewing",
            mentor_id="m-chloe",
            category="Design & UX",
            level="Beginner",
            duration_minutes=30,
            credit_cost=2,
            description="Write unbiased user prompts and synthesize 5-user test notes in under 20 minutes.",
            slots=[
                Slot(id="SLT-106A", start_at=ts(hours=6)),
                Slot(id="SLT-106B", start_at=ts(hours=46)),
            ],
            ratings=[RatingRecord("BK-807", "m-mateo", 4, ts(hours=-60))],
        ),
        SkillOffer(
            id="OFF-107",
            title="Fingerstyle Guitar Rhythm & Groove",
            mentor_id="m-devon",
            category="Music & Craft",
            level="Beginner",
            duration_minutes=30,
            credit_cost=1,
            description="Build thumb independence and clean chord transitions for acoustic arrangements.",
            slots=[
                Slot(id="SLT-107A", start_at=ts(hours=4)),
                Slot(id="SLT-107B", start_at=ts(hours=29)),
                Slot(id="SLT-107C", start_at=ts(hours=80)),
            ],
            ratings=[RatingRecord("BK-808", "m-lucas", 5, ts(hours=-75))],
        ),
        SkillOffer(
            id="OFF-108",
            title="Technical RFC & Portfolio Critique",
            mentor_id="m-priya",
            category="Career & Writing",
            level="Intermediate",
            duration_minutes=60,
            credit_cost=3,
            description="Tighten problem statements, trade-off tables, and measurable impact bullets.",
            slots=[
                Slot(id="SLT-108A", start_at=ts(hours=-30), booked_by="m-elena", booking_id="BK-908"),
                Slot(id="SLT-108B", start_at=ts(hours=20)),
                Slot(id="SLT-108C", start_at=ts(hours=90)),
            ],
            ratings=[
                RatingRecord("BK-908", "m-elena", 5, ts(hours=-25)),
                RatingRecord("BK-809", "m-chloe", 4, ts(hours=-140)),
            ],
        ),
        SkillOffer(
            id="OFF-109",
            title="SQL Query Plans & Indexing Clinic",
            mentor_id="m-aarav",
            category="Data & AI",
            level="Advanced",
            duration_minutes=60,
            credit_cost=5,
            description="Read EXPLAIN ANALYZE plans and eliminate sequential scan bottlenecks.",
            slots=[
                Slot(id="SLT-109A", start_at=ts(hours=19)),
                Slot(id="SLT-109B", start_at=ts(hours=70)),
            ],
            ratings=[RatingRecord("BK-810", "m-priya", 5, ts(hours=-130))],
        ),
        SkillOffer(
            id="OFF-110",
            title="Product Storyboarding in Figma",
            mentor_id="m-chloe",
            category="Design & UX",
            level="Intermediate",
            duration_minutes=60,
            credit_cost=3,
            description="Turn ambiguous feature briefs into clickable multi-state prototype flows.",
            slots=[
                Slot(id="SLT-110A", start_at=ts(hours=27)),
                Slot(id="SLT-110B", start_at=ts(hours=64)),
            ],
            ratings=[RatingRecord("BK-811", "m-maya", 4, ts(hours=-150))],
        ),
        SkillOffer(
            id="OFF-111",
            title="Data Storytelling & Chart Critique",
            mentor_id="m-elena",
            category="Data & AI",
            level="Beginner",
            duration_minutes=30,
            credit_cost=2,
            description="Choose clear encodings, direct labels, and narrative headlines for stakeholder decks.",
            slots=[
                Slot(id="SLT-111A", start_at=ts(hours=3)),
                Slot(id="SLT-111B", start_at=ts(hours=40)),
            ],
            ratings=[RatingRecord("BK-812", "m-devon", 4, ts(hours=-50))],
        ),
        SkillOffer(
            id="OFF-112",
            title="Rust Ownership & Memory Mental Models",
            mentor_id="m-lucas",
            category="Coding & Systems",
            level="Advanced",
            duration_minutes=60,
            credit_cost=5,
            description="Demystify lifetimes, borrowing across structs, and zero-cost iterators.",
            slots=[
                # Intentionally 0 open slots so Marketplace displays "Fully Booked" out of the box
                Slot(id="SLT-112A", start_at=ts(hours=32), booked_by="m-aarav", booking_id="BK-907"),
            ],
            ratings=[RatingRecord("BK-813", "m-aarav", 5, ts(hours=-160))],
        ),
        SkillOffer(
            id="OFF-113",
            title="Home Studio Vocal & Podcast Mixing",
            mentor_id="m-devon",
            category="Music & Craft",
            level="Intermediate",
            duration_minutes=60,
            credit_cost=3,
            description="Clean room noise, dial in gentle compression, and hit consistent loudness targets.",
            slots=[
                Slot(id="SLT-113A", start_at=ts(hours=16)),
                Slot(id="SLT-113B", start_at=ts(hours=84)),
            ],
            ratings=[RatingRecord("BK-814", "m-mateo", 4, ts(hours=-65))],
        ),
        SkillOffer(
            id="OFF-114",
            title="Japanese Pitch Accent & Travel Phrases",
            mentor_id="m-mateo",
            category="Languages",
            level="Intermediate",
            duration_minutes=30,
            credit_cost=2,
            description="Sharpen polite requests, shadowing drills, and natural listening cadence.",
            slots=[
                Slot(id="SLT-114A", start_at=ts(hours=8)),
                Slot(id="SLT-114B", start_at=ts(hours=49)),
            ],
            ratings=[RatingRecord("BK-815", "m-priya", 5, ts(hours=-85))],
        ),
    ]

    # Seeded bookings with matching ledger entries so balance === 10 + sum(ledger) everywhere
    bookings = [
        Booking(
            id="BK-901",
            offer_id="OFF-103",
            slot_id="SLT-103A",
            learner_id="m-maya",
            mentor_id="m-aarav",
            skill_title="Async Python & FastAPI Patterns",
            category="Coding & Systems",
            start_at=ts(hours=-48),
            end_at=ts(hours=-48, minutes=30),
            duration_minutes=30,
            credit_cost=2,
            status="Completed",
            created_at=ts(hours=-72),
            completed_at=ts(hours=-47),
            rating=None,  # Left unrated so user can test 1-5 rating immediately
        ),
        Booking(
            id="BK-902",
            offer_id="OFF-105",
            slot_id="SLT-105A",
            learner_id="m-maya",
            mentor_id="m-mateo",
            skill_title="Conversational Spanish for Tech Teams",
            category="Languages",
            start_at=ts(minutes=45),
            end_at=ts(minutes=75),
            duration_minutes=30,
            credit_cost=3,
            status="Booked",
            created_at=ts(hours=-10),
        ),
        Booking(
            id="BK-903",
            offer_id="OFF-104",
            slot_id="SLT-104A",
            learner_id="m-maya",
            mentor_id="m-elena",
            skill_title="Applied RAG & Evaluation Pipelines",
            category="Data & AI",
            start_at=ts(hours=26),
            end_at=ts(hours=27),
            duration_minutes=60,
            credit_cost=4,
            status="Booked",
            created_at=ts(hours=-6),
        ),
        Booking(
            id="BK-904",
            offer_id="OFF-102",
            slot_id="SLT-102A",
            learner_id="m-chloe",
            mentor_id="m-maya",
            skill_title="CSS Grid & Responsive Layouts Lab",
            category="Coding & Systems",
            start_at=ts(minutes=-40),
            end_at=ts(minutes=-10),
            duration_minutes=30,
            credit_cost=2,
            status="Booked",
            created_at=ts(hours=-20),
        ),
        Booking(
            id="BK-905",
            offer_id="OFF-101",
            slot_id="SLT-101B",
            learner_id="m-devon",
            mentor_id="m-maya",
            skill_title="Accessible React & Component Tokens",
            category="Design & UX",
            start_at=ts(hours=28),
            end_at=ts(hours=29),
            duration_minutes=60,
            credit_cost=4,
            status="Booked",
            created_at=ts(hours=-8),
        ),
        Booking(
            id="BK-906",
            offer_id="OFF-101",
            slot_id="SLT-101A",
            learner_id="m-priya",
            mentor_id="m-maya",
            skill_title="Accessible React & Component Tokens",
            category="Design & UX",
            start_at=ts(hours=-72),
            end_at=ts(hours=-71),
            duration_minutes=60,
            credit_cost=4,
            status="Completed",
            created_at=ts(hours=-96),
            completed_at=ts(hours=-70),
            rating=5,
        ),
        Booking(
            id="BK-907",
            offer_id="OFF-112",
            slot_id="SLT-112A",
            learner_id="m-aarav",
            mentor_id="m-lucas",
            skill_title="Rust Ownership & Memory Mental Models",
            category="Coding & Systems",
            start_at=ts(hours=32),
            end_at=ts(hours=33),
            duration_minutes=60,
            credit_cost=5,
            status="Booked",
            created_at=ts(hours=-5),
        ),
        Booking(
            id="BK-908",
            offer_id="OFF-108",
            slot_id="SLT-108A",
            learner_id="m-elena",
            mentor_id="m-priya",
            skill_title="Technical RFC & Portfolio Critique",
            category="Career & Writing",
            start_at=ts(hours=-30),
            end_at=ts(hours=-29),
            duration_minutes=60,
            credit_cost=3,
            status="Completed",
            created_at=ts(hours=-60),
            completed_at=ts(hours=-28),
            rating=5,
        ),
    ]

    # Derive exact ledger entries directly from seeded bookings so every wallet invariant holds
    ledger_seq = 4001
    for b in sorted(bookings, key=lambda x: parse_iso(x.created_at)):
        member_map[b.learner_id].ledger.append(
            LedgerEntry(
                id=f"LED-{ledger_seq}",
                member_id=b.learner_id,
                entry_type="booking",
                date=b.created_at,
                amount=-b.credit_cost,
                related_session=f"{b.id} · {b.skill_title}",
            )
        )
        ledger_seq += 1
        if b.status == "Completed":
            member_map[b.mentor_id].ledger.append(
                LedgerEntry(
                    id=f"LED-{ledger_seq}",
                    member_id=b.mentor_id,
                    entry_type="earning",
                    date=b.completed_at or b.start_at,
                    amount=b.credit_cost,
                    related_session=f"{b.id} · {b.skill_title}",
                )
            )
            ledger_seq += 1

    return SkillSwapEngine(
        members=members,
        offers=offers,
        bookings=bookings,
        next_booking_seq=1001,
        next_offer_seq=115,
        next_ledger_seq=5001,
        next_slot_seq=9001,
    )
