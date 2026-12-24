// Formulaire de contact : contrôle anti-robot, envoi et messages au visiteur.
(() => {
  const form = document.getElementById("contact-form");
  const status = document.getElementById("form-status");
  const submit = form.querySelector("button[type=submit]");
  const fields = ["name", "email", "need", "message"];

  const MESSAGES = {
    invalid: "Please check the fields marked in red.",
    robot: "We couldn't confirm that you're not a robot. Please try the check again.",
    too_many: "You've sent several requests already. Please try again in an hour, or use WhatsApp.",
    other: "Your request wasn't sent. Please try again, or message us on WhatsApp.",
  };

  // "Ask about Business" choisit directement Alpha Business dans la liste.
  for (const link of document.querySelectorAll("[data-need]")) {
    link.addEventListener("click", () => {
      form.elements.need.value = link.dataset.need;
    });
  }

  // ----- Turnstile : chargé seulement quand le formulaire approche de l'écran -----
  let widgetId;
  let token = "";
  let loading;

  function loadTurnstile() {
    loading ??= startTurnstile().catch(() => {
      loading = undefined; // permet un nouvel essai
      showStatus("The anti-robot check didn't load. Please try again, or message us on WhatsApp.", true);
    });
    return loading;
  }

  async function startTurnstile() {
    const response = await fetch("/api/config");
    if (!response.ok) throw new Error("config");
    const { turnstileSiteKey } = await response.json();
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
    widgetId = window.turnstile.render("#turnstile", {
      sitekey: turnstileSiteKey,
      action: "contact",
      theme: "light",
      size: "flexible",
      callback: (value) => (token = value),
      "expired-callback": () => (token = ""),
      "error-callback": () => (token = ""),
    });
  }

  new IntersectionObserver(
    (entries, observer) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        loadTurnstile();
      }
    },
    { rootMargin: "600px" },
  ).observe(form);

  // ----- Messages -----
  function showStatus(text, isError) {
    status.textContent = text;
    status.classList.toggle("is-error", isError);
    status.hidden = false;
  }

  function showFieldErrors(errors) {
    for (const name of fields) {
      const input = form.elements[name];
      document.getElementById(`e-${name}`).textContent = errors[name] ?? "";
      if (errors[name]) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
    const first = fields.find((name) => errors[name]);
    if (first) form.elements[first].focus();
  }

  // Contrôle rapide dans le navigateur. Le serveur refait toujours le contrôle complet.
  function checkFields() {
    const errors = {};
    if (!form.elements.name.value.trim()) errors.name = "Please enter your name.";
    if (!form.elements.email.value.trim() || !form.elements.email.validity.valid) {
      errors.email = "Please enter a valid email address.";
    }
    if (form.elements.message.value.trim().length < 10) {
      errors.message = "Please write at least 10 characters.";
    }
    return errors;
  }

  // ----- Envoi -----
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    status.hidden = true;

    const errors = checkFields();
    showFieldErrors(errors);
    if (Object.keys(errors).length) return showStatus(MESSAGES.invalid, true);

    if (!token) {
      showStatus("Please wait for the anti-robot check to finish, then send again.", true);
      return loadTurnstile();
    }

    submit.disabled = true;
    submit.textContent = "Sending...";
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(fields.map((name) => [name, form.elements[name].value])),
          turnstileToken: token,
        }),
      });
      const result = await response.json();
      if (response.ok) {
        form.reset();
        showStatus("Thank you. We received your request and will reply by email.", false);
        status.focus();
      } else {
        showStatus(MESSAGES[result.error] ?? MESSAGES.other, true);
        if (result.fields) showFieldErrors(result.fields);
      }
    } catch {
      showStatus(MESSAGES.other, true);
    } finally {
      submit.disabled = false;
      submit.textContent = "Ask for my quote";
      // Un jeton Turnstile ne sert qu'une fois.
      token = "";
      if (widgetId !== undefined) window.turnstile.reset(widgetId);
    }
  });
})();
