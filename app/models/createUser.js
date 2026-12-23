const Student = require("./Student");
const Owner = require("./Owner");
const Administrator = require("./Administrator");
const CLASSES = { student: Student, owner: Owner, admin: Administrator };
module.exports = (row) => new CLASSES[row.role](row);
