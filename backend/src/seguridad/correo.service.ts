import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

// Envío de correos (opcional). Se activa poniendo en el .env:
//   SMTP_HOST=smtp.gmail.com  SMTP_PORT=465  SMTP_USER=tucorreo@gmail.com  SMTP_PASS=contraseña de aplicación
//   SMTP_FROM="Centro de Idiomas <tucorreo@gmail.com>"   (opcional)
@Injectable()
export class CorreoService {
  private readonly log = new Logger('Correo');
  private readonly transporte = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 465),
        secure: Number(process.env.SMTP_PORT ?? 465) === 465,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      })
    : null;

  get configurado() {
    return this.transporte !== null;
  }

  async enviar(para: string, asunto: string, html: string, texto: string) {
    if (!this.transporte) return false;
    try {
      await this.transporte.sendMail({
        from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
        to: para,
        subject: asunto,
        html,
        text: texto,
      });
      return true;
    } catch (error) {
      this.log.error(`No se pudo enviar el correo a ${para}: ${(error as Error).message}`);
      return false;
    }
  }
}
