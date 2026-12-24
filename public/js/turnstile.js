// Contrôle anti-robot Turnstile, partagé par le formulaire de contact et les comptes.
export function createCheck(form, action, onProblem) {
  let widgetId;
  let token = "";
  let loading;

  function load() {
    loading ??= start().catch(() => {
      loading = undefined; // permet un nouvel essai
      onProblem("The anti-robot check didn't load. Please check your connection and try again.");
    });
    return loading;
  }

  async function start() {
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
      action,
      theme: "light",
      size: "flexible",
      callback: (value) => (token = value),
      "expired-callback": () => (token = ""),
      "error-callback": () => (token = ""),
    });
  }

  // Chargé seulement quand le formulaire approche de l'écran.
  new IntersectionObserver(
    (entries, observer) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        load();
      }
    },
    { rootMargin: "600px" },
  ).observe(form);

  return {
    load,
    get token() {
      return token;
    },
    // Un jeton ne sert qu'une fois : on en demande un nouveau après chaque envoi.
    reset() {
      token = "";
      if (widgetId !== undefined) window.turnstile.reset(widgetId);
    },
  };
}
