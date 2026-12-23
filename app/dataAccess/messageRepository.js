const { all, get, run } = require("./query");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const toConversation = (row) => row && new Conversation(row);

module.exports = {
  findConversation: (id) => toConversation(get("SELECT * FROM conversations WHERE conversationId=?", id)),
  findByStudentAndListing: (s, l) => toConversation(get("SELECT * FROM conversations WHERE studentId=? AND listingId=?", s, l)),
  findForUser: (userId) => all(`SELECT c.*, l.title, s.fullName studentName, o.fullName ownerName FROM conversations c
    JOIN listings l ON l.listingId=c.listingId JOIN users s ON s.userId=c.studentId
    JOIN users o ON o.userId=c.ownerId WHERE ? IN (c.studentId, c.ownerId)`, userId),
  insertConversation: (s, o, l) => run("INSERT INTO conversations (studentId,ownerId,listingId) VALUES (?,?,?)", s, o, l),
  insertMessage: (conversationId, message) => run("INSERT INTO messages (conversationId,senderId,content) VALUES (?,?,?)",
    conversationId, message.senderId, message.content),
  findMessage: (id) => get("SELECT * FROM messages WHERE messageId=?", id),
  findMessages: (id) => all("SELECT * FROM messages WHERE conversationId=? ORDER BY messageId", id).map((r) => new Message(r)),
  markRead: (conversationId, readerId) => run("UPDATE messages SET isRead=1 WHERE conversationId=? AND senderId!=?", conversationId, readerId),
};
