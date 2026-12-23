const { ReportStatus } = require("./enums");
const repo = () => require("../dataAccess/reportRepository");
class Report {
  constructor({ reportId, studentId, listingId, reason, description = "", status = ReportStatus.OPEN, createdAt }) {
    Object.assign(this, { reportId, studentId, listingId, reason, description, status, createdAt });
  }
  submit() { repo().insert(this); }
  updateStatus(status) { this.status = status; repo().save(this); }
}
module.exports = Report;
