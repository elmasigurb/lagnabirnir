// Cloudflare Pages Function: tekur við fyrirspurnarforminu og sendir það í tölvupósti með Resend.
// Slóð: POST /api/fyrirspurn
//
// Stillingar (Cloudflare → Workers & Pages → lagnabirnir → Settings → Variables and secrets):
//   RESEND_API_KEY  (Secret)  – lykill frá resend.com
//   TO_EMAIL        (valfrjálst) – hvert fyrirspurnin fer, sjálfgefið bjorn@lagnabirnir.is
//   FROM_EMAIL      (valfrjálst) – sendandi, sjálfgefið "LagnaBirnir vefur <vefur@lagnabirnir.is>"
//                   (lénið þarf að vera staðfest í Resend)

const MAX_FILES = 5;
const MAX_TOTAL_BYTES = 8 * 1024 * 1024; // vafrinn minnkar myndir undir þetta áður en hann sendir

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

const clean = (value, max = 5000) => String(value ?? "").trim().slice(0, max);

const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** ArrayBuffer → base64 í bútum (btoa ræður ekki við stóra strengi í einu). */
function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function onRequestPost({ request, env }) {
  if (!env.RESEND_API_KEY) return json({ ok: false, error: "not-configured" }, 500);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: "bad-request" }, 400);
  }

  // Ruslpóstgildra: alvöru fólk sér ekki þennan reit
  if (clean(form.get("bot-field"))) return json({ ok: true });

  const name = clean(form.get("name"), 200);
  const email = clean(form.get("email"), 200);
  const phone = clean(form.get("phone"), 50);
  const service = clean(form.get("service"), 200);
  const message = clean(form.get("message"));

  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: "invalid" }, 400);
  }

  const attachments = [];
  let total = 0;
  for (let i = 1; i <= MAX_FILES; i++) {
    const file = form.get(`mynd${i}`);
    if (!file || typeof file === "string" || !file.size) continue;
    if (!file.type.startsWith("image/")) continue;
    total += file.size;
    if (total > MAX_TOTAL_BYTES) return json({ ok: false, error: "too-large" }, 413);
    attachments.push({
      filename: file.name || `mynd${i}.jpg`,
      content: toBase64(await file.arrayBuffer()),
    });
  }

  const rows = [
    ["Nafn", name],
    ["Netfang", email],
    ["Sími", phone || "–"],
    ["Hvers konar verk", service || "–"],
  ];
  const html = `
    <h2 style="font-family:sans-serif">Ný fyrirspurn af lagnabirnir.is</h2>
    <table style="font-family:sans-serif;border-collapse:collapse">
      ${rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:4px 16px 4px 0;color:#555">${k}</td><td style="padding:4px 0"><strong>${escapeHtml(v)}</strong></td></tr>`
        )
        .join("")}
    </table>
    <p style="font-family:sans-serif;white-space:pre-wrap;margin-top:16px">${escapeHtml(message)}</p>
    <p style="font-family:sans-serif;color:#777;font-size:13px">${
      attachments.length ? `${attachments.length} mynd(ir) fylgja í viðhengi.` : "Engar myndir fylgdu."
    } Svaraðu þessum pósti til að svara ${escapeHtml(name)} beint.</p>`;

  const text =
    rows.map(([k, v]) => `${k}: ${v}`).join("\n") +
    `\n\n${message}\n\n${attachments.length} mynd(ir) í viðhengi.`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.FROM_EMAIL || "LagnaBirnir vefur <vefur@lagnabirnir.is>",
      to: [env.TO_EMAIL || "bjorn@lagnabirnir.is"],
      reply_to: email,
      subject: `Fyrirspurn: ${service || "Nýtt verk"} – ${name}`,
      html,
      text,
      attachments,
    }),
  });

  if (!res.ok) {
    console.error("Resend villa", res.status, await res.text());
    return json({ ok: false, error: "send-failed" }, 502);
  }
  return json({ ok: true });
}

export const onRequest = () => json({ ok: false, error: "method-not-allowed" }, 405);
