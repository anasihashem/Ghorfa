const { User, service } = require("./User");

class Owner extends User {
  #phoneVisible;
  constructor(row) { super(row); this.#phoneVisible = Boolean(row.phoneVisible); }
  get role() { return "owner"; }
  get phoneVisible() { return this.#phoneVisible; }
  createListing(data) { return service("ListingService").createListing(this.userId, data); }
  editListing(listingId, data) { service("ListingService").updateListing(listingId, data, this.userId); }
  deleteListing(listingId) { service("ListingService").deleteListing(listingId, this.userId); }
  markAsRented(listingId) { service("ListingService").markAsRented(listingId, this.userId); }
  uploadPhoto(listingId, photo) { service("PhotoService").uploadPhoto(listingId, photo); }
  replyToMessage(messageId, content) {
    service("MessagingService").replyTo(messageId, content, this.userId);
  }
  setPhoneVisibility(visible) {
    this.#phoneVisible = Boolean(visible);
    service("AuthService").save(this);
  }
}
module.exports = Owner;
