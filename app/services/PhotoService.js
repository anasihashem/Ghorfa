const listings = require("../dataAccess/listingRepository");
const ListingPhoto = require("../models/ListingPhoto");
const imageStorage = require("../external/ImageStorage");
const { check } = require("./errors");
const PHOTO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

class PhotoService {
  validate(photos = []) {
    check(Array.isArray(photos) && photos.length <= 4 && photos.every((p) => PHOTO.test(p) && p.length < 2_800_000),
      400, "Photos must be up to 4 JPG, PNG or WEBP images (2 MB each)");
  }
  uploadPhoto(listingId, file) {
    this.validate([file]);
    new ListingPhoto({ listingId, photoUrl: imageStorage.upload(file) }).upload();
  }
  deletePhoto(photoId) {
    const row = listings.findPhoto(photoId);
    if (!row) return;
    imageStorage.delete(row.photoUrl);
    new ListingPhoto(row).delete();
  }
  // New photos replace the old ones. No new photos: keep the old ones.
  replacePhotos(listingId, photos = []) {
    if (!photos.length) return;
    listings.photosOf(listingId).forEach((p) => this.deletePhoto(p.photoId));
    photos.forEach((p) => this.uploadPhoto(listingId, p));
  }
}
module.exports = new PhotoService();
