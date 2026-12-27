BEGIN;
CREATE TABLE IF NOT EXISTS rental.booking_reviews (
 booking text PRIMARY KEY REFERENCES rental.bookings(id) ON DELETE CASCADE,
 state text NOT NULL CHECK(state IN ('Review','Rejected','Approved','Paid')),
 occupation text NOT NULL,
 evidence text[],
 revision text NOT NULL,
 consent_at timestamptz NOT NULL DEFAULT now(),
 reason text,
 paise integer CHECK(paise>0),
 gateway_order text UNIQUE,
 payment text UNIQUE,
 paid_at timestamptz,
 CHECK(state NOT IN ('Approved','Paid') OR paise IS NOT NULL),
 CHECK(state <> 'Paid' OR payment IS NOT NULL)
);
REVOKE ALL ON rental.booking_reviews FROM PUBLIC, rs_member;
COMMIT;
