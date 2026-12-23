// Passwords are saved as "salt:hash", never as plain text.
const crypto = require("node:crypto");
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  return salt + ":" + crypto.scryptSync(password, salt, 32).toString("hex");
}
const checkPassword = (password, saved) => hashPassword(password, saved.split(":")[0]) === saved;
module.exports = { hashPassword, checkPassword };
