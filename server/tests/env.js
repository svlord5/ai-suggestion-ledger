// Runs before every test file (jest "setupFiles"), before the app is imported.
// The real database URI is never used: tests connect to an in-memory MongoDB instead.
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://placeholder-for-tests";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-hs256";
process.env.JWT_EXPIRES_IN = "1h";
process.env.BCRYPT_ROUNDS = "4";
