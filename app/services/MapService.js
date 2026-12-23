const listings = require("../dataAccess/listingRepository");
// Prepares the location; the browser loads the map from the external map service.
class MapService {
  getLocation(latitude, longitude) { return latitude && longitude ? `${latitude},${longitude}` : null; }
  displayListingLocation(listingId) {
    const listing = listings.findById(listingId);
    return listing && (this.getLocation(listing.latitude, listing.longitude) ?? listing.address);
  }
}
module.exports = new MapService();
