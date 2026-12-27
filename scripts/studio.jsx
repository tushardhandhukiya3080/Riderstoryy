import React from "react";
import { createRoot } from "react-dom/client";
import { Studio } from "@prisma/studio-core/ui";
import { createSQLiteAdapter } from "@prisma/studio-core/data/sqlite-core";
import "@prisma/studio-core/ui/index.css";
import init from "sql.js";

const root = document.getElementById("root");
const login = "/admin/login/?studio=1";
function notice(title, message) {
  root.innerHTML =
    '<section style="max-width:440px;margin:10vh auto;padding:28px;border:1px solid #ccdcd6;border-radius:18px;background:white;color:#132821;line-height:1.6"><h2></h2><p></p></section>';
  root.querySelector("h2").textContent = title;
  root.querySelector("p").textContent = message;
  return root.firstChild;
}
async function start() {
  const response = await fetch("?asset=data", { cache: "no-store" });
  if (response.status === 401) return location.replace(login);
  if (response.status === 409) {
    const box = notice(
      "Administrator sign-in required",
      "You’re signed in as a customer. Switch accounts to view the database, or open this page in a private window to keep your customer session.",
    );
    const button = document.createElement("button");
    button.textContent = "Sign out and continue to admin login";
    button.style.cssText =
      "background:#006e49;color:white;border:0;padding:12px 18px;border-radius:24px;cursor:pointer";
    box.append(button);
    button.onclick = async () => {
      button.disabled = true;
      try {
        const result = await fetch("/api/crm/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "logout" }),
        });
        if (!result.ok) throw Error();
        localStorage.setItem("rs-sync", String(Date.now()));
        location.replace(login);
      } catch {
        button.disabled = false;
        box.querySelector("p").textContent = "Couldn’t sign out. Please retry.";
      }
    };
    return;
  }
  if (response.status === 403)
    return notice(
      "Administrator access required",
      "This staff role cannot view the database. Use an administrator account.",
    );
  if (!response.ok)
    return notice(
      "Database unavailable",
      "The server returned HTTP " + response.status + ". Refresh to retry.",
    );
  const tables = await response.json();
  const SQL = await init({ locateFile: () => "?asset=wasm" });
  const db = new SQL.Database();
  for (const [table, { columns, rows }] of Object.entries(tables)) {
    const names = columns.split(",").map((c) => c.trim().split(" ")[0]);
    db.run("CREATE TABLE " + table + " (" + columns + ")");
    const insert = db.prepare(
      "INSERT INTO " +
        table +
        " VALUES (" +
        names.map(() => "?").join(",") +
        ")",
    );
    for (const row of rows)
      insert.run(
        names.map((k) =>
          typeof row[k] === "boolean" ? Number(row[k]) : (row[k] ?? null),
        ),
      );
    insert.free();
  }
  const download = document.createElement("button");
  download.textContent = "Download for DataGrip";
  download.title = "Save a private SQLite snapshot containing customer records";
  download.onclick = () => {
    if (
      !window.confirm(
        "Save a copy of the four tables including customer contact details? Keep this file private and outside your repository.",
      )
    )
      return;
    const url = URL.createObjectURL(
      new Blob([db.export()], { type: "application/vnd.sqlite3" }),
    );
    // sql.js reopens the connection during export, resetting pragmas.
    db.run("PRAGMA query_only=ON");
    const link = document.createElement("a");
    link.href = url;
    link.download = "riders-story.sqlite";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  document.getElementById("bar").append(download);
  db.run("PRAGMA query_only=ON");
  const executor = {
    async execute({ sql, parameters, transformations }) {
      try {
        const stmt = db.prepare(sql);
        try {
          stmt.bind(parameters ?? []);
          const rows = [];
          while (stmt.step()) {
            const row = stmt.getAsObject();
            for (const [k, t] of Object.entries(transformations ?? {}))
              if (t === "json-parse" && typeof row[k] === "string")
                row[k] = JSON.parse(row[k]);
            rows.push(row);
          }
          return [null, rows];
        } finally {
          stmt.free();
        }
      } catch (e) {
        return [e];
      }
    },
  };
  const adapter = createSQLiteAdapter({ executor });
  document.getElementById("stamp").textContent =
    "Read only · " + new Date().toLocaleTimeString();
  createRoot(root).render(
    <Studio
      adapter={adapter}
      allowedViews={["table", "schema"]}
      databaseLabel="Rider’s Story"
    />,
  );
}
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
window.addEventListener("storage", (event) => {
  if (event.key === "rs-sync") location.reload();
});
document.querySelector("button").onclick = () => location.reload();
start().catch(() =>
  notice(
    "Studio couldn’t open",
    "Check the local server and refresh to retry.",
  ),
);
