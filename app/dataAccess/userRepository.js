const { all, get, run } = require("./query");
const createUser = require("../models/createUser"); // turns a row into Student / Owner / Administrator

const toUser = (row) => row && createUser(row);
module.exports = {
  findById: (id) => toUser(get("SELECT * FROM users WHERE userId=?", id)),
  findByEmail: (email) => toUser(get("SELECT * FROM users WHERE email=?", email)),
  findAll: () => all("SELECT * FROM users WHERE role!='admin'").map(createUser),
  insert: (u) => Number(run("INSERT INTO users (fullName,email,passwordHash,role,phoneNumber) VALUES (?,?,?,?,?)",
    u.fullName, u.email, u.passwordHash, u.role, u.phoneNumber).lastInsertRowid),
  save: (u) => run("UPDATE users SET fullName=?,phoneNumber=?,phoneVisible=?,status=?,passwordHash=? WHERE userId=?",
    u.fullName, u.phoneNumber, u.phoneVisible ? 1 : 0, u.status, u.passwordHash, u.userId),
};
