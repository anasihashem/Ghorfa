const repo = () => require("../dataAccess/messageRepository");
class Conversation {
  constructor({ conversationId, studentId, ownerId, listingId, createdAt }) {
    Object.assign(this, { conversationId, studentId, ownerId, listingId, createdAt });
  }
  createConversation() { repo().insertConversation(this.studentId, this.ownerId, this.listingId); }
  getMessages() { return repo().findMessages(this.conversationId); } // contains 0..* Message
  includes(userId) { return userId === this.studentId || userId === this.ownerId; }
}
module.exports = Conversation;
