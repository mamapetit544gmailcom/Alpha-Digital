// Page Contact : envoie la demande au serveur.
import { checkFields, post, showFieldErrors, showStatus, whileSending } from "./forms.js";
import { createCheck } from "./turnstile.js";

const MESSAGES = {
  invalid: "Please check the fields marked in red.",
  robot: "We couldn't confirm that you're not a robot. Please try the check again.",
  too_many: "You've sent several requests already. Please try again in an hour, or use WhatsApp.",
  other: "Your request wasn't sent. Please try again, or message us on WhatsApp.",
};

const form = document.getElementById("contact-form");
const button = form.querySelector("button[type=submit]");
const check = createCheck(form, "contact", (text) => showStatus(text, true));

// "/contact?package=Business" choisit directement Alpha Business dans la liste.
const wanted = `Alpha ${new URLSearchParams(location.search).get("package")}`;
const need = form.elements.need;
if ([...need.options].some((option) => option.value === wanted)) need.value = wanted;

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (button.disabled) return;
  showStatus("", false);

  const errors = checkFields(form);
  showFieldErrors(form, errors);
  if (Object.keys(errors).length) return showStatus(MESSAGES.invalid, true);
  if (!check.token) {
    showStatus("Please wait for the anti-robot check to finish, then send again.", true);
    return check.load();
  }

  await whileSending(button, async () => {
    try {
      const result = await post("/api/contact", {
        ...Object.fromEntries(new FormData(form)),
        turnstileToken: check.token,
      });
      if (result.ok) {
        form.reset();
        showStatus("Thank you. We received your request and will reply by email.", false);
        document.getElementById("form-status").focus();
      } else {
        showStatus(MESSAGES[result.error] ?? MESSAGES.other, true);
        if (result.fields) showFieldErrors(form, result.fields);
      }
    } catch {
      showStatus(MESSAGES.other, true);
    } finally {
      check.reset();
    }
  });
});
