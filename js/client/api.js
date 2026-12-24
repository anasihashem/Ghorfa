// Connects the HTML pages to the backend. Each block runs only on its own page.
// Send a request to the server and get JSON back.
async function api(url, method = "GET", body) {
  const res = await fetch("/api/" + url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: "The server sent a bad answer" })); // safe parsing
  if (!res.ok) { alert(data.error); throw new Error(data.error); }
  return data;
}

// ----- login and register page -----
for (const id of ["login", "register"]) {
  const form = $("form#" + id);
  if (form) form.noValidate = true; // show our messages, not the browser's
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    // Login only checks the email
    if (!checkForm(form, data, id === "login" ? ["email"] : ["name", "email", "password", "phone"])) return;
    await api(id, "POST", data);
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
  const thumbs = document.querySelectorAll(".gallery-thumbs button");
  thumbs.forEach((b, i) => (b.onclick = () => {
    main.src = l.photos[i];
    thumbs.forEach((t) => t.removeAttribute("aria-current"));
    b.setAttribute("aria-current", "true"); // highlight the chosen photo
  }));
  $(".map iframe").src = l.map;
  $(".map + a").href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(l.address);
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
if ($(".contact-form")) $(".contact-form").noValidate = true;
$(".contact-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target));
  if (!checkForm(event.target, data, ["name", "email", "message"])) return;
  await api("contact", "POST", data);
  event.target.reset();
  alert("Message sent");
});
