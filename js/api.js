// Connects the HTML pages to the backend. Each block runs only on its own page.
const $ = (selector) => document.querySelector(selector);
const inPages = location.pathname.includes("/pages/");
const page = (name) => (inPages ? "" : "pages/") + name;

// Send a request to the server and get JSON back.
async function api(url, method = "GET", body) {
  const res = await fetch("/api/" + url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) { alert(data.error); throw new Error(data.error); }
  return data;
}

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

// ----- login and register page -----
for (const id of ["login", "register"]) {
  const form = $("form#" + id);
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    await api(id, "POST", Object.fromEntries(new FormData(form)));
    location.href = "dashboard.html";
  });
}

// ----- home and search pages -----
async function showListings() {
  const grid = $(".rooms-grid");
  const params = new URLSearchParams(location.search);
  const sort = $("#sort");
  if (sort) {
    // Tick the filters that are in the address bar.
    document.querySelectorAll(".filters input, .filters select").forEach((input) => {
      if (input.type === "checkbox") input.checked = params.getAll(input.name).includes(input.value);
      else input.value = params.get(input.name) ?? (input.tagName === "SELECT" ? input.value : "");
    });
    sort.value = params.get("sort") || "nearest";
    sort.onchange = () => { params.set("sort", sort.value); location.search = params; };
  }
  const list = await api("listings?" + params);
  grid.innerHTML = (sort ? list : list.slice(0, 3)).map(card).join("") || "<p>No rooms match these filters.</p>";
  if (!sort) return;
  const current = Number(params.get("page")) || 1;
  $(".page-head p").textContent = `Page ${current}: ${list.length} places`;
  const go = (number, label) => {
    const link = document.createElement("a");
    const next = new URLSearchParams(params);
    next.set("page", number);
    link.href = "?" + next;
    link.className = "btn";
    link.textContent = label;
    $(".search-results").append(link);
  };
  if (current > 1) go(current - 1, "← Previous");
  if (list.length === 12) go(current + 1, "Next →");
}
if ($(".rooms-grid")) showListings();

// ----- room details page -----
async function showRoom() {
  const id = new URLSearchParams(location.search).get("id") || 1;
  const l = await api("listings/" + id);
  $(".room-title h1").textContent = l.title;
  $(".room-meta").textContent = `${l.distance} m from campus · ${l.address}`;
  $(".room-title .chips").innerHTML = `<li class="chip">${safe(l.type)}</li><li class="chip">${safe(l.furniture)}</li>`;
  document.querySelectorAll(".room-title .badge").forEach((b) => (b.textContent = l.rented ? "Rented" : "Available"));
  document.querySelectorAll(".room-tag, .breadcrumb [aria-current]").forEach((t) => (t.textContent = "GH-" + String(l.id).padStart(4, "0")));
  $(".breadcrumb li:nth-child(2)").textContent = l.title;
  $(".room-section .prose").textContent = l.description;
  const main = $(".gallery-main img");
  main.src = l.photo;
  $(".gallery-thumbs").innerHTML = l.photos.map((p, i) =>
    `<button type="button"><img src="${safe(p)}" alt="Photo ${i + 1}" width="100" height="72"></button>`).join("");
  document.querySelectorAll(".gallery-thumbs button").forEach((b, i) => (b.onclick = () => (main.src = l.photos[i])));
  $(".map iframe").src = "https://www.google.com/maps?output=embed&q=" + encodeURIComponent(l.map_query || l.address);
  $(".map + a").href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(l.map_query || l.address);
  document.querySelectorAll(".contact-card .price, .mobile-bar .price").forEach((p) => (p.textContent = l.price + " EGP / month"));
  $(".contact-note").textContent = "Monthly rent";
  $(".owner-name").textContent = l.owner_name;
  $(".owner-avatar").textContent = l.owner_name[0];
  $(".owner-meta").textContent = "Property owner";
  document.querySelectorAll('a[href^="tel:"]').forEach((a) => (l.phone ? (a.href = "tel:" + l.phone) : a.remove()));
  document.querySelectorAll('a[href="chat.html"]').forEach((a) => (a.onclick = async (event) => {
    event.preventDefault();
    const chat = await api("conversations", "POST", { listing_id: l.id });
    location.href = "chat.html?id=" + chat.id;
  }));
  const [save, report] = document.querySelectorAll(".link-button");
  save.onclick = async () => { await api("favorites/" + l.id, "POST"); save.textContent = "♥ Saved"; };
  report.onclick = async () => {
    const reason = prompt("Why are you reporting this listing?");
    if (reason) { await api(`listings/${l.id}/report`, "POST", { reason }); alert("Report sent"); }
  };
}
if ($(".room-layout")) showRoom();

// ----- chat page -----
async function showChat() {
  const me = await api("me");
  if (!me) return (location.href = "login.html");
  if (me.role === "admin") return (location.href = "dashboard.html"); // admins have no chats
  if (me.role === "owner") $(".sidebar-nav li").remove(); // owners have no saved rooms
  $(".sidebar-name").textContent = me.name;
  $(".sidebar-role").textContent = me.role;
  $(".sidebar .avatar").textContent = me.name[0];
  $(".sidebar-logout").onclick = async (e) => { e.preventDefault(); await api("logout", "POST"); location.href = "login.html"; };

  const chats = await api("conversations");
  const wanted = Number(new URLSearchParams(location.search).get("id"));
  const chat = chats.find((c) => c.id === wanted) || chats[0];
  if (!chat) return ($(".chat-panel").innerHTML = "<p>No chats yet.</p>");

  $(".conversations ul").innerHTML = chats.map((c) => `
    <li><a href="chat.html?id=${c.id}" class="conversation ${c.id === chat.id ? "conversation-active" : ""}">
      <span class="conversation-name">${safe(c.other)}</span>
      <span class="conversation-room">${safe(c.title)}</span></a></li>`).join("");
  $(".thread-name").textContent = chat.other;
  $(".thread-header .avatar").textContent = chat.other[0];
  $(".thread-room").textContent = chat.title;
  $(".thread-header a").href = "room.html?id=" + chat.listing_id;

  const load = async () => {
    const messages = await api(`conversations/${chat.id}/messages`);
    $(".messages").innerHTML = messages.map((m) =>
      `<p class="message message-${m.sender_id === me.id ? "me" : "them"}">${safe(m.body)}</p>`).join("");
  };
  $(".composer").onsubmit = async (event) => {
    event.preventDefault();
    await api(`conversations/${chat.id}/messages`, "POST", { body: $("#message").value });
    $("#message").value = "";
    load();
  };
  load();
  setInterval(load, 5000); // check for new messages every 5 seconds
}
if ($(".chat-panel")) showChat();

// ----- every page: show "Dashboard" instead of "Log in" after logging in -----
api("me").then((me) => {
  if (!me) return;
  document.querySelectorAll('.header a[href*="login.html"]').forEach((a, i) => {
    if (i > 0) return a.remove();
    a.href = page("dashboard.html");
    a.textContent = "Dashboard";
  });
});

// ----- login page: forgotten password -----
$(".auth-forgot")?.addEventListener("click", (event) => {
  event.preventDefault();
  alert("Email the Ghorfa admin (admin@ghorfa.test) to get a temporary password.");
});

// ----- about page: contact form -----
$(".contact-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  await api("contact", "POST", Object.fromEntries(new FormData(event.target)));
  event.target.reset();
  alert("Message sent");
});
