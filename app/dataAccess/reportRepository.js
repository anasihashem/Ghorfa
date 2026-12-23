const { all, get, run } = require("./query");
const Report = require("../models/Report");
module.exports = {
  findById: (id) => { const row = get("SELECT * FROM reports WHERE reportId=?", id); return row && new Report(row); },
  findOpen: () => all("SELECT r.*, l.title FROM reports r JOIN listings l ON l.listingId=r.listingId WHERE r.status='open'"),
  hasOpen: (studentId, listingId) => get("SELECT 1 FROM reports WHERE studentId=? AND listingId=? AND status='open'", studentId, listingId),
  insert: (r) => run("INSERT INTO reports (studentId,listingId,reason,description) VALUES (?,?,?,?)",
    r.studentId, r.listingId, r.reason, r.description),
  save: (r) => run("UPDATE reports SET status=?, description=? WHERE reportId=?", r.status, r.description, r.reportId),
  insertContact: (text) => run("INSERT INTO contacts (text) VALUES (?)", text),
  findContacts: () => all("SELECT * FROM contacts ORDER BY contactId DESC"),
};
