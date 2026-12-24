// All classes of the class diagram (SRS Figure 10).
const { get, all, run, hashPassword, checkPassword } = require("./database");

// ==================== LISTINGS ====================
class ListingPhoto {
  constructor({ photoId, listingId, photoUrl, uploadedAt }) { Object.assign(this, { photoId, listingId, photoUrl, uploadedAt }); }
  upload() { this.photoId = run("INSERT INTO photos (listing_id,data,uploaded_at) VALUES (?,?,CURRENT_TIMESTAMP)", this.listingId, this.photoUrl).lastInsertRowid; }
  delete() { run("DELETE FROM photos WHERE id=?", this.photoId); }
}

class Listing {
  constructor(row) {
    Object.assign(this, {
      listingId: row.id, ownerId: row.owner_id, title: row.title, description: row.description, price: row.price,
      rentalPeriod: row.rental_period ?? "month", university: row.university, distance: row.distance,
      propertyType: row.type, furnitureCondition: row.furniture, address: row.address,
      latitude: row.latitude, longitude: row.longitude, status: row.status, createdAt: row.created_at,
    });
  }
  static find(id) { const row = get("SELECT * FROM listings WHERE id=?", id); return row && new Listing(row); }
  values() { return [this.title, this.description, this.university, this.propertyType, this.furnitureCondition, this.address, this.price, this.distance]; }
  create() {
    this.listingId = Number(run(`INSERT INTO listings (title,description,university,type,furniture,address,price,distance,photo,owner_id,created_at)
      VALUES (?,?,?,?,?,?,?,?,'/imgs/room.png',?,CURRENT_TIMESTAMP)`, ...this.values(), this.ownerId).lastInsertRowid);
  }
  update() { // an edited listing goes back to the admin
    return run(`UPDATE listings SET title=?,description=?,university=?,type=?,furniture=?,address=?,price=?,distance=?,status='pending'
      WHERE id=? AND owner_id=? AND status!='removed'`, ...this.values(), this.listingId, this.ownerId).changes > 0;
  }
  delete() { this.changeStatus("removed"); }
  getDetails() {
    const item = get(`SELECT l.*, u.name owner_name, u.phone, u.show_phone FROM listings l
      JOIN users u ON u.id=l.owner_id WHERE l.id=?`, this.listingId);
    if (!item.show_phone) item.phone = null;
    item.photos = all("SELECT data FROM photos WHERE listing_id=? ORDER BY id", this.listingId).map((p) => p.data);
    return item;
  }
  markAsRented() { run("UPDATE listings SET rented=1 WHERE id=?", this.listingId); }
  changeStatus(status) { run("UPDATE listings SET status=? WHERE id=?", status, this.listingId); }
}

class ModerationRecord {
  constructor({ recordId, listingId, adminId, decision, notes, reviewedAt }) { Object.assign(this, { recordId, listingId, adminId, decision, notes, reviewedAt }); }
  recordDecision() {
    this.recordId = run("INSERT INTO moderation_records (listing_id,admin_id,decision,notes,reviewed_at) VALUES (?,?,?,?,CURRENT_TIMESTAMP)",
      this.listingId, this.adminId, this.decision, this.notes).lastInsertRowid;
    this.reviewedAt = get("SELECT reviewed_at FROM moderation_records WHERE id=?", this.recordId).reviewed_at;
    run("UPDATE listings SET reason=?, decided_at=CURRENT_TIMESTAMP WHERE id=?", this.notes, this.listingId);
  }
}


// ==================== CHAT, FAVORITES, REPORTS ====================
class Message {
  constructor({ messageId, conversationId, senderId, content, sentAt, isRead = false }) {
    Object.assign(this, { messageId, conversationId, senderId, content, sentAt, isRead });
  }
  send() {
    this.messageId = run("INSERT INTO messages (conversation_id,sender_id,body) VALUES (?,?,?)",
      this.conversationId, this.senderId, this.content).lastInsertRowid;
  }
  markAsRead() { this.isRead = true; run("UPDATE messages SET is_read=1 WHERE id=?", this.messageId); }
}

class Conversation {
  constructor({ conversationId, studentId, ownerId, listingId, createdAt }) { Object.assign(this, { conversationId, studentId, ownerId, listingId, createdAt }); }
  createConversation() {
    run("INSERT OR IGNORE INTO conversations (student_id,owner_id,listing_id,created_at) VALUES (?,?,?,CURRENT_TIMESTAMP)", this.studentId, this.ownerId, this.listingId);
    const row = get("SELECT id, created_at FROM conversations WHERE student_id=? AND listing_id=?", this.studentId, this.listingId);
    Object.assign(this, { conversationId: row.id, createdAt: row.created_at });
    return this;
  }
  getMessages() { // one Conversation contains many Messages
    return all("SELECT * FROM messages WHERE conversation_id=? ORDER BY id", this.conversationId).map((m) => new Message({
      messageId: m.id, conversationId: m.conversation_id, senderId: m.sender_id, content: m.body, sentAt: m.created, isRead: !!m.is_read,
    }));
  }
}

class Favorite {
  constructor(studentId, listingId) { Object.assign(this, { favoriteId: null, savedAt: null, studentId, listingId }); }
  add() { run("INSERT OR IGNORE INTO favorites (student_id,listing_id,saved_at) VALUES (?,?,CURRENT_TIMESTAMP)", this.studentId, this.listingId);
    const row = get("SELECT rowid AS id, saved_at FROM favorites WHERE student_id=? AND listing_id=?", this.studentId, this.listingId);
    Object.assign(this, { favoriteId: row.id, savedAt: row.saved_at });
  }
  remove() { run("DELETE FROM favorites WHERE student_id=? AND listing_id=?", this.studentId, this.listingId); }
}

class Report {
  constructor({ reportId, listingId, reporterId, reason, description = "", status = "open", createdAt }) {
    Object.assign(this, { reportId, listingId, reporterId, reason, description, status, createdAt });
  }
  submit() {
    this.reportId = run("INSERT INTO reports (listing_id,reporter_id,reason,description) VALUES (?,?,?,?)",
      this.listingId, this.reporterId, this.reason, this.description).lastInsertRowid;
  }
  updateStatus(status) { this.status = status; run("UPDATE reports SET outcome=? WHERE id=?", status, this.reportId); }
}


// ==================== SERVICES ====================
class PhotoService {
  isValid(photos = []) {
    return Array.isArray(photos) && photos.length <= 4 &&
      photos.every((p) => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p));
  }
  uploadPhoto(listingId, file) { new ListingPhoto({ listingId, photoUrl: file }).upload(); }
  deletePhoto(photoId) { new ListingPhoto({ photoId }).delete(); }
  replacePhotos(listingId, files = []) { // the first photo is the cover
    if (!files.length) return;
    all("SELECT id FROM photos WHERE listing_id=?", listingId).forEach((p) => this.deletePhoto(p.id));
    files.forEach((file) => this.uploadPhoto(listingId, file));
    run("UPDATE listings SET photo=? WHERE id=?", files[0], listingId);
  }
}
const photoService = new PhotoService();

class ListingService {
  searchListings(q) {
    const where = ["status='approved'", "rented=0", "owner_id IN (SELECT id FROM users WHERE active=1)"], values = [];
    if (q.university) { where.push("university=?"); values.push(String(q.university)); }
    if (q["min-price"]) { where.push("price>=?"); values.push(Number(q["min-price"])); }
    if (q["max-price"]) { where.push("price<=?"); values.push(Number(q["max-price"])); }
    if (q.distance) { where.push("distance<=?"); values.push(Math.max(...[q.distance].flat().map(Number))); }
    for (const field of ["type", "furniture"]) {
      if (!q[field]) continue;
      const picked = [q[field]].flat().map(String);
      where.push(`${field} IN (${picked.map(() => "?")})`);
      values.push(...picked);
    }
    const order = { "price-asc": "price", "price-desc": "price DESC" }[q.sort] || "distance";
    const page = Math.max(1, parseInt(q.page) || 1);
    return all(`SELECT * FROM listings WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT 12 OFFSET ?`, ...values, (page - 1) * 12);
  }
  getListingDetails(listingId) { return Listing.find(listingId)?.getDetails(); }
  // Turns form data into a Listing object, or null if a choice is not allowed.
  build(ownerId, data, listingId) {
    if (!["e-just", "anu", "pharos"].includes(data.university) || !["room", "apartment", "shared"].includes(data.type) ||
        !["furnished", "semi", "empty"].includes(data.furniture)) return null;
    const text = (v) => String(v).trim();
    return new Listing({ ...data, id: listingId, owner_id: ownerId, title: text(data.title), description: text(data.description),
      address: text(data.address), price: Number(data.price), distance: Number(data.distance) });
  }
  createListing(ownerId, data) {
    const listing = this.build(ownerId, data);
    listing?.create();
    return listing;
  }
  updateListing(listingId, data, ownerId) { return Boolean(this.build(ownerId, data, listingId)?.update()); }
  owned(listingId, ownerId) { const l = Listing.find(listingId); return l?.ownerId === ownerId ? l : null; }
  deleteListing(listingId, ownerId) { this.owned(listingId, ownerId)?.delete(); }
  markAsRented(listingId, ownerId) { this.owned(listingId, ownerId)?.markAsRented(); }
  reviewListing(listingId, decision, adminId, notes) {
    const listing = Listing.find(listingId);
    if (!listing) return;
    listing.changeStatus(decision);
    new ModerationRecord({ listingId: listing.listingId, adminId, decision, notes }).recordDecision();
  }
}
const listingService = new ListingService();

class FavoriteService {
  addFavorite(studentId, listingId) { new Favorite(studentId, listingId).add(); }
  removeFavorite(studentId, listingId) { new Favorite(studentId, listingId).remove(); }
  getFavorites(studentId) {
    return all("SELECT l.* FROM favorites f JOIN listings l ON l.id=f.listing_id WHERE f.student_id=? AND l.status='approved'", studentId);
  }
}
const favoriteService = new FavoriteService();

class ReportService {
  submitReport(reporterId, listingId, reason) { // returns false if already reported
    if (get("SELECT id FROM reports WHERE listing_id=? AND reporter_id=? AND outcome IS NULL", listingId, reporterId)) return false;
    new Report({ listingId, reporterId, reason }).submit();
    return true;
  }
  handleReport(reportId, action) { new Report({ reportId }).updateStatus(action); }
}
const reportService = new ReportService();

class MessagingService {
  startConversation(studentId, ownerId, listingId) { return new Conversation({ studentId, ownerId, listingId }).createConversation(); }
  sendMessage(conversationId, content, senderId) { new Message({ conversationId, content, senderId }).send(); }
  getConversationMessages(conversationId, readerId) {
    const messages = new Conversation({ conversationId }).getMessages();
    messages.filter((m) => m.senderId !== readerId && !m.isRead).forEach((m) => m.markAsRead());
    return messages;
  }
}
const messagingService = new MessagingService();

class MapService {
  getLocation(latitude, longitude) { return latitude != null && longitude != null ? `${latitude},${longitude}` : null; }
  displayListingLocation(listingId) { // coordinates if we have them, otherwise the address
    const l = Listing.find(listingId);
    return "https://www.google.com/maps?output=embed&q=" + encodeURIComponent(this.getLocation(l.latitude, l.longitude) ?? l.address);
  }
}
const mapService = new MapService();


// ==================== USERS ====================
class User { // abstract
  #passwordHash;
  constructor(row) {
    if (new.target === User) throw new Error("User is abstract");
    Object.assign(this, { userId: row.id, fullName: row.name, email: row.email, phoneNumber: row.phone,
      status: row.active === 0 ? "suspended" : "active", createdAt: row.created_at, role: row.role });
    this.#passwordHash = row.password;
  }
  get id() { return this.userId; }
  register(password) {
    this.userId = Number(run("INSERT INTO users (name,email,password,role,phone,created_at) VALUES (?,?,?,?,?,CURRENT_TIMESTAMP)",
      this.fullName, this.email, hashPassword(password), this.role, this.phoneNumber).lastInsertRowid);
    return this.userId;
  }
  login(email, password) { return this.status === "active" && email === this.email && checkPassword(password, this.#passwordHash); }
  logout(sessions, token) { sessions.delete(token); }
  updateProfile({ name, phone, show_phone }) {
    this.fullName = name.trim();
    this.phoneNumber = String(phone ?? "").trim();
    run("UPDATE users SET name=?, phone=?, show_phone=? WHERE id=?", this.fullName, this.phoneNumber, show_phone ? 1 : 0, this.userId);
  }
  // What the browser receives: never the password hash.
  toJSON() { return { id: this.userId, name: this.fullName, email: this.email, role: this.role, phone: this.phoneNumber, show_phone: this.phoneVisible ? 1 : 0 }; }
}

class Student extends User {
  browseListings() { return listingService.searchListings({}); }
  searchListings(criteria) { return listingService.searchListings(criteria); }
  viewListingDetails(listingId) { return listingService.getListingDetails(listingId); }
  addFavorite(listingId) { favoriteService.addFavorite(this.userId, listingId); }
  removeFavorite(listingId) { favoriteService.removeFavorite(this.userId, listingId); }
  messageOwner(ownerId, content, listingId) {
    const chat = messagingService.startConversation(this.userId, ownerId, listingId);
    if (content) messagingService.sendMessage(chat.conversationId, content, this.userId);
    return chat;
  }
  reportListing(listingId, reason) { return reportService.submitReport(this.userId, listingId, reason); }
}

class Owner extends User {
  constructor(row) { super(row); this.phoneVisible = Boolean(row.show_phone); }
  createListing(data) { return listingService.createListing(this.userId, data); }
  editListing(listingId, data) { return listingService.updateListing(listingId, data, this.userId); }
  deleteListing(listingId) { listingService.deleteListing(listingId, this.userId); }
  uploadPhoto(listingId, photos) { photoService.replacePhotos(listingId, photos); }
  replyToMessage(messageId, content) {
    const chat = get("SELECT c.id FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE m.id=? AND c.owner_id=?", messageId, this.userId);
    if (chat) messagingService.sendMessage(chat.id, content, this.userId);
  }
  setPhoneVisibility(visible) { this.phoneVisible = Boolean(visible); run("UPDATE users SET show_phone=? WHERE id=?", visible ? 1 : 0, this.userId); }
  markAsRented(listingId) { listingService.markAsRented(listingId, this.userId); }
}

class Administrator extends User {
  manageUsers() { return all("SELECT id,name,email,role,active FROM users WHERE role!='admin'"); }
  suspendUser(userId, suspended = true) { run("UPDATE users SET active=? WHERE id=? AND role!='admin'", suspended ? 0 : 1, userId); }
  reviewListing(listingId, decision, notes) { listingService.reviewListing(listingId, decision, this.userId, notes); }
  handleReport(reportId, action) { reportService.handleReport(reportId, action); }
}


// ==================== LOGIN ====================
const CLASSES = { student: Student, owner: Owner, admin: Administrator };
const create = (row) => row && new CLASSES[row.role](row); // picks the right subclass

class AuthService {
  sessions = new Map(); // token -> user id
  findUser(userId) { return create(get("SELECT * FROM users WHERE id=? AND active=1", userId)) ?? null; }
  registerUser({ name, email, password, role, phone }) {
    return new CLASSES[role]({ name, email, role, phone, active: 1 }).register(password);
  }
  authenticate(email, password) {
    const user = create(get("SELECT * FROM users WHERE email=?", email));
    return user?.login(email, password) ? user : null;
  }
  logout(token) { this.findUser(this.sessions.get(token) ?? 0)?.logout(this.sessions, token); }
}
const authService = new AuthService();

module.exports = {
  ListingPhoto,
  Listing,
  ModerationRecord,
  Message,
  Conversation,
  Favorite,
  Report,
  photoService,
  listingService,
  favoriteService,
  reportService,
  messagingService,
  mapService,
  User,
  Student,
  Owner,
  Administrator,
  authService,
};
