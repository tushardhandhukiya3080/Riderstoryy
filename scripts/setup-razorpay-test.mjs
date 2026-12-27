import { readFileSync, appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { parseEnv } from "node:util";

function stop(message) {
  console.error(message);
  process.exit(1);
}
const file = new URL("../.env.local", import.meta.url);
const settings = parseEnv(readFileSync(file, "utf8"));
if (settings.RAZORPAY_KEY_ID || settings.RAZORPAY_KEY_SECRET)
  stop("Existing Razorpay credentials left unchanged.");
if (!process.argv[2]) stop("Supply a path to the Razorpay test key CSV.");
const rows = readFileSync(process.argv[2], "utf8").trim().split(/\r?\n/);
const pairs = rows.map(row => row.split(",").map(cell => cell.trim().replace(/^"|"$/g, "")))
  .filter(([id]) => /^rzp_test_[a-zA-Z0-9]+$/.test(id));
if (pairs.length !== 1 || pairs[0].length !== 2 || !/^[a-zA-Z0-9_-]+$/.test(pairs[0][1]))
  stop("Expected one Razorpay test key pair. No configuration changed.");
const [id, secret] = pairs[0];
const res = await fetch("https://api.razorpay.com/v1/orders?count=1", {
  headers: { Authorization: "Basic " + Buffer.from(id + ":" + secret).toString("base64") },
  redirect: "error",
  signal: AbortSignal.timeout(12000),
}).catch(() => null);
if (!res?.ok || !Array.isArray((await res.json()).items))
  stop("Could not verify the test keys with Razorpay. No configuration changed.");
const additions = ["RAZORPAY_KEY_ID=" + id, "RAZORPAY_KEY_SECRET=" + secret];
if (!settings.RAZORPAY_WEBHOOK_SECRET)
  additions.push("RAZORPAY_WEBHOOK_SECRET=" + randomBytes(32).toString("hex"));
appendFileSync(file, "\n" + additions.join("\n") + "\n");
console.log("Test credentials verified and saved. Restart the local server.");
