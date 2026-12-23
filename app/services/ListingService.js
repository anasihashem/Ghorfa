const listings = require("../dataAccess/listingRepository");
const Listing = require("../models/Listing");
const ModerationRecord = require("../models/ModerationRecord");
const { ListingStatus } = require("../models/enums");
const users = require("../dataAccess/userRepository");
const photoService = require("./PhotoService");
const { check, clean } = require("./errors");

// Checks the add/edit form and returns clean data.
function validate(body) {
  const data = {
    title: clean(body.title), description: clean(body.description), university: clean(body.university),
    propertyType: clean(body.type), furnitureCondition: clean(body.furniture), address: clean(body.address),
    price: Number(body.price), distance: Number(body.distance),
  };
  const allowed = ["e-just", "anu", "pharos"].includes(data.university) &&
    ["room", "apartment", "shared"].includes(data.propertyType) &&
    ["furnished", "semi", "empty"].includes(data.furnitureCondition);
  check(allowed && data.title && data.description && data.address && data.price > 0 && data.distance >= 0,
    400, "Please fill all fields correctly");
  return data;
}

class ListingService {
  // Search and filtering: all chosen filters must match.
  searchListings(criteria) {
    const where = ["status='approved'", "ownerId IN (SELECT userId FROM users WHERE status='active')"], values = [];
    const add = (condition, value) => { where.push(condition); values.push(value); };
    if (criteria.university) add("university=?", String(criteria.university));
    if (criteria["min-price"]) add("price>=?", Number(criteria["min-price"]));
    if (criteria["max-price"]) add("price<=?", Number(criteria["max-price"]));
    if (criteria.distance) add("distance<=?", Math.max(...[criteria.distance].flat().map(Number)));
    for (const [name, column] of [["type", "propertyType"], ["furniture", "furnitureCondition"]]) {
      if (!criteria[name]) continue;
      const picked = [criteria[name]].flat().map(String);
      where.push(`${column} IN (${picked.map(() => "?")})`);
      values.push(...picked);
    }
    const order = { "price-asc": "price", "price-desc": "price DESC" }[criteria.sort] || "distance";
    const page = Math.max(1, parseInt(criteria.page) || 1);
    return listings.findWhere(where.join(" AND "), [...values, (page - 1) * 12], order, "LIMIT 12 OFFSET ?");
  }
  getListingDetails(listingId, viewer) {
    const listing = listings.findById(listingId);
    const preview = viewer && (viewer.role === "admin" || viewer.userId === listing?.ownerId);
    check(listing && (preview || [ListingStatus.APPROVED, ListingStatus.RENTED].includes(listing.status)), 404, "Listing not found");
    const owner = users.findById(listing.ownerId);
    return { ...listing.getDetails(), owner_name: owner.fullName,
      phone: owner.phoneVisible ? owner.phoneNumber : null }; // phone only if the owner allows it
  }
  createListing(ownerId, body) {
    const data = validate(body);
    photoService.validate(body.photos);
    const listing = new Listing({ ...data, ownerId });
    listing.create();
    const listingId = listings.insert(ownerId, { ...data, status: listing.status });
    photoService.replacePhotos(listingId, body.photos);
    return listingId;
  }
  // Only the owner of a listing may change it.
  findOwned(listingId, ownerId) {
    const listing = listings.findById(listingId);
    check(listing && listing.ownerId === ownerId && listing.status !== ListingStatus.REMOVED, 404, "Listing not found");
    return listing;
  }
  updateListing(listingId, body, ownerId) {
    const listing = this.findOwned(listingId, ownerId);
    photoService.validate(body.photos);
    listing.update(validate(body));
    listings.save(listing);
    photoService.replacePhotos(listing.listingId, body.photos);
  }
  deleteListing(listingId, ownerId) {
    const listing = this.findOwned(listingId, ownerId);
    listing.delete();
    listings.save(listing);
  }
  markAsRented(listingId, ownerId) {
    const listing = this.findOwned(listingId, ownerId);
    check(listing.status === ListingStatus.APPROVED, 400, "Only approved listings can be rented");
    listing.markAsRented();
    listings.save(listing);
  }
  reviewListing(listingId, decision, adminId, notes) {
    const listing = listings.findById(listingId);
    check(listing, 404, "Listing not found");
    check(["approved", "rejected", "removed"].includes(decision), 400, "Wrong status");
    listing.changeStatus(decision);
    listings.save(listing);
    new ModerationRecord({ adminId, listingId: listing.listingId, decision, notes: clean(notes) }).recordDecision();
  }
  getOwnerListings(ownerId) { return listings.findWhere("ownerId=? AND status!='removed'", [ownerId]); }
  getByStatus(status) { return listings.findWhere("status=?", [status]); }
}
module.exports = new ListingService();
