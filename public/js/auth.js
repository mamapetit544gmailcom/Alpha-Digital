// Pages Log in et Create an account : email, puis code à six chiffres.
import { checkFields, post, showFieldErrors, showStatus, whileSending } from "./forms.js";
import { createCheck } from "./turnstile.js";

const MESSAGES = {
  invalid: "Please check the fields marked in red.",
  robot: "We couldn't confirm that you're not a robot. Please try the check again.",
  too_many: "Too many codes were requested. Please try again in an hour.",
  email_unavailable: "Accounts aren't open yet. Please use the contact form for now.",
  code: "This code is wrong or has expired. Check it, or ask for a new one.",
  other: "Something went wrong. Please try again.",
};

const emailForm = document.getElementById("email-form");
const codeForm = document.getElementById("code-form");
const signingUp = Boolean(document.getElementById("a-name"));
const check = createCheck(emailForm, "account", (text) => showStatus(text, true));

emailForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter ?? emailForm.querySelector("button");
  if (button.disabled) return;
  showStatus("", false);

  const errors = checkFields(emailForm);
  showFieldErrors(emailForm, errors);
  if (Object.keys(errors).length) return showStatus(MESSAGES.invalid, true);
  if (!check.token) {
    showStatus("Please wait for the anti-robot check to finish, then try again.", true);
    return check.load();
  }

  await whileSending(button, async () => {
    try {
      const email = document.getElementById("a-email").value.trim();
      const result = await post("/api/auth/code", {
        email,
        ...(signingUp && { name: document.getElementById("a-name").value }),
        turnstileToken: check.token,
      });
      if (!result.ok) {
        showStatus(MESSAGES[result.error] ?? MESSAGES.other, true);
        if (result.fields) showFieldErrors(emailForm, result.fields);
        return;
      }
      document.getElementById("code-intro").textContent = signingUp
        ? `We sent a code to ${email}. It works for 10 minutes.`
        : `If ${email} has an account, a code is on its way. It works for 10 minutes.`;
      emailForm.hidden = true;
      codeForm.hidden = false;
      codeForm.elements.code.focus();
    } catch {
      showStatus(MESSAGES.other, true);
    } finally {
      check.reset();
    }
  });
});

codeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = codeForm.querySelector("button[type=submit]");
  if (button.disabled) return;
  showStatus("", false);

  const code = codeForm.elements.code.value.replace(/\s/g, "");
  const errors = /^\d{6}$/.test(code) ? {} : { code: "Please enter the six digits." };
  showFieldErrors(codeForm, errors);
  if (errors.code) return;

  await whileSending(button, async () => {
    try {
      const result = await post("/api/auth/verify", { code });
      if (!result.ok) return showStatus(MESSAGES[result.error] ?? MESSAGES.other, true);
      localStorage.setItem("signed-in", "1"); // sert seulement à afficher les bons liens du menu
      location.assign("/account");
    } catch {
      showStatus(MESSAGES.other, true);
    }
  });
});

document.getElementById("restart").addEventListener("click", () => {
  showStatus("", false);
  codeForm.reset();
  codeForm.hidden = true;
  emailForm.hidden = false;
  document.getElementById("a-email").focus();
});
