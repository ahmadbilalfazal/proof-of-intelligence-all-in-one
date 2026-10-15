import { Prisma, prisma } from "@poi/db";
import { env } from "../config.js";

type EmailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  metadata?: Record<string, unknown>;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function emailTemplate(input: {
  title: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
}) {
  const cta =
    input.ctaLabel && input.ctaUrl
      ? `<p style="margin:24px 0"><a href="${escapeHtml(input.ctaUrl)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:11px 16px;border-radius:6px;font-weight:700">${escapeHtml(input.ctaLabel)}</a></p>`
      : "";

  return `<!doctype html>
<html>
  <body style="margin:0;background:#f5f6f8;font-family:Arial,sans-serif;color:#151a21">
    <div style="max-width:620px;margin:0 auto;padding:32px 18px">
      <div style="font-size:20px;font-weight:800;margin-bottom:24px">Proof</div>
      <div style="background:#ffffff;border:1px solid #e2e5e9;border-radius:8px;padding:28px">
        <h1 style="font-size:22px;line-height:1.25;margin:0 0 14px">${escapeHtml(input.title)}</h1>
        <p style="font-size:14px;line-height:1.65;color:#505965;margin:0">${escapeHtml(input.body)}</p>
        ${cta}
        <p style="font-size:11px;line-height:1.5;color:#7a8490;margin:24px 0 0">This message was sent by Proof because someone used your email for a professional invitation or account update.</p>
      </div>
    </div>
  </body>
</html>`;
}

export async function sendEmail(input: EmailInput) {
  const provider = env.EMAIL_MODE;
  const delivery = await prisma.emailDelivery.create({
    data: {
      to: input.to.trim().toLowerCase(),
      subject: input.subject,
      text: provider === "capture" ? input.text : "Production email content is redacted.",
      html: provider === "capture" ? input.html ?? null : null,
      status: provider === "capture" ? "CAPTURED" : "QUEUED",
      provider,
      metadata: input.metadata ? (input.metadata as Prisma.InputJsonValue) : undefined,
    },
  });

  if (provider === "capture") return delivery;

  if (!env.RESEND_API_KEY) {
    return prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "FAILED",
        error: "RESEND_API_KEY is not configured",
      },
    });
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok) throw new Error(payload.message || `Resend returned HTTP ${response.status}`);

    return prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "SENT",
        externalId: payload.id ?? null,
        sentAt: new Date(),
      },
    });
  } catch (error) {
    return prisma.emailDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "FAILED",
        error: error instanceof Error ? error.message.slice(0, 1000) : "Email delivery failed",
      },
    });
  }
}
