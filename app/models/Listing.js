const { ListingStatus } = require("./enums");

class Listing {
  #listingId; #ownerId; #status; #createdAt; #reason;
  constructor(row, photos = [], reason = "") {
    this.#listingId = row.listingId; this.#ownerId = row.ownerId; this.#status = row.status;
    this.#createdAt = row.createdAt; this.#reason = reason;
    const { title, description, price, rentalPeriod, propertyType, furnitureCondition, address,
      latitude, longitude, university, distance } = row;
    Object.assign(this, { title, description, price, rentalPeriod, propertyType, furnitureCondition,
      address, latitude, longitude, university, distance });
    this.photos = photos; // contains 0..* ListingPhoto
  }
  get listingId() { return this.#listingId; }
  get ownerId() { return this.#ownerId; }
  get status() { return this.#status; }

  create() { this.#status = ListingStatus.PENDING; }           // new listings wait for review
  update(data) { Object.assign(this, data); this.#status = ListingStatus.PENDING; }
  delete() { this.#status = ListingStatus.REMOVED; }            // kept, but hidden
  markAsRented() { this.#status = ListingStatus.RENTED; }
  changeStatus(status) { this.#status = status; }
  getDetails() { return this.toJSON(); }
  toJSON() {
    const rented = this.#status === ListingStatus.RENTED;
    return { id: this.#listingId, owner_id: this.#ownerId, title: this.title, description: this.description,
      university: this.university, type: this.propertyType, furniture: this.furnitureCondition,
      price: this.price, rental_period: this.rentalPeriod, distance: this.distance, address: this.address,
      latitude: this.latitude, longitude: this.longitude, created_at: this.#createdAt, reason: this.#reason,
      status: rented ? ListingStatus.APPROVED : this.#status, rented: rented ? 1 : 0,
      photo: this.photos[0]?.photoUrl ?? "/imgs/room.png", photos: this.photos.map((p) => p.photoUrl) };
  }
}
module.exports = Listing;
