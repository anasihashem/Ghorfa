const favorites = require("../dataAccess/favoriteRepository");
const listings = require("../dataAccess/listingRepository");
const Favorite = require("../models/Favorite");
const { check } = require("./errors");

class FavoriteService {
  addFavorite(studentId, listingId) {
    check(listings.findById(listingId)?.status === "approved", 404, "Listing not found");
    new Favorite({ studentId, listingId }).add(); // the database blocks duplicates
  }
  removeFavorite(studentId, listingId) { new Favorite({ studentId, listingId }).remove(); }
  getFavorites(studentId) {
    return favorites.findByStudent(studentId).map((f) => listings.findById(f.listingId))
      .filter((l) => l && l.status === "approved");
  }
}
module.exports = new FavoriteService();
