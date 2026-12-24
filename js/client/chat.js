// Chat page behaviour. Messages travel from the server as XML.
function getXML(url) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", "/api/" + url);
    xhr.onload = () => {
      const xml = xhr.responseXML;
      if (xhr.status !== 200 || !xml || xml.querySelector("parsererror")) reject(new Error("Could not load messages"));
      else resolve(xml);
    };
    xhr.onerror = () => reject(new Error("No connection"));
    xhr.send();
  });
}

// Turns the XML document into a normal array of objects.
const parseMessages = (xml) => [...xml.querySelectorAll("message")].map((node) => ({
  senderId: Number(node.getAttribute("sender")),
  body: node.textContent,
}));

async function showChat() {
  const me = await api("me");
  if (!me) return (location.href = "login.html");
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
    const messages = parseMessages(await getXML(`conversations/${chat.id}/messages`));
    $(".messages").innerHTML = messages.map((m) =>
      `<p class="message message-${m.senderId === me.id ? "me" : "them"}">${safe(m.body)}</p>`).join("");
  };
  $(".composer").onsubmit = async (event) => {
    event.preventDefault();
    const data = { message: $("#message").value };
    if (!checkForm(event.target, data, ["message"])) return;
    await api(`conversations/${chat.id}/messages`, "POST", { body: data.message });
    $("#message").value = "";
    load();
  };
  load();
  setInterval(load, 5000);
}
showChat();
