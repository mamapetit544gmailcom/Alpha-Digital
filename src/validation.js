// Règles du formulaire. Le navigateur vérifie aussi, mais seul ce contrôle compte vraiment.

// Doit rester identique aux choix de la liste dans public/index.html.
export const NEEDS = ["Alpha Starter", "Alpha Business", "Alpha Growth", "I'm not sure yet"];

const EMAIL = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\.]{2,}$/;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const clean = (value) => (typeof value === "string" ? value.replace(CONTROL_CHARS, "").trim() : "");

export function validateContact(body) {
  const input = body && typeof body === "object" ? body : {};
  const data = {
    name: clean(input.name).replace(/\s+/g, " "),
    email: clean(input.email),
    need: clean(input.need),
    message: clean(input.message),
  };

  const errors = {};
  if (!data.name) errors.name = "Please enter your name.";
  else if (data.name.length > 100) errors.name = "Please use 100 characters or fewer.";

  if (data.email.length > 254 || !EMAIL.test(data.email)) {
    errors.email = "Please enter a valid email address.";
  }

  if (!NEEDS.includes(data.need)) errors.need = "Please choose an option from the list.";

  if (data.message.length < 10) errors.message = "Please write at least 10 characters.";
  else if (data.message.length > 5000) errors.message = "Please use 5,000 characters or fewer.";

  return Object.keys(errors).length ? { errors } : { data };
}
