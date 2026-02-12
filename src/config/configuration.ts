export default () => ({
  port: parseInt(process.env.PORT, 10) || 8733,
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  },
  supabase: {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_KEY,
  },
});
