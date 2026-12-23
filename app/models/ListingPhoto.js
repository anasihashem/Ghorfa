class ListingPhoto {
  constructor({ photoId, listingId, photoUrl, uploadedAt }) {
    Object.assign(this, { photoId, listingId, photoUrl, uploadedAt });
  }
  upload() { require("../dataAccess/listingRepository").insertPhoto(this.listingId, this.photoUrl); }
  delete() { require("../dataAccess/listingRepository").deletePhoto(this.photoId); }
}
module.exports = ListingPhoto;
