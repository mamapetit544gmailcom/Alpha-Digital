// Prévient l'équipe par email. Inactif tant que le domaine n'est pas configuré.
export async function notifyTeam(env, id, data) {
  if (!env.EMAIL || !env.NOTIFY_FROM || !env.NOTIFY_TO) return;
  try {
    await env.EMAIL.send({
      from: env.NOTIFY_FROM,
      to: env.NOTIFY_TO,
      replyTo: data.email,
      subject: `New website request #${id}: ${data.need}`,
      // Texte simple, sans HTML : le contenu du visiteur ne peut rien exécuter.
      text: `Name: ${data.name}\nEmail: ${data.email}\nNeed: ${data.need}\n\n${data.message}`,
    });
    await env.DB.prepare(
      "UPDATE contact_requests SET notified_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?",
    )
      .bind(id)
      .run();
  } catch (error) {
    console.error(`Email non envoyé pour la demande ${id}`, error);
  }
}

// Le service Resend envoie les emails aux clients. Il demande un domaine vérifié.
export const canEmailClients = (env) => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

export async function sendLoginCode(env, email, code) {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [email],
        subject: "Your Alpha Digital code",
        text: `Your code is ${code}\n\nIt works for 10 minutes. We will never ask you for this code.\nIf you didn't request it, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Resend a répondu ${response.status}`);
  } catch (error) {
    console.error("Code de connexion non envoyé", error);
  }
}
