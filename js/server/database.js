// The database is one file (ghorfa.db). Delete it to start again with fresh test data.
const { DatabaseSync } = require("node:sqlite");
const crypto = require("node:crypto");

const db = new DatabaseSync("ghorfa.db");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, password TEXT,
  role TEXT, phone TEXT, show_phone INTEGER DEFAULT 0, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY, owner_id INTEGER, title TEXT, description TEXT,
  university TEXT, type TEXT, furniture TEXT, price INTEGER, distance INTEGER,
  address TEXT, photo TEXT,
  status TEXT DEFAULT 'pending',   -- pending, approved, rejected, removed
  rented INTEGER DEFAULT 0, reason TEXT, decided_at TEXT);
CREATE TABLE IF NOT EXISTS photos (id INTEGER PRIMARY KEY, listing_id INTEGER, data TEXT);
CREATE TABLE IF NOT EXISTS contacts (id INTEGER PRIMARY KEY, text TEXT);
CREATE TABLE IF NOT EXISTS favorites (
  student_id INTEGER, listing_id INTEGER, UNIQUE(student_id, listing_id));
CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY, student_id INTEGER, owner_id INTEGER, listing_id INTEGER,
  UNIQUE(student_id, listing_id));
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, conversation_id INTEGER, sender_id INTEGER, body TEXT,
  created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY, listing_id INTEGER, reporter_id INTEGER, reason TEXT,
  outcome TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
`);

CREATE_EXTRA();
// Adds the class-diagram fields to old and new databases without deleting data.
function CREATE_EXTRA() {
  db.exec("CREATE TABLE IF NOT EXISTS moderation_records (id INTEGER PRIMARY KEY, listing_id INTEGER, admin_id INTEGER, decision TEXT, notes TEXT, reviewed_at TEXT)");
  const extra = { users: ["created_at TEXT"], listings: ["rental_period TEXT DEFAULT 'month'", "latitude REAL", "longitude REAL", "created_at TEXT"],
    favorites: ["saved_at TEXT"], conversations: ["created_at TEXT"], messages: ["is_read INTEGER DEFAULT 0"],
    reports: ["description TEXT"], photos: ["uploaded_at TEXT"] };
  for (const [table, columns] of Object.entries(extra)) {
    const have = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    for (const column of columns)
      if (!have.includes(column.split(" ")[0])) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column}`);
  }
}

// Passwords are never saved as plain text, only as "salt:hash".
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  return salt + ":" + crypto.scryptSync(password, salt, 32).toString("hex");
}
function checkPassword(password, saved) {
  return hashPassword(password, saved.split(":")[0]) === saved;
}

// Run a query: all() = many rows, get() = one row, run() = insert/update/delete.
const all = (sql, ...values) => db.prepare(sql).all(...values);
const get = (sql, ...values) => db.prepare(sql).get(...values);
const run = (sql, ...values) => db.prepare(sql).run(...values);

// Test data, added only when the database is empty. All passwords: 12345678
if (!get("SELECT id FROM users")) {
  const addUser = (name, email, role, phone = "", show = 0) =>
    run("INSERT INTO users (name,email,password,role,phone,show_phone) VALUES (?,?,?,?,?,?)",
      name, email, hashPassword("12345678"), role, phone, show);
  addUser("Admin", "admin@ghorfa.test", "admin");
  addUser("Mohamed S.", "owner@ghorfa.test", "owner", "01000000000", 1);
  addUser("Mona A.", "owner2@ghorfa.test", "owner", "01100000000", 0);
  addUser("Anas Ibrahim", "student@ghorfa.test", "student");

  const rows = [
    [2, "Sunny single room, Hay 4", "e-just", "room", "furnished", 2800, 450, "approved"],
    [3, "Two-bedroom apartment, Hay 7", "e-just", "apartment", "semi", 5500, 900, "approved"],
    [2, "Shared room, Hay 3", "e-just", "shared", "furnished", 1500, 700, "approved"],
    [3, "Quiet studio, Hay 2", "e-just", "apartment", "furnished", 3900, 1600, "approved"],
    [2, "Room near Pharos", "pharos", "room", "empty", 2200, 800, "approved"],
    [3, "New room waiting for review", "e-just", "room", "furnished", 3000, 600, "pending"],
  ];
  for (const [owner, title, uni, type, furniture, price, distance, status] of rows)
    run(`INSERT INTO listings (owner_id,title,description,university,type,furniture,price,distance,address,photo,status)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      owner, title, "Test listing: clean, quiet and close to campus. Water included.",
      uni, type, furniture, price, distance, "Borg El Arab, Alexandria", "/imgs/room.png", status);

  // More rooms (so search has a second page), chats, saved rooms and a report.
  addUser("Sara Ali", "student2@ghorfa.test", "student");
  for (let i = 1; i <= 9; i++)
    run(`INSERT INTO listings (owner_id,title,description,university,type,furniture,price,distance,address,photo,status)
          VALUES (?,?,?,?,?,?,?,?,?,?,'approved')`,
      i % 2 ? 2 : 3, `Test room ${i}, Hay ${i}`, "Test listing: bright room with Wi-Fi.", "e-just",
      ["room", "apartment", "shared"][i % 3], ["furnished", "semi", "empty"][i % 3],
      1500 + i * 250, 300 + i * 180, "Borg El Arab, Alexandria", "/imgs/room.png");
  run("INSERT INTO favorites (student_id,listing_id) VALUES (4,1), (4,2)");
  run("INSERT INTO reports (listing_id,reporter_id,reason) VALUES (3,5,?)", "Test report: wrong price");
  run("INSERT INTO contacts (text) VALUES (?)", "Test visitor | visitor@ghorfa.test | How do I add my room?");
  run("INSERT INTO conversations (student_id,owner_id,listing_id) VALUES (5,3,2)");
  run("INSERT INTO messages (conversation_id,sender_id,body) VALUES (1,5,?)", "Is there a balcony?");
  run("INSERT INTO conversations (student_id,owner_id,listing_id) VALUES (4,2,1)");
  run("INSERT INTO messages (conversation_id,sender_id,body) VALUES (2,4,?)", "Hi! Is the room still available?");
  run("INSERT INTO messages (conversation_id,sender_id,body) VALUES (2,2,?)", "Hello Anas, yes it is.");
}

module.exports = { all, get, run, hashPassword, checkPassword };
