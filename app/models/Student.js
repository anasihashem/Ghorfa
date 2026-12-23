const { User, service } = require("./User");

class Student extends User {
  get role() { return "student"; }
  browseListings(page) { return service("ListingService").searchListings({ page }); }
  searchListings(criteria) { return service("ListingService").searchListings(criteria); }
  viewListingDetails(listingId) { return service("ListingService").getListingDetails(listingId, this); }
  addFavorite(listingId) { service("FavoriteService").addFavorite(this.userId, listingId); }
  removeFavorite(listingId) { service("FavoriteService").removeFavorite(this.userId, listingId); }
  messageOwner(ownerId, content, listingId) {
    const messaging = service("MessagingService");
    const conversation = messaging.startConversation(this.userId, ownerId, listingId);
    if (content !== undefined) messaging.sendMessage(conversation.conversationId, content, this.userId);
    return conversation;
  }
  reportListing(listingId, reason) { service("ReportService").submitReport(this.userId, listingId, reason); }
}
module.exports = Student;
