const reports = require("../dataAccess/reportRepository");
const listings = require("../dataAccess/listingRepository");
const Report = require("../models/Report");
const { check, clean } = require("./errors");

class ReportService {
  submitReport(studentId, listingId, reason) {
    check(clean(reason), 400, "Write a reason");
    check(listings.findById(listingId), 404, "Listing not found");
    check(!reports.hasOpen(studentId, listingId), 400, "You already reported this listing");
    new Report({ studentId, listingId, reason: clean(reason) }).submit();
  }
  handleReport(reportId, action) {
    const report = reports.findById(reportId);
    check(report, 404, "Report not found");
    report.description = clean(action) || "reviewed"; // the admin's outcome
    report.updateStatus("closed");
  }
  getOpenReports() { return reports.findOpen().map((r) => ({ id: r.reportId, title: r.title, reason: r.reason })); }
  // About page contact form
  saveContact(fields) {
    const text = Object.values(fields).map(clean).filter(Boolean).join(" | ").slice(0, 1000);
    check(text, 400, "Write a message first");
    reports.insertContact(text);
  }
  getContacts() { return reports.findContacts(); }
}
module.exports = new ReportService();
