const express = require("express");
const crypto = require("node:crypto");
const { 
    all,
    get,
    run,
    hashPassword,
    checkPassword 
  } = require("./database");

const app = express();

app.use(express.json({ limit: "8mb" }));
for (const folder of ["css", "js", "imgs", "pages"]) 
  app.use(
        "/" + folder,
        express.static(__dirname + "/" + folder)
      );
app.get(
      ["/", "/index.html"],
      (req, res) => res.sendFile(__dirname + "/index.html")
    );

const sessions = new Map();

app.use(
      (req, res, next) => {
          req.token = (req.headers.cookie || "").match(/token=([a-f0-9]+)/)?.[1];
          req.user = get("SELECT id,name,email,role,phone,show_phone FROM users WHERE id=? AND active=1",
                          sessions.get(req.token) ?? 0
                        );
          next();
      }
    );

const only = (...roles) => (req, res, next) => {
  if (!req.user) 
    return fail(res, 401, "Please log in first");
  if (roles.length && !roles.includes(req.user.role)) 
    return fail(res, 403, "You are not allowed to do this");
  next();
};

const fail = (res, code, error) => res.status(code).json({ error });

const clean = (value) => String(value ?? "").trim();

function startSession(res, userId) {
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, userId);
  res.cookie("token", token, { httpOnly: true, sameSite: "lax" });
  res.json({ ok: true });
}

app.post("/api/register", (req, res) => {
  
  const name = clean(req.body.name),
        email = clean(req.body.email).toLowerCase(),
        password = String(req.body.password ?? ""),
        role = req.body.role;

  if (!name || !email.includes("@") || password.length < 8) 
    return fail(res, 400, "Fill all fields (password: 8+ characters)");
  if (!["student", "owner"].includes(role))
    return fail(res, 400, "Choose student or owner");
  if (get("SELECT id FROM users WHERE email=?", email)) 
    return fail(res, 400, "This email is already registered");
  
  const result = run("INSERT INTO users (name,email,password,role,phone) VALUES (?,?,?,?,?)",
    name, email, hashPassword(password), role, clean(req.body.phone));
  
  startSession(res, result.lastInsertRowid);
});

const attempts = new Map();

app.post("/api/login", (req, res) => {
  const email = clean(req.body.email).toLowerCase();
  
  let tries = attempts.get(email);
  
  if (!tries || tries.until < Date.now()) 
    tries = { count: 0, until: Date.now() + 5 * 60000 };
  if (tries.count >= 5) 
    return fail(res, 429, "Too many tries, wait 5 minutes");
  
  const user = get("SELECT * FROM users WHERE email=? AND active=1", email);
  if (!user || !checkPassword(String(req.body.password), user.password)) {
    attempts.set(email, { ...tries, count: tries.count + 1 });
    return fail(res, 401, "Wrong email or password");
  }

  attempts.delete(email);
  startSession(res, user.id);
});

app.post("/api/logout", (req, res) => {
  sessions.delete(req.token);
  res.clearCookie("token").json({ ok: true });
});
app.get("/api/me", (req, res) => res.json(req.user || null));

app.put("/api/me", only(), (req, res) => {
  const name = clean(req.body.name);
  
  if (!name) 
    return fail(res, 400, "Name is required");
  
  run("UPDATE users SET name=?, phone=?, show_phone=? WHERE id=?",
    name, clean(req.body.phone), req.body.show_phone ? 1 : 0, req.user.id);
  
    res.json({ ok: true });
});

app.post("/api/me/deactivate", only("student", "owner"), (req, res) => {
  run("UPDATE users SET active=0 WHERE id=?", req.user.id);
  
  sessions.delete(req.token);
  
  res.json({ ok: true });
});

app.get("/api/listings", (req, res) => {
  const where = ["status='approved'", "rented=0", "owner_id IN (SELECT id FROM users WHERE active=1)"],
        values = [];

  const q = req.query;

  if (q.university) {
      where.push("university=?");
      values.push(String(q.university));
  }

  if (q["min-price"]) {
      where.push("price>=?");
      values.push(Number(q["min-price"]));
  }
  
  if (q["max-price"]) {
      where.push("price<=?"); 
      values.push(Number(q["max-price"])); 
  }
  
  if (q.distance) { 
    where.push("distance<=?"); 
    values.push(Math.max(...[q.distance].flat().map(Number))); 
  }

  for (const field of ["type", "furniture"]) {
    if (!q[field]) continue;
    const picked = [q[field]].flat().map(String);
    where.push(`${field} IN (${picked.map(() => "?")})`);
    values.push(...picked);
  }
  
  const order = { 
    "price-asc": "price",
    "price-desc": "price DESC"
  } [q.sort] || "distance";
  
  const page = Math.max(1, parseInt(q.page) || 1);
  
  res.json(all(`SELECT * FROM listings WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT 12 OFFSET ?`,
    ...values, (page - 1) * 12));
});

app.get("/api/listings/:id", (req, res) => {
  const item = get(`SELECT l.*, u.name owner_name, u.phone, u.show_phone FROM listings l
                    JOIN users u ON u.id=l.owner_id WHERE l.id=?` ,
                    req.params.id);

  const mayPreview = req.user &&
                    (req.user.role === "admin" 
                      || req.user.id === item?.owner_id
                    );
  
  if (!item || (item.status !== "approved" && !mayPreview))
    return fail(res, 404, "Listing not found");
  
  if (!item.show_phone) 
    item.phone = null;
  
  item.photos = all("SELECT data FROM photos WHERE listing_id=? ORDER BY id", item.id).map((p) => p.data);
  
  res.json(item);
});

function readListing(body) {
  const text = ["title", "description", "university", "type", "furniture", "address"].map((k) => clean(body[k]));
  const price = Number(body.price),
        distance = Number(body.distance);
  const [, , university, type, furniture] = text;
  const allowed = ["e-just", "anu", "pharos"].includes(university) &&
                  ["room", "apartment", "shared"].includes(type) &&
                  ["furnished", "semi", "empty"].includes(furniture);

  if (text.some((t) => !t) ||
      !allowed ||
      !(price > 0) ||
      !(distance >= 0)
    ) 
    return null;

  return [...text, price, distance];
}

function goodPhotos(photos = []) {
  return Array.isArray(photos) && photos.length <= 4 &&
    photos.every((p) => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p));
}
// New photos replace the old ones. The first photo is the cover.
function savePhotos(listingId, photos = []) {
  if (!photos.length) return;
  run("DELETE FROM photos WHERE listing_id=?", listingId);
  for (const p of photos) run("INSERT INTO photos (listing_id,data) VALUES (?,?)", listingId, p);
  run("UPDATE listings SET photo=? WHERE id=?", photos[0], listingId);
}

app.get("/api/my-listings", only("owner"), (req, res) =>
  res.json(all("SELECT * FROM listings WHERE owner_id=? AND status!='removed'", req.user.id)));

app.post("/api/listings", only("owner"), (req, res) => {
  const data = readListing(req.body);
  if (!data || !goodPhotos(req.body.photos)) return fail(res, 400, "Please fill all fields correctly");
  const result = run(`INSERT INTO listings (title,description,university,type,furniture,address,price,distance,photo,owner_id)
       VALUES (?,?,?,?,?,?,?,?,?,?)`, ...data, "/imgs/room.png", req.user.id);
  savePhotos(result.lastInsertRowid, req.body.photos);
  res.json({ ok: true });
});

// Editing sends the listing back to the admin for review.
app.put("/api/listings/:id", only("owner"), (req, res) => {
  const data = readListing(req.body);
  if (!data || !goodPhotos(req.body.photos)) return fail(res, 400, "Please fill all fields correctly");
  const result = run(`UPDATE listings SET title=?,description=?,university=?,type=?,furniture=?,address=?,
      price=?,distance=?,status='pending' WHERE id=? AND owner_id=? AND status!='removed'`,
    ...data, req.params.id, req.user.id);
  if (result.changes) savePhotos(Number(req.params.id), req.body.photos);
  result.changes ? res.json({ ok: true }) : fail(res, 404, "Listing not found");
});

app.post("/api/listings/:id/rented", only("owner"), (req, res) => {
  run("UPDATE listings SET rented=1 WHERE id=? AND owner_id=?", req.params.id, req.user.id);
  res.json({ ok: true });
});
app.delete("/api/listings/:id", only("owner"), (req, res) => {
  run("UPDATE listings SET status='removed' WHERE id=? AND owner_id=?", req.params.id, req.user.id);
  res.json({ ok: true });
});

// ---------- favorites ----------
app.get("/api/favorites", only("student"), (req, res) =>
  res.json(all(`SELECT l.* FROM favorites f JOIN listings l ON l.id=f.listing_id
                WHERE f.student_id=? AND l.status='approved'`, req.user.id)));
app.post("/api/favorites/:id", only("student"), (req, res) => {
  if (!get("SELECT id FROM listings WHERE id=? AND status='approved'", req.params.id)) return fail(res, 404, "Listing not found");
  run("INSERT OR IGNORE INTO favorites VALUES (?,?)", req.user.id, req.params.id);
  res.json({ ok: true });
});
app.delete("/api/favorites/:id", only("student"), (req, res) => {
  run("DELETE FROM favorites WHERE student_id=? AND listing_id=?", req.user.id, req.params.id);
  res.json({ ok: true });
});

// ---------- chat ----------
app.post("/api/conversations", only("student"), (req, res) => {
  const item = get("SELECT id,owner_id FROM listings WHERE id=? AND status='approved'", Number(req.body.listing_id) || 0);
  if (!item) return fail(res, 404, "Listing not found");
  run("INSERT OR IGNORE INTO conversations (student_id,owner_id,listing_id) VALUES (?,?,?)", req.user.id, item.owner_id, item.id);
  res.json(get("SELECT id FROM conversations WHERE student_id=? AND listing_id=?", req.user.id, item.id));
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

app.get("/api/conversations/:id/messages", only(), member, (req, res) =>
  res.json(all("SELECT * FROM messages WHERE conversation_id=? ORDER BY id", req.params.id)));
app.post("/api/conversations/:id/messages", only(), member, (req, res) => {
  const body = clean(req.body.body);
  if (!body) return fail(res, 400, "Write a message first");
  run("INSERT INTO messages (conversation_id,sender_id,body) VALUES (?,?,?)", req.params.id, req.user.id, body);
  res.json({ ok: true });
});

// ---------- reports and admin ----------
app.post("/api/listings/:id/report", only(), (req, res) => {
  const reason = clean(req.body.reason);
  if (!reason) return fail(res, 400, "Write a reason");
  if (get("SELECT id FROM reports WHERE listing_id=? AND reporter_id=? AND outcome IS NULL", req.params.id, req.user.id))
    return fail(res, 400, "You already reported this listing");
  run("INSERT INTO reports (listing_id,reporter_id,reason) VALUES (?,?,?)", req.params.id, req.user.id, reason);
  res.json({ ok: true });
});

// The contact form on the About page. All fields are saved as one text.
app.post("/api/contact", (req, res) => {
  const text = Object.values(req.body).map(clean).filter(Boolean).join(" | ").slice(0, 1000);
  if (!text) return fail(res, 400, "Write a message first");
  run("INSERT INTO contacts (text) VALUES (?)", text);
  res.json({ ok: true });
});

const admin = only("admin");
app.get("/api/admin", admin, (req, res) => res.json({
  pending: all("SELECT * FROM listings WHERE status='pending'"),
  approved: all("SELECT * FROM listings WHERE status='approved'"),
  users: all("SELECT id,name,email,role,active FROM users WHERE role!='admin'"),
  contacts: all("SELECT * FROM contacts ORDER BY id DESC"),
  reports: all("SELECT r.*, l.title FROM reports r JOIN listings l ON l.id=r.listing_id WHERE outcome IS NULL"),
}));
app.post("/api/admin/listings/:id", admin, (req, res) => {
  const { status, reason } = req.body;
  if (!["approved", "rejected", "removed"].includes(status)) return fail(res, 400, "Wrong status");
  run("UPDATE listings SET status=?, reason=?, decided_at=CURRENT_TIMESTAMP WHERE id=?", status, clean(reason), req.params.id);
  res.json({ ok: true });
});
app.post("/api/admin/users/:id", admin, (req, res) => {
  run("UPDATE users SET active=? WHERE id=? AND role!='admin'", req.body.active ? 1 : 0, req.params.id);
  res.json({ ok: true });
});
// Forgot password: the admin sets a temporary one and gives it to the user.
app.post("/api/admin/users/:id/password", admin, (req, res) => {
  const password = String(req.body.password ?? "");
  if (password.length < 8) return fail(res, 400, "Password must be 8+ characters");
  run("UPDATE users SET password=? WHERE id=? AND role!='admin'", hashPassword(password), req.params.id);
  res.json({ ok: true });
});
app.post("/api/admin/reports/:id", admin, (req, res) => {
  run("UPDATE reports SET outcome=? WHERE id=?", clean(req.body.outcome) || "reviewed", req.params.id);
  res.json({ ok: true });
});

app.listen(3000, () => console.log("Done, Ghorfa is running on http://localhost:3000"));
