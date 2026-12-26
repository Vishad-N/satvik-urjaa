export function loadConfig(env = process.env) {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  }
  return {
    databaseUrl: env.DATABASE_URL,
    port: Number(env.PORT || 4000),
    host: env.HOST || '127.0.0.1',
  };
}
