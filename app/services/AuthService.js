const crypto = require("node:crypto");
const users = require("../dataAccess/userRepository");
const { UserStatus } = require("../models/enums");
const { hashPassword, checkPassword } = require("./password");
const { check, clean } = require("./errors");

const sessions = new Map();  // token -> userId
const attempts = new Map();  // email -> wrong tries

class AuthService {
  registerUser(userData) {
    const fullName = clean(userData.name), email = clean(userData.email).toLowerCase();
    const password = String(userData.password ?? ""), role = userData.role;
    check(fullName && email.includes("@") && password.length >= 8, 400, "Fill all fields (password: 8+ characters)");
    check(["student", "owner"].includes(role), 400, "Choose student or owner");
    check(!users.findByEmail(email), 400, "This email is already registered");
    const userId = users.insert({ fullName, email, role, passwordHash: hashPassword(password), phoneNumber: clean(userData.phone) });
    return this.startSession(userId);
  }
  authenticate(email, password) {
    email = clean(email).toLowerCase();
    let tries = attempts.get(email);
    if (!tries || tries.until < Date.now()) tries = { count: 0, until: Date.now() + 5 * 60000 };
    check(tries.count < 5, 429, "Too many tries, wait 5 minutes");
    const user = users.findByEmail(email);
    const correct = user && user.status === UserStatus.ACTIVE && checkPassword(String(password), user.passwordHash);
    if (!correct) attempts.set(email, { ...tries, count: tries.count + 1 });
    check(correct, 401, "Wrong email or password");
    attempts.delete(email);
    return this.startSession(user.userId);
  }
  startSession(userId) {
    const token = crypto.randomBytes(24).toString("hex");
    sessions.set(token, userId);
    return token;
  }
  userFromToken(token) {
    const user = users.findById(sessions.get(token) ?? 0);
    return user?.status === UserStatus.ACTIVE ? user : null;
  }
  logout(token) { sessions.delete(token); }
  save(user) { users.save(user); }
  listUsers() { return users.findAll(); }
  setActive(userId, active) {
    const user = users.findById(userId);
    check(user && user.role !== "admin", 404, "User not found");
    user.setStatus(active ? UserStatus.ACTIVE : UserStatus.SUSPENDED);
    users.save(user);
  }
  resetPassword(userId, password) {
    const user = users.findById(userId);
    check(String(password ?? "").length >= 8, 400, "Password must be 8+ characters");
    check(user && user.role !== "admin", 404, "User not found");
    user.setPasswordHash(hashPassword(String(password)));
    users.save(user);
  }
}
module.exports = new AuthService(); // one shared object
