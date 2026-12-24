// Outils communs aux formulaires : envoi et messages.
export async function post(url, data) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return { ok: response.ok, ...(await response.json()) };
}

export function showStatus(text, isError) {
  const status = document.getElementById("form-status");
  status.textContent = text;
  status.classList.toggle("is-error", isError);
  status.hidden = !text;
}

// Affiche les erreurs sous les champs et place le curseur sur la première.
export function showFieldErrors(form, errors) {
  let first;
  for (const input of form.querySelectorAll("[aria-describedby]")) {
    const message = errors[input.name] ?? "";
    document.getElementById(`e-${input.name}`).textContent = message;
    if (message) {
      input.setAttribute("aria-invalid", "true");
      first ??= input;
    } else input.removeAttribute("aria-invalid");
  }
  first?.focus();
}

// Contrôle rapide dans le navigateur. Le serveur refait toujours le contrôle complet.
export function checkFields(form) {
  const errors = {};
  const { name, email, message } = form.elements;
  if (name instanceof HTMLElement && !name.value.trim()) errors.name = "Please enter your name.";
  if (!email.value.trim() || !email.validity.valid) errors.email = "Please enter a valid email address.";
  if (message && message.value.trim().length < 10) errors.message = "Please write at least 10 characters.";
  return errors;
}

// Bloque le bouton pendant l'envoi, pour éviter un double envoi.
export async function whileSending(button, task) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "Sending...";
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}
