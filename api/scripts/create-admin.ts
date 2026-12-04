import readline from 'node:readline';
import { connectDatabase } from '../db.ts';
import { UserModel } from '../models.ts';
import { hashPassword } from '../security.ts';

function ask(question: string) {
	return new Promise<string>((resolve) => {
		const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
		terminal.question(question, (answer) => {
			terminal.close();
			resolve(answer.trim());
		});
	});
}

function askHidden(question: string) {
	if (!process.stdin.isTTY || !process.stdin.setRawMode) {
		throw new Error('Run this command in an interactive terminal to enter the password safely.');
	}
	return new Promise<string>((resolve, reject) => {
		const input = process.stdin;
		let value = '';
		process.stdout.write(question);
		input.setRawMode(true);
		input.resume();
		const onData = (chunk: Buffer) => {
			for (const character of chunk.toString('utf8')) {
				if (character === '\u0003') {
					input.off('data', onData);
					input.setRawMode(false);
					reject(new Error('Admin creation cancelled.'));
					return;
				}
				if (character === '\r' || character === '\n') {
					input.off('data', onData);
					input.setRawMode(false);
					process.stdout.write('\n');
					resolve(value);
					return;
				}
				if (character === '\u007f' || character === '\b') {
					value = value.slice(0, -1);
					continue;
				}
				value += character;
			}
		};
		input.on('data', onData);
	});
}

try {
	await connectDatabase();
	await UserModel.init();
	const email = (await ask('Admin email: ')).toLowerCase();
	const name = await ask('Admin name: ');
	const password = await askHidden('Admin password (12+ characters): ');
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || name.length < 2 || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
		throw new Error('Provide a valid email, a name of at least two characters, and a 12–72 byte password.');
	}
	if (await UserModel.exists({ email })) {
		throw new Error('An account already uses that email address.');
	}
	await UserModel.create({
		email,
		name,
		passwordHash: await hashPassword(password),
		role: 'admin',
		emailVerified: true,
	});
	console.info('Administrator account created.');
} finally {
	await (await import('mongoose')).default.disconnect();
}
