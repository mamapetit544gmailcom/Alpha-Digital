// Règles du formulaire. Le navigateur vérifie aussi, mais seul ce contrôle compte vraiment.

// Doit rester identique aux choix de la liste dans public/index.html.
export const NEEDS = ["Alpha Starter", "Alpha Business", "Alpha Growth", "I'm not sure yet"];

const EMAIL = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\.]{2,}$/;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const clean = (value) => (typeof value === "string" ? value.replace(CONTROL_CHARS, "").trim() : "");

export function validateContact(body) {
  const data = {
    name: clean(body.name).replace(/\s+/g, " "),
    email: clean(body.email),
    need: clean(body.need),
    message: clean(body.message),
  };

  const errors = { ...checkName(data.name), ...checkEmail(data.email) };

  if (!NEEDS.includes(data.need)) errors.need = "Please choose an option from the list.";

  if (data.message.length < 10) errors.message = "Please write at least 10 characters.";
  else if (data.message.length > 5000) errors.message = "Please use 5,000 characters or fewer.";

  return Object.keys(errors).length ? { errors } : { data };
}

// Inscription (avec un nom) ou connexion (sans nom).
export function validateAccount(body) {
  const signingUp = body.name !== undefined;
  const name = signingUp ? clean(body.name).replace(/\s+/g, " ") : null;
  const email = clean(body.email).toLowerCase();
  const errors = { ...(signingUp && checkName(name)), ...checkEmail(email) };
  return Object.keys(errors).length ? { errors } : { data: { name, email } };
}

function checkName(name) {
  if (!name) return { name: "Please enter your name." };
  if (name.length > 100) return { name: "Please use 100 characters or fewer." };
}

function checkEmail(email) {
  if (email.length > 254 || !EMAIL.test(email)) return { email: "Please enter a valid email address." };
}
