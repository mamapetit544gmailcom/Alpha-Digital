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
