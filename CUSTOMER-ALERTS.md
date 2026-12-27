# Customer sign-in alerts

Regular SMS uses Twilio. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and either TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM in .env.local. Use an SMS sender approved for the destination. Restart the website after changes.

WhatsApp uses the OpenWA send-text API. Set OPENWA_API_URL including /api, OPENWA_SESSION_ID and OPENWA_API_KEY in .env.local. Use an operator key restricted to this session with only messages:send enabled. Use HTTPS outside loopback. Keep the gateway administrator key separate from the website.

On the current Windows installation, OpenWA v0.41.5 is installed outside this repository in %LOCALAPPDATA%\RiderStory\OpenWA-0.41.5 with Node 22 and better-sqlite3 12.11.1. The local compiled listener is restricted to 127.0.0.1. Rebuilding the gateway removes that listener change. Verify the binding before restarting. Start-OpenWA-local.cmd starts this installed copy after reboot. Visit http://127.0.0.1:2785/ and connect using the local data\.api-key file, then open Sessions and link RiderStory with a dedicated WhatsApp business number. OpenWA is unofficial and may expose synced conversations to the local gateway. Do not use a personal account.

Only completed customer session creation triggers these alerts. The saved phone is checked against the entered number. Matching does not prove phone ownership. The alert cap is six per number per 15 minutes. Provider acceptance does not guarantee delivery. Check the audit log for accepted, failed or not configured. No mobile OTP, passwords or booking details are sent. Use node scripts/account-alerts-test.mjs for offline tests.

## Mobile OTP login

The default transport is WhatsApp via the linked OpenWA session. Setting MOBILE_OTP_CHANNEL=sms selects Twilio instead and requires working SMS credentials. No automatic cross-channel fallback. The registered number receives a six-digit single-use code. First-time verification of a previously unverified phone also requires a code sent to the registered email. Accounts with additional Firebase factors or staff roles must use the original sign-in method. Run node scripts/mobile-login-test.cjs only with the isolated --portal-test server.
