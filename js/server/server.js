// Ghorfa backend. Start with: npm start   then open http://localhost:3000
const express = require("express");
const crypto = require("node:crypto");
const { all, get, run, hashPassword } = require("./database");
const { validate } = require("../client/validation"); // same rules as the browser
const { authService, listingService, photoService, favoriteService, reportService, messagingService, mapService } = require("./models");

const app = express();
app.use(express.json({ limit: "8mb" })); // read JSON sent by the pages
app.use((req, res, next) => { req.body ??= {}; next(); });

// Serve only the website folders (never the database or the server code).
const root = require("node:path").join(__dirname, "../.."); // the project folder
// js/server is NOT in this list, so browsers cannot read the server code.
for (const folder of ["css", "js/client", "imgs", "pages"]) app.use("/" + folder, express.static(root + "/" + folder));
app.get(["/", "/index.html"], (req, res) => res.sendFile(root + "/index.html"));

// ---------- login sessions ----------
const { sessions } = authService; // cleared when the server restarts

// Before every request: find out who is logged in.
app.use((req, res, next) => {
  req.token = (req.headers.cookie || "").match(/token=([a-f0-9]+)/)?.[1];
  req.user = authService.findUser(sessions.get(req.token) ?? 0); // Student, Owner or Administrator object
  next();
});

// Put only("owner") on a route to allow only owners, and so on.
const only = (...roles) => (req, res, next) => {
  if (!req.user) return fail(res, 401, "Please log in first");
  if (roles.length && !roles.includes(req.user.role)) return fail(res, 403, "You are not allowed to do this");
  next();
};
const fail = (res, code, error) => res.status(code).json({ error });
const clean = (value) => String(value ?? "").trim();
// Server-side validation: sends the messages back and returns true if something is wrong.
function invalid(res, data, fields) {
  const errors = validate(data, fields);
  const first = Object.values(errors)[0];
  if (first) res.status(400).json({ error: first, fields: errors });
  return Boolean(first);
}

function startSession(res, userId) {
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, userId);
  res.cookie("token", token, { httpOnly: true, sameSite: "lax" });
  res.json({ ok: true });
}

// ---------- accounts ----------
app.post("/api/register", (req, res) => {
  const name = clean(req.body.name), email = clean(req.body.email).toLowerCase();
  const password = String(req.body.password ?? ""), role = req.body.role;
  if (invalid(res, req.body, ["name", "email", "password", "phone"])) return;
  if (!["student", "owner"].includes(role)) return fail(res, 400, "Choose student or owner");
  if (get("SELECT id FROM users WHERE email=?", email)) return fail(res, 400, "This email is already registered");
  startSession(res, authService.registerUser({ name, email, password, role, phone: clean(req.body.phone) }));
});

const attempts = new Map(); // blocks password guessing: 5 wrong tries = wait 5 minutes
app.post("/api/login", (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  let tries = attempts.get(email);
  if (!tries || tries.until < Date.now()) tries = { count: 0, until: Date.now() + 5 * 60000 };
  if (tries.count >= 5) return fail(res, 429, "Too many tries, wait 5 minutes");
  const user = authService.authenticate(email, String(req.body.password));
  if (!user) {
    attempts.set(email, { ...tries, count: tries.count + 1 });
    return fail(res, 401, "Wrong email or password");
  }
  attempts.delete(email);
  startSession(res, user.id);
});

app.post("/api/logout", (req, res) => {
  authService.logout(req.token);
  res.clearCookie("token").json({ ok: true });
});
app.get("/api/me", (req, res) => res.json(req.user || null));

app.put("/api/me", only(), (req, res) => {
  if (invalid(res, req.body, ["name", "phone"])) return;
  req.user.updateProfile(req.body);
  if (req.user.role === "owner") req.user.setPhoneVisibility(req.body.show_phone);
  res.json({ ok: true });
});

// A user can close their own account. The admin can open it again.
app.post("/api/me/deactivate", only("student", "owner"), (req, res) => {
  run("UPDATE users SET active=0 WHERE id=?", req.user.id);
  sessions.delete(req.token);
  res.json({ ok: true });
});

// ---------- public listings ----------
app.get("/api/listings", (req, res) => res.json(listingService.searchListings(req.query)));

app.get("/api/listings/:id", (req, res) => {
  const item = listingService.getListingDetails(req.params.id);
  const mayPreview = req.user && (req.user.role === "admin" || req.user.id === item?.owner_id);
  if (!item || (item.status !== "approved" && !mayPreview)) return fail(res, 404, "Listing not found");
  item.map = mapService.displayListingLocation(item.id);
  res.json(item);
});

// ---------- owner ----------
app.get("/api/my-listings", only("owner"), (req, res) =>
  res.json(all("SELECT * FROM listings WHERE owner_id=? AND status!='removed'", req.user.id)));

app.post("/api/listings", only("owner"), (req, res) => {
  if (invalid(res, req.body, ["title", "description", "address", "price", "distance"])) return;
  const listing = photoService.isValid(req.body.photos) && req.user.createListing(req.body);
  if (!listing) return fail(res, 400, "Please fill all fields correctly");
  req.user.uploadPhoto(listing.listingId, req.body.photos);
  res.json({ ok: true });
});

// Editing sends the listing back to the admin for review.
app.put("/api/listings/:id", only("owner"), (req, res) => {
  if (invalid(res, req.body, ["title", "description", "address", "price", "distance"])) return;
  const id = Number(req.params.id);
  if (!photoService.isValid(req.body.photos) || !req.user.editListing(id, req.body)) return fail(res, 400, "Please fill all fields correctly");
  req.user.uploadPhoto(id, req.body.photos);
  res.json({ ok: true });
});

app.post("/api/listings/:id/rented", only("owner"), (req, res) => {
  req.user.markAsRented(Number(req.params.id));
  res.json({ ok: true });
});
app.delete("/api/listings/:id", only("owner"), (req, res) => {
  req.user.deleteListing(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- favorites ----------
app.get("/api/favorites", only("student"), (req, res) => res.json(favoriteService.getFavorites(req.user.id)));
app.post("/api/favorites/:id", only("student"), (req, res) => {
  if (!get("SELECT id FROM listings WHERE id=? AND status='approved'", req.params.id)) return fail(res, 404, "Listing not found");
  req.user.addFavorite(req.params.id);
  res.json({ ok: true });
});
app.delete("/api/favorites/:id", only("student"), (req, res) => {
  req.user.removeFavorite(req.params.id);
  res.json({ ok: true });
});

// ---------- chat ----------
app.post("/api/conversations", only("student"), (req, res) => {
  const item = get("SELECT id,owner_id FROM listings WHERE id=? AND status='approved'", Number(req.body.listing_id) || 0);
  if (!item) return fail(res, 404, "Listing not found");
  const chat = req.user.messageOwner(item.owner_id, "", item.id);
  res.json({ id: chat.conversationId });
});

app.get("/api/conversations", only("student", "owner"), (req, res) =>
  res.json(all(`SELECT c.id, c.listing_id, l.title,
      CASE WHEN c.student_id=? THEN o.name ELSE s.name END other
    FROM conversations c JOIN listings l ON l.id=c.listing_id
    JOIN users s ON s.id=c.student_id JOIN users o ON o.id=c.owner_id
    WHERE ? IN (c.student_id, c.owner_id)`, req.user.id, req.user.id)));

// Only the two people in a conversation can read it or write in it.
const member = (req, res, next) =>
  get("SELECT id FROM conversations WHERE id=? AND ? IN (student_id, owner_id)", req.params.id, req.user.id)
    ? next() : fail(res, 403, "This is not your conversation");

// Makes text safe inside XML.
const xmlSafe = (text) => String(text)
  .replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
  .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// This route answers with XML instead of JSON.
app.get("/api/conversations/:id/messages", only(), member, (req, res) => {
  const items = messagingService.getConversationMessages(req.params.id, req.user.id)
    .map((m) => `<message id="${m.messageId}" sender="${m.senderId}">${xmlSafe(m.content)}</message>`).join("");
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><messages>${items}</messages>`);
});
app.post("/api/conversations/:id/messages", only(), member, (req, res) => {
  const body = clean(req.body.body);
  if (invalid(res, { message: body }, ["message"])) return;
  messagingService.sendMessage(req.params.id, body, req.user.id);
  res.json({ ok: true });
});

// ---------- reports and admin ----------
app.post("/api/listings/:id/report", only(), (req, res) => {
  const reason = clean(req.body.reason);
  if (!reason) return fail(res, 400, "Write a reason");
  if (!listingService.getListingDetails(req.params.id)) return fail(res, 404, "Listing not found");
  if (!reportService.submitReport(req.user.id, req.params.id, reason)) return fail(res, 400, "You already reported this listing");
  res.json({ ok: true });
});

// The contact form on the About page. All fields are saved as one text.
app.post("/api/contact", (req, res) => {
  if (invalid(res, req.body, ["name", "email", "message"])) return;
  const text = Object.values(req.body).map(clean).filter(Boolean).join(" | ").slice(0, 1000);
  if (!text) return fail(res, 400, "Write a message first");
  run("INSERT INTO contacts (text) VALUES (?)", text);
  res.json({ ok: true });
});

const admin = only("admin");
app.get("/api/admin", admin, (req, res) => res.json({
  pending: all("SELECT * FROM listings WHERE status='pending'"),
  approved: all("SELECT * FROM listings WHERE status='approved'"),
  users: req.user.manageUsers(),
  contacts: all("SELECT * FROM contacts ORDER BY id DESC"),
  reports: all("SELECT r.*, l.title FROM reports r JOIN listings l ON l.id=r.listing_id WHERE outcome IS NULL"),
}));
app.post("/api/admin/listings/:id", admin, (req, res) => {
  const { status, reason } = req.body;
  if (!["approved", "rejected", "removed"].includes(status)) return fail(res, 400, "Wrong status");
  req.user.reviewListing(req.params.id, status, clean(reason));
  res.json({ ok: true });
});
app.post("/api/admin/users/:id", admin, (req, res) => {
  req.user.suspendUser(req.params.id, !req.body.active);
  res.json({ ok: true });
});
// Forgot password: the admin sets a temporary one and gives it to the user.
app.post("/api/admin/users/:id/password", admin, (req, res) => {
  const password = String(req.body.password ?? "");
  if (invalid(res, req.body, ["password"])) return;
  run("UPDATE users SET password=? WHERE id=? AND role!='admin'", hashPassword(password), req.params.id);
  res.json({ ok: true });
});
app.post("/api/admin/reports/:id", admin, (req, res) => {
  req.user.handleReport(req.params.id, clean(req.body.outcome) || "reviewed");
  res.json({ ok: true });
});

// Bad JSON or a server error: answer with a clean JSON message, without internal details.
app.use((err, req, res, next) => fail(res, err.status || 500, err.status ? "Invalid request data" : "Server error"));

app.listen(3000, () => console.log("Ghorfa is running on http://localhost:3000"));
