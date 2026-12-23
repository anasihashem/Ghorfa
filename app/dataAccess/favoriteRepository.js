const { all, run } = require("./query");
module.exports = {
  insert: (studentId, listingId) => run("INSERT OR IGNORE INTO favorites (studentId,listingId) VALUES (?,?)", studentId, listingId),
  delete: (studentId, listingId) => run("DELETE FROM favorites WHERE studentId=? AND listingId=?", studentId, listingId),
  findByStudent: (studentId) => all("SELECT * FROM favorites WHERE studentId=?", studentId),
};
