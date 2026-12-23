// Test data. It is added only when the database is empty. All passwords: 12345678
const { get, run } = require("../app/dataAccess/query");
const { hashPassword } = require("../app/services/password");

module.exports = function seed() {
  if (get("SELECT userId FROM users")) return;
  const user = (name, email, role, phone = "", visible = 0) =>
    run("INSERT INTO users (fullName,email,passwordHash,role,phoneNumber,phoneVisible) VALUES (?,?,?,?,?,?)",
      name, email, hashPassword("12345678"), role, phone, visible);
  user("Admin", "admin@ghorfa.test", "admin");                        // id 1
  user("Mohamed S.", "owner@ghorfa.test", "owner", "01000000000", 1); // id 2
  user("Mona A.", "owner2@ghorfa.test", "owner", "01100000000");      // id 3
  user("Anas Ibrahim", "student@ghorfa.test", "student");             // id 4
  user("Sara Ali", "student2@ghorfa.test", "student");                // id 5

  for (let i = 1; i <= 15; i++)
    run(`INSERT INTO listings (ownerId,title,description,price,propertyType,furnitureCondition,address,
         latitude,longitude,university,distance,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      i % 2 ? 2 : 3, `Test room ${i}, Hay ${(i % 7) + 1}`, "Test listing: clean, quiet and close to campus.",
      1500 + i * 250, ["room", "apartment", "shared"][i % 3], ["furnished", "semi", "empty"][i % 3],
      "Borg El Arab, Alexandria", 30.86 + i / 1000, 29.59, "e-just", 300 + i * 150,
      i === 15 ? "pending" : "approved");

  run("INSERT INTO favorites (studentId,listingId) VALUES (4,1), (4,2)");
  run("INSERT INTO conversations (studentId,ownerId,listingId) VALUES (4,2,1), (5,3,2)");
  run("INSERT INTO messages (conversationId,senderId,content) VALUES (1,4,?), (1,2,?), (2,5,?)",
    "Hi! Is the room still available?", "Hello Anas, yes it is.", "Is there a balcony?");
  run("INSERT INTO reports (studentId,listingId,reason) VALUES (5,3,?)", "Test report: wrong price");
  run("INSERT INTO contacts (text) VALUES (?)", "Test visitor | visitor@ghorfa.test | How do I add my room?");
};
