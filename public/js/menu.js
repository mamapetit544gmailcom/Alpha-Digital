// Ouvre et ferme le menu sur téléphone.
const button = document.querySelector(".menu-button");
const menu = document.getElementById("menu");

const setOpen = (open) => button.setAttribute("aria-expanded", String(open));

button.addEventListener("click", () => setOpen(button.getAttribute("aria-expanded") !== "true"));
menu.addEventListener("click", (event) => {
  if (event.target.closest("a")) setOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
    setOpen(false);
    button.focus();
  }
});

// Montre "My account" ou "Log in" selon la dernière visite. Le serveur, lui, vérifie toujours la session.
const signedIn = localStorage.getItem("signed-in") === "1";
for (const link of document.querySelectorAll("[data-signed-in]")) link.hidden = !signedIn;
for (const link of document.querySelectorAll("[data-signed-out]")) link.hidden = signedIn;
