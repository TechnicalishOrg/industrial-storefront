const appUser = process.env.MONGO_APP_USER;
const appPassword = process.env.MONGO_APP_PASSWORD;

if (!appUser || !appPassword) {
	throw new Error('MongoDB application credentials are required.');
}

db.getSiblingDB('bulldozed').createUser({
	user: appUser,
	pwd: appPassword,
	roles: [{ role: 'readWrite', db: 'bulldozed' }],
});
