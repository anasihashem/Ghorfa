// DATA ACCESS: the only folder that talks to the database. "?" values are filled safely.
const db = require("../../database/database");
module.exports = {
  all: (sql, ...values) => db.prepare(sql).all(...values),        // many rows
  get: (sql, ...values) => db.prepare(sql).get(...values),        // one row
  run: (sql, ...values) => db.prepare(sql).run(...values),        // insert / update / delete
};
