// "Image storage service (external)" in the architecture. For the demo it is a local folder.
// To use a real cloud service, only this file changes.
const fs = require("node:fs");
const crypto = require("node:crypto");
const FOLDER = __dirname + "/../../storage";

module.exports = {
  FOLDER,
  upload(dataUrl) {
    const [, type, base64] = dataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
    const name = crypto.randomUUID() + "." + type;
    fs.mkdirSync(FOLDER, { recursive: true });
    fs.writeFileSync(`${FOLDER}/${name}`, Buffer.from(base64, "base64"));
    return "/storage/" + name; // the database keeps only this link
  },
  delete(url) { fs.rmSync(FOLDER + "/" + url.split("/").pop(), { force: true }); },
};
