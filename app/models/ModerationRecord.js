class ModerationRecord {
  constructor({ recordId, adminId, listingId, decision, notes = "", reviewedAt }) {
    Object.assign(this, { recordId, adminId, listingId, decision, notes, reviewedAt });
  }
  recordDecision() { require("../dataAccess/listingRepository").insertModeration(this.adminId, this.listingId, this); }
}
module.exports = ModerationRecord;
