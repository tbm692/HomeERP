const { defineConfig } = require('drizzle-kit');
module.exports = defineConfig({
  schema: './dist/schema/**/*.js',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL || 'postgresql://homeerp:homeerp@127.0.0.1:5432/homeerp',
  },
  verbose: true,
  strict: true,
});
