import nodemailer from 'nodemailer';
import { config } from './config.ts';

const transporter = config.smtpHost
	? nodemailer.createTransport({
		host: config.smtpHost,
		port: config.smtpPort,
		secure: config.smtpPort === 465,
		auth: config.smtpUser ? {
			user: config.smtpUser,
			pass: config.smtpPassword,
		} : undefined,
	})
	: null;

export async function sendOtpEmail(email: string, code: string, purpose: 'register' | 'reset') {
	if (!transporter) throw new Error('Email delivery is not configured.');
	const subject = purpose === 'register' ? 'Verify your Bulldozed account' : 'Reset your Bulldozed password';
	await transporter.sendMail({
		from: config.smtpFrom,
		to: email,
		subject,
		text: `Your verification code is ${code}. It expires in 5 minutes. If you did not request this, you can ignore this message.`,
	});
}
