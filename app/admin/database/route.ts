import { readFile } from "node:fs/promises";
import path from "node:path";
import { local, allowed, Refusal, session, tx } from "../../server/db";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
};

export async function GET(request: Request) {
  if (!local) return new Response(null, { status: 404 });
  try {
    await allowed();
    const asset = new URL(request.url).searchParams.get("asset");
    if (asset === "js" || asset === "css" || asset === "wasm") {
      const bytes = await readFile(
        path.join(process.cwd(), ".studio", "studio." + asset),
      );
      return new Response(new Uint8Array(bytes), {
        headers: {
          ...headers,
          "Content-Type": {
            js: "text/javascript",
            css: "text/css",
            wasm: "application/wasm",
          }[asset],
        },
      });
    }
    if (asset === "data") {
      const tables = await tx(async (q) => {
        const staff = await session(q, true);
        if (!staff)
          throw new Refusal(
            "Staff login required",
            401,
          );
        if (!["admin", "super_admin"].includes(staff.role))
          throw new Refusal("Forbidden", 403);
        // Explicit projections keep credentials and document evidence out of Studio.
        return {
          customers: {
            columns:
              "id TEXT PRIMARY KEY,name TEXT,mobile TEXT,email TEXT,city TEXT,status TEXT,method TEXT,created TEXT,last_login TEXT",
            rows: await q(
              "SELECT id,name,mobile,email,city,status,method,created,last_login FROM customers",
            ),
          },
          bookings: {
            columns:
              "id TEXT PRIMARY KEY,customer TEXT REFERENCES customers(id),car TEXT,city TEXT,pickup TEXT,return_time TEXT,minutes INTEGER,amount REAL,status TEXT,step TEXT,created TEXT,submitted TEXT",
            rows: await q(
              "SELECT id,customer,car,trip->>'city' AS city,trip->>'start' AS pickup,trip->>'end' AS return_time,minutes,amount,status,step,created,submitted FROM bookings",
            ),
          },
          leads: {
            columns:
              "id TEXT PRIMARY KEY,customer TEXT REFERENCES customers(id),booking TEXT REFERENCES bookings(id),source TEXT,name TEXT,mobile TEXT,email TEXT,city TEXT,car TEXT,status TEXT,assigned TEXT,followup TEXT,created TEXT",
            rows: await q(
              "SELECT id,customer,booking,source,name,mobile,email,city,car,status,assigned,followup,created FROM leads",
            ),
          },
          booking_reviews: {
            columns:
              "booking TEXT PRIMARY KEY REFERENCES bookings(id),state TEXT,occupation TEXT,consent_at TEXT,token_inr REAL,paid_at TEXT",
            rows: await q(
              "SELECT booking,state,occupation,consent_at,paise/100.0 AS token_inr,paid_at FROM booking_reviews",
            ),
          },
        };
      });
      return Response.json(tables, { headers });
    }
    return new Response(
      `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Rider’s Story · Prisma Studio</title><link rel="icon" href="data:,"><link rel="stylesheet" href="?asset=css">
    <style>body{margin:0;font:14px system-ui}#bar{height:60px;display:flex;align-items:center;gap:16px;padding:0 3%;background:#003e32;color:white}#bar a{color:white}#stamp{margin-left:auto}#bar button{border:0;padding:8px 14px;background:#bff8db;color:#003e32;border-radius:20px;cursor:pointer}#root{height:calc(100dvh - 60px)}@media(max-width:580px){#bar strong{display:none}}</style>
    <body><div id="bar"><a href="/admin/">← Admin</a><strong>Rider’s Story / Prisma Studio</strong><span id="stamp">Read only</span><button>Refresh</button></div>
    <div id="root">Opening Studio…</div><script src="?asset=js"></script></body></html>`,
      { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
    );
  } catch (e) {
    return new Response(null, {
      status: e instanceof Refusal ? e.status : 500,
      headers,
    });
  }
}
