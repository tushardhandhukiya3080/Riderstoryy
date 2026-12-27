# Booking verification and Razorpay setup

## Local preview

Use synthetic documents only. After signing in, choose a car and future dates. Accept the rental terms and choose Send enquiry or Add documents. Either path saves a pending booking. A customer can add documents later in My Bookings.

Use an administrator account. In Booking Requests, open View details, compare all three images to the customer and review the occupation proof. Reject with a short correction instruction or approve and enter the token amount in rupees. Approval is manual. Do not put identity numbers in notes. An approval fixes the amount. Payment does not confirm the rental or alter its quoted price.

## Test checkout

Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and a separate RAZORPAY_WEBHOOK_SECRET in the ignored .env.local file. Use a matching test pair from the client's Razorpay account. Local mode rejects live keys. Restart scripts/local-auth.mjs after changing configuration. Keep secrets out of client code, source control, logs and messages. No card details are collected by the website.

Open My Bookings and pay the approved token through Razorpay. Test a successful capture, cancellation and failed payment with test credentials. If the browser closes before confirmation, reopen My Bookings and use Check payment status. The server checks the order, amount, currency and capture status. Run node scripts/token-payment-test.mjs for offline checks.

## Before production

- Run the database migrations with scripts/migrate.mjs against the intended database. Back up the database first.
- Set DOCUMENT_KEY to a separate persistent random 32-byte encryption key encoded in 64 hexadecimal characters. Store it in the server secret manager. Losing this key makes pending documents unreadable. Local preview derives an isolated key from the local application secret.
- Production rejects test keys. Configure the activated merchant?s matching live Razorpay account credentials and capture settings. Set RAZORPAY_WEBHOOK_SECRET to a separate webhook signing secret. Subscribe to payment.captured and order.paid at the site's HTTPS /api/razorpay-webhook/ endpoint. Verify delivery in test mode before enabling live keys. Webhook and browser verification are idempotent.
- Review collection, consent, alternative identity options, retention, backups, payment terms and refunds with the client before collecting real documents or money. The site requests masked Aadhaar with QR covered, driving licence and occupation proof. It does not automatically detect masking or authenticate IDs.
- Images are encrypted in the database. Approval, rejection and closure remove pending images from the active record. Review access expires after seven days. Expired records are cleared when checked or through CRM cleanup. Schedule cleanup and manage backup retention separately.
- Reconcile cancellations, disputes and refunds with the merchant dashboard. The site does not automatically issue refunds.
