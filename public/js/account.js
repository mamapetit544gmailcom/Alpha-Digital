// Page My account : affiche les données que le serveur donne pour la session ouverte.
import { post } from "./forms.js";

const status = document.getElementById("account-status");
const byId = (id) => document.getElementById(id);

function leave() {
  localStorage.removeItem("signed-in");
  location.replace("/login");
}

function showRequest(request) {
  // textContent affiche le texte tel quel : il ne peut jamais devenir du code.
  const item = document.createElement("li");
  const title = document.createElement("h3");
  const date = document.createElement("time");
  const message = document.createElement("p");
  title.textContent = request.need;
  date.dateTime = request.created_at;
  date.textContent = new Date(request.created_at).toLocaleDateString("en", { dateStyle: "long" });
  message.textContent = request.message;
  item.append(title, date, message);
  return item;
}

async function load() {
  try {
    const response = await fetch("/api/me");
    if (response.status === 401) return leave();
    if (!response.ok) throw new Error("server");
    const { name, email, requests } = await response.json();
    localStorage.setItem("signed-in", "1");
    byId("account-title").textContent = `Hello, ${name}`;
    byId("account-email").textContent = email;
    byId("requests").replaceChildren(...requests.map(showRequest));
    byId("no-requests").hidden = requests.length > 0;
    byId("account").hidden = false;
    status.hidden = true;
  } catch {
    status.textContent = "We couldn't load your account. Please refresh the page.";
  }
}

byId("logout").addEventListener("click", async () => {
  try {
    const result = await post("/api/auth/logout", {});
    if (!result.ok) throw new Error("server");
    leave();
  } catch {
    status.textContent = "You're still logged in. Please try again.";
    status.hidden = false;
  }
});

load();
