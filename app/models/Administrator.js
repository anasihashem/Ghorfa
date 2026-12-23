const { User, service } = require("./User");

class Administrator extends User {
  get role() { return "admin"; }
  manageUsers() { return service("AuthService").listUsers(); }
  suspendUser(userId) { service("AuthService").setActive(userId, false); }
  reviewListing(listingId, decision, notes) { service("ListingService").reviewListing(listingId, decision, this.userId, notes); }
  handleReport(reportId, action) { service("ReportService").handleReport(reportId, action); }
}
module.exports = Administrator;
