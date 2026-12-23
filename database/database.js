// TIER 3: the centralized database (one SQLite file).
const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(__dirname + "/ghorfa.db");

db.exec(`
CREATE TABLE IF NOT EXISTS users (userId INTEGER PRIMARY KEY, fullName TEXT, email TEXT UNIQUE,
  passwordHash TEXT, phoneNumber TEXT, role TEXT, status TEXT DEFAULT 'active',
  phoneVisible INTEGER DEFAULT 0, createdAt TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS listings (listingId INTEGER PRIMARY KEY, ownerId INTEGER, title TEXT,
  description TEXT, price REAL, rentalPeriod TEXT DEFAULT 'month', propertyType TEXT,
  furnitureCondition TEXT, address TEXT, latitude REAL, longitude REAL, university TEXT,
  distance INTEGER, status TEXT DEFAULT 'pending', createdAt TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS listing_photos (photoId INTEGER PRIMARY KEY, listingId INTEGER,
  photoUrl TEXT, uploadedAt TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS favorites (favoriteId INTEGER PRIMARY KEY, studentId INTEGER,
  listingId INTEGER, savedAt TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(studentId, listingId));
CREATE TABLE IF NOT EXISTS conversations (conversationId INTEGER PRIMARY KEY, studentId INTEGER,
  ownerId INTEGER, listingId INTEGER, createdAt TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(studentId, listingId));
CREATE TABLE IF NOT EXISTS messages (messageId INTEGER PRIMARY KEY, conversationId INTEGER,
  senderId INTEGER, content TEXT, sentAt TEXT DEFAULT CURRENT_TIMESTAMP, isRead INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS reports (reportId INTEGER PRIMARY KEY, studentId INTEGER, listingId INTEGER,
  reason TEXT, description TEXT, status TEXT DEFAULT 'open', createdAt TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS moderation_records (recordId INTEGER PRIMARY KEY, adminId INTEGER,
  listingId INTEGER, decision TEXT, notes TEXT, reviewedAt TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS contacts (contactId INTEGER PRIMARY KEY, text TEXT);
`);
module.exports = db;
