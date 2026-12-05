import { Injectable, Logger } from "@nestjs/common";
import * as nodemailer from 'nodemailer';
import * as env from '../../config';

@Injectable()
export class SendEmailService {
    private readonly logger = new Logger(SendEmailService.name);

    get configured() {
        return Boolean(env.SMTP_HOST);
    }

    // Returns false (never throws) when mail is not configured or the server refuses it.
    async sendEmail(to: string | string[], subject: string, message: string, attachments?: []) {
        if (!this.configured) {
            this.logger.warn(`SMTP is not configured: e-mail "${subject}" was not sent`);
            return false;
        }
        try {
            const transporter = nodemailer.createTransport({
                host: env.SMTP_HOST,
                port: env.SMTP_PORT,
                secure: env.SMTP_SECURE,
                auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
            });
            const info = await transporter.sendMail({ from: env.MAIL_FROM, to, subject, html: message, attachments });
            return info.accepted.length > 0;
        } catch (err) {
            this.logger.error(`e-mail "${subject}" failed: ${err.message}`);
            return false;
        }
    }
}
