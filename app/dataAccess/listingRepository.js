const { all, get, run } = require("./query");
const Listing = require("../models/Listing");
const ListingPhoto = require("../models/ListingPhoto");
const ModerationRecord = require("../models/ModerationRecord");

function photosOf(listingId) {
  return all("SELECT * FROM listing_photos WHERE listingId=? ORDER BY photoId", listingId).map((r) => new ListingPhoto(r));
}
// A Listing "contains" photos (composition); the last admin note is its reason.
function toListing(row) {
  const last = get("SELECT notes FROM moderation_records WHERE listingId=? ORDER BY recordId DESC", row.listingId);
  return new Listing(row, photosOf(row.listingId), last?.notes);
}
const FIELDS = ["title", "description", "price", "propertyType", "furnitureCondition", "address", "university", "distance", "status"];

module.exports = {
  findById: (id) => { const row = get("SELECT * FROM listings WHERE listingId=?", id); return row && toListing(row); },
  findWhere: (condition, values = [], order = "listingId", paging = "") =>
    all(`SELECT * FROM listings WHERE ${condition} ORDER BY ${order} ${paging}`, ...values).map(toListing),
  insert: (ownerId, data) => Number(run(
    `INSERT INTO listings (ownerId,${FIELDS.join()}) VALUES (?,${FIELDS.map(() => "?")})`,
    ownerId, ...FIELDS.map((f) => data[f])).lastInsertRowid),
  save: (listing) => run(`UPDATE listings SET ${FIELDS.map((f) => f + "=?")} WHERE listingId=?`,
    ...FIELDS.map((f) => listing[f]), listing.listingId),

  photosOf,
  findPhoto: (photoId) => get("SELECT * FROM listing_photos WHERE photoId=?", photoId),
  insertPhoto: (listingId, url) => run("INSERT INTO listing_photos (listingId,photoUrl) VALUES (?,?)", listingId, url),
  deletePhoto: (photoId) => run("DELETE FROM listing_photos WHERE photoId=?", photoId),
  insertModeration: (adminId, listingId, record) => run(
    "INSERT INTO moderation_records (adminId,listingId,decision,notes) VALUES (?,?,?,?)",
    adminId, listingId, record.decision, record.notes),
};
