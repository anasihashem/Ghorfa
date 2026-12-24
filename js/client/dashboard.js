// One dashboard page that shows different things for each role.
const content = $("#content");
const button = (action, id, label) => `<button class="btn" data-action="${action}" data-id="${id}">${label}</button>`;
const row = (text, buttons) => `<p>${text} ${buttons}</p>`;
const option = (values) => values.map((v) => `<option value="${v}">${v}</option>`).join("");
let mine = [], editing = null;

const listingForm = `
  <h2 id="form-title">Add a listing</h2>
  <form id="listing-form" novalidate>
    <p><input class="input" name="title" placeholder="Title" required></p>
    <p><input class="input" name="description" placeholder="Description" required></p>
    <p><select class="input" name="university">${option(["e-just", "anu", "pharos"])}</select></p>
    <p><select class="input" name="type">${option(["room", "apartment", "shared"])}</select></p>
    <p><select class="input" name="furniture">${option(["furnished", "semi", "empty"])}</select></p>
    <p><input class="input" name="price" type="number" min="1" placeholder="Price per month (EGP)" required></p>
    <p><input class="input" name="distance" type="number" min="0" placeholder="Distance to campus (m)" required></p>
    <p><input class="input" name="address" placeholder="Address" required></p>
    <p><label>Photos (up to 4) <input type="file" id="photo" multiple accept="image/png,image/jpeg,image/webp"></label></p>
    <button class="btn btn-primary">Send for review</button>
  </form>`;

async function show() {
  const me = await api("me");
  if (!me) return (location.href = "login.html");
  $("#hello").textContent = `Hello ${me.name} (${me.role})`;
  $("#chat-link").hidden = me.role === "admin";
  $(".sidebar-name").textContent = me.name;
  $(".sidebar-role").textContent = me.role;
  $(".sidebar .avatar").textContent = me.name[0];
  let html = "";

  if (me.role === "student") {
    const saved = await api("favorites");
    html = "<h2>Saved rooms</h2>" + (saved.length ? `<div class="rooms-grid">${saved.map((l) => `<div>${card(l)}${button("unsave", l.id, "Remove")}</div>`).join("")}</div>` : "<p>Nothing saved yet.</p>");
  }
  if (me.role === "owner") {
    mine = await api("my-listings");
    html = "<h2>My listings</h2>" + mine.map((l) => row(
      `<b>${safe(l.title)}</b> (${l.status}${l.rented ? ", rented" : ""}) ${safe(l.reason)}`,
      button("edit", l.id, "Edit") + button("rented", l.id, "Mark rented") + button("delete", l.id, "Delete"))).join("") + listingForm;
  }
  if (me.role === "admin") {
    const data = await api("admin");
    const listing = (l) => `<a href="room.html?id=${l.id}">${safe(l.title)}</a> (${l.price} EGP)`;
    html = "<h2>Waiting for approval</h2>" +
      data.pending.map((l) => row(listing(l), button("approved", l.id, "Approve") + button("rejected", l.id, "Reject"))).join("") +
      "<h2>Published</h2>" + data.approved.map((l) => row(listing(l), button("removed", l.id, "Remove"))).join("") +
      "<h2>Reports</h2>" + data.reports.map((r) => row(`${safe(r.title)}: ${safe(r.reason)}`, button("report", r.id, "Close"))).join("") +
      "<h2>Contact messages</h2>" + data.contacts.map((c) => row(safe(c.text), "")).join("") +
      "<h2>Users</h2>" + data.users.map((u) => row(`${safe(u.name)} · ${safe(u.email)} · ${u.role}`,
        button(u.active ? "block" : "unblock", u.id, u.active ? "Block" : "Unblock") + button("password", u.id, "Reset password"))).join("");
  }
  html += `<h2 id="profile-title">My profile</h2><form id="profile" novalidate>
    <p><input class="input" name="name" value="${safe(me.name)}" required></p>
    <p><input class="input" name="phone" value="${safe(me.phone)}" placeholder="Phone"></p>
    <p><label><input type="checkbox" name="show_phone" ${me.show_phone ? "checked" : ""}> Show my phone to everyone</label></p>
    <button class="btn">Save profile</button></form>`;
  if (me.role !== "admin") html += `<p><button class="link-button link-button-danger" data-action="close">Close my account</button></p>`;
  content.innerHTML = html;
  editing = null;
}

// What every button does.
const actions = {
  unsave: (id) => api("favorites/" + id, "DELETE"),
  rented: (id) => confirm("Mark as rented?") && api(`listings/${id}/rented`, "POST"),
  password: (id) => {
    const password = prompt("New temporary password (8+ characters)");
    return password && api(`admin/users/${id}/password`, "POST", { password });
  },
  delete: (id) => confirm("Delete this listing?") && api("listings/" + id, "DELETE"),
  approved: (id) => api("admin/listings/" + id, "POST", { status: "approved" }),
  rejected: (id) => api("admin/listings/" + id, "POST", { status: "rejected", reason: prompt("Reason?") }),
  removed: (id) => api("admin/listings/" + id, "POST", { status: "removed", reason: prompt("Reason?") }),
  report: (id) => api("admin/reports/" + id, "POST", { outcome: prompt("What did you decide?") }),
  block: (id) => api("admin/users/" + id, "POST", { active: false }),
  unblock: (id) => api("admin/users/" + id, "POST", { active: true }),
};

content.addEventListener("click", async (event) => {
  const { action, id } = event.target.dataset;
  if (!action) return;
  if (action === "edit") { // copy the listing into the form
    editing = mine.find((l) => l.id == id);
    const form = $("#listing-form");
    for (const field of form.elements) if (field.name) field.value = editing[field.name];
    $("#form-title").textContent = "Edit listing";
    return form.scrollIntoView();
  }
  if (action === "close") {
    if (!confirm("Close your account? Only the admin can open it again.")) return;
    await api("me/deactivate", "POST");
    return (location.href = "login.html");
  }
  await actions[action](id);
  show();
});

// Makes a photo smaller before sending it, so pages load fast.
async function shrink(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / image.width);
  const canvas = document.createElement("canvas");
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

content.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  if (form.id === "profile") {
    if (!checkForm(form, data, ["name", "phone"])) return;
    await api("me", "PUT", data);
  } else {
    if (!checkForm(form, data, ["title", "description", "address", "price", "distance"])) return;
    const files = [...$("#photo").files];
    if (files.length > 4) return alert("Choose up to 4 photos");
    data.photos = await Promise.all(files.map(shrink));
    await api(editing ? "listings/" + editing.id : "listings", editing ? "PUT" : "POST", data);
  }
  alert("Saved");
  show();
});

$("#logout").onclick = async (event) => {
  event.preventDefault(); await api("logout", "POST"); location.href = "login.html"; };
show();
