import nodemailer from 'nodemailer';
const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;
const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
const smtpPort = Number(process.env.SMTP_PORT || 587);
let transporter = null;
if (smtpPass) {
    transporter = nodemailer.createTransport({
        service: smtpHost.includes('gmail') ? 'gmail' : undefined,
        host: smtpHost.includes('gmail') ? undefined : smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
            user: smtpUser || undefined,
            pass: smtpPass,
        },
    });
}
/**
 * Sends a 6-digit verification OTP email to the user.
 */
export async function sendOtpEmail(toEmail, otpCode) {
    if (!transporter || !smtpPass) {
        if (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1') {
            console.log(`ℹ️ [SMTP] SMTP_PASS not active or configured. OTP for ${toEmail}: ${otpCode}`);
        }
        else {
            console.warn(`⚠️ [SMTP] SMTP_PASS not active or configured. Unable to email OTP to ${toEmail}.`);
        }
        return false;
    }
    const sender = smtpUser ? `"Agentic Rail Identity" <${smtpUser}>` : '"Agentic Rail Identity" <no-reply@agenticrail.dev>';
    const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0D0E12; color: #E6E8EE; margin: 0; padding: 24px; }
          .container { max-width: 500px; margin: 0 auto; background-color: #13151D; border: 1px solid #242838; padding: 32px; border-radius: 0px; }
          .badge { display: inline-block; font-family: monospace; font-size: 11px; font-weight: bold; color: #14B8A6; background: rgba(20, 184, 166, 0.1); border: 1px solid rgba(20, 184, 166, 0.4); padding: 4px 8px; margin-bottom: 16px; }
          h1 { font-size: 20px; font-weight: 700; color: #FFFFFF; margin: 0 0 12px 0; }
          p { font-size: 13px; color: #94A3B8; line-height: 1.6; margin: 0 0 24px 0; }
          .code-box { background: #0D0E12; border: 1px solid #14B8A6; padding: 18px; text-align: center; margin: 24px 0; }
          .otp-code { font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #2DD4BF; margin: 0; }
          .footer { font-size: 11px; color: #64748B; font-family: monospace; border-top: 1px solid #242838; padding-top: 16px; margin-top: 24px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="badge">[IDENTITY_VERIFICATION]</div>
          <h1>Verify Your Agentic Rail Workspace</h1>
          <p>Please enter the following 6-digit verification code into the Identity Agent to confirm your email address and activate your cryptographic session.</p>
          
          <div class="code-box">
            <div class="otp-code">${otpCode}</div>
          </div>

          <p>This code expires in <strong>10 minutes</strong>. If you did not request this verification, you can safely ignore this email.</p>
          
          <div class="footer">
            Agentic Rail // Deterministic AI Commerce for Virtual Goods
          </div>
        </div>
      </body>
    </html>
  `;
    try {
        await transporter.sendMail({
            from: sender,
            to: toEmail,
            subject: `[${otpCode}] Your Agentic Rail Identity Verification Code`,
            text: `Your Agentic Rail verification code is: ${otpCode}. It expires in 10 minutes.`,
            html: htmlContent,
        });
        console.log(`[SMTP] OTP email successfully dispatched to ${toEmail}`);
        return true;
    }
    catch (err) {
        console.error(`[SMTP Error] Failed to send email via SMTP:`, err.message);
        return false;
    }
}
