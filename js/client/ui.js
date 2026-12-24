// Page behaviour and helpers shared by every page (no server requests here).
const $ = (selector) => document.querySelector(selector);
const inPages = location.pathname.includes("/pages/");
const page = (name) => (inPages ? "" : "pages/") + name;

// Makes user text safe to put inside HTML.
const safe = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const image = (photo) => (photo.startsWith("/") ? photo : safe(photo));

const card = (l) => `
  <article class="room-card">
    <div class="room-card-image"><img src="${image(l.photo)}" alt="" width="400" height="200"></div>
    <div class="room-card-body">
      <div class="room-card-head"><h3>${safe(l.title)}</h3></div>
      <p class="room-card-meta">${l.distance} m from campus</p>
      <ul class="chips"><li class="chip">${safe(l.type)}</li><li class="chip">${safe(l.furniture)}</li></ul>
      <div class="room-card-footer">
        <p class="price">${l.price} EGP <small>/ month</small></p>
        <a href="${page("room.html")}?id=${l.id}" class="room-card-link">View room →</a>
      </div>
    </div>
  </article>`;

// Client-side validation
function checkForm(form, data, fields) {
  const errors = validate(data, fields);
  form.querySelectorAll(".field-error").forEach((el) => el.remove());
  for (const [name, message] of Object.entries(errors)) {
    const note = document.createElement("small");
    note.className = "field-error";
    note.textContent = message;
    const input = form.elements[name];
    input ? input.after(note) : form.append(note);
  }
  return Object.keys(errors).length === 0;
}

// ----- mobile menu -----
const menuBtn = document.querySelector(".menu-btn");
const menu = document.getElementById("header-menu");

if (menuBtn && menu) {
    menuBtn.addEventListener("click", () => {
        const isOpen = menu.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", isOpen);
    });
}
