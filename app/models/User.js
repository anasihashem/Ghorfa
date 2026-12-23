// Abstract class. "#" means private (the "-" in the class diagram).
const { UserStatus } = require("./enums");
// Loaded only when used, so files do not require each other in a circle.
const service = (name) => require("../services/" + name);

class User {
  #userId; #fullName; #email; #passwordHash; #phoneNumber; #status; #createdAt;
  constructor(row) {
    if (new.target === User) throw new Error("User is abstract");
    this.#userId = row.userId; this.#fullName = row.fullName; this.#email = row.email;
    this.#passwordHash = row.passwordHash; this.#phoneNumber = row.phoneNumber ?? "";
    this.#status = row.status ?? UserStatus.ACTIVE; this.#createdAt = row.createdAt;
  }
  get userId() { return this.#userId; }
  get fullName() { return this.#fullName; }
  get email() { return this.#email; }
  get passwordHash() { return this.#passwordHash; }
  get phoneNumber() { return this.#phoneNumber; }
  get status() { return this.#status; }
  get createdAt() { return this.#createdAt; }
  get phoneVisible() { return false; }

  register() { return service("AuthService").registerUser(this); }
  login(email, password) { return service("AuthService").authenticate(email, password); }
  logout(token) { service("AuthService").logout(token); }
  updateProfile({ name, phone }) {
    this.#fullName = name;
    this.#phoneNumber = phone;
    service("AuthService").save(this);
  }
  setStatus(status) { this.#status = status; }
  setPasswordHash(hash) { this.#passwordHash = hash; }
  // What the web pages receive. The password is never included.
  toJSON() {
    return { id: this.#userId, name: this.#fullName, email: this.#email, role: this.role, phone: this.#phoneNumber,
      show_phone: this.phoneVisible ? 1 : 0, active: this.#status === UserStatus.ACTIVE ? 1 : 0 };
  }
}
module.exports = { User, service };
