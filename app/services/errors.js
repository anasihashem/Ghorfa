// A rule was broken: the server replies with this status code and message.
class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const check = (condition, status, message) => { if (!condition) throw new AppError(status, message); };
const clean = (value) => String(value ?? "").trim();
module.exports = { AppError, check, clean };
