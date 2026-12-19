import nodemailer from "nodemailer";

type MailConfig = {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
};

function getMailConfig(): MailConfig {
  const service = process.env.MAIL_SERVICE || "mailhog";
  const host = process.env.MAIL_HOST || "localhost";
  const port = Number(process.env.MAIL_PORT || 1025);
  const from = process.env.MAIL_ADRESS || "no-reply@localhost";

  const user = process.env.MAIL_ADRESS || undefined;
  const pass = process.env.MAIL_PASS || undefined;

  // Mailhog verwendet standardmaessig einen lokalen SMTP-Server ohne TLS.
  const secure = service !== "mailhog" && port === 465;

  return { host, port, secure, user, pass, from };
}

export async function sendIncidentEmail(
  to: string,
  subject: string,
  html: string
) {
  const config = getMailConfig();

  if (!to) {
    throw new Error("Missing recipient email");
  }

  if (!config.from) {
    throw new Error("Missing MAIL_ADRESS in env");
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.user && config.pass ? { user: config.user, pass: config.pass } : undefined,
  });

  const data = await transporter.sendMail({
    from: config.from,
    to,
    subject,
    html,
  });

  return data;
}