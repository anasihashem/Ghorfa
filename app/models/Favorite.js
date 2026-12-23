class Favorite {
  constructor({ favoriteId, studentId, listingId, savedAt }) {
    Object.assign(this, { favoriteId, studentId, listingId, savedAt });
  }
  add() { require("../dataAccess/favoriteRepository").insert(this.studentId, this.listingId); }
  remove() { require("../dataAccess/favoriteRepository").delete(this.studentId, this.listingId); }
}
module.exports = Favorite;
