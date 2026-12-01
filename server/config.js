const path = require('node:path');

function validateEnvironment(env = process.env) {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || /^(change[-_ ]?me|your[-_ ]|example|secret)$/i.test(env.JWT_SECRET) || /^(.)\1+$/.test(env.JWT_SECRET) || /^(0123456789|abcdefghijklmnopqrstuvwxyz)/i.test(env.JWT_SECRET)) {
    throw new Error('JWT_SECRET must be a unique configured value of at least 32 characters');
  }
  if (env.NODE_ENV !== 'production') return;

  if (!['production', 'portfolio-demo'].includes(env.APP_MODE)) {
    throw new Error('In production, APP_MODE must be production or portfolio-demo');
  }
  if (env.APP_MODE === 'portfolio-demo' && env.PORTFOLIO_DEMO !== 'true') {
    throw new Error('Portfolio demo mode requires PORTFOLIO_DEMO=true');
  }
  if (env.APP_MODE === 'production' && env.PORTFOLIO_DEMO === 'true') {
    throw new Error('PORTFOLIO_DEMO=true is only allowed with APP_MODE=portfolio-demo');
  }
  const origins = (env.CORS_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean);
  const invalidOrigin = origins.some(origin => {
    try {
      const parsed = new URL(origin);
      return parsed.protocol !== 'https:' || parsed.origin !== origin || origin.includes('*');
    } catch { return true; }
  });
  if (!origins.length || invalidOrigin) {
    throw new Error('Production requires exact HTTPS origins in CORS_ORIGINS');
  }
  if (!env.DB_PATH || !path.isAbsolute(env.DB_PATH) || env.DB_PATH === ':memory:') {
    throw new Error('Production requires DB_PATH to point to a persistent absolute path');
  }
  if (env.APP_MODE === 'portfolio-demo' && (!env.DEMO_PASSWORD || env.DEMO_PASSWORD.length < 16 || env.DEMO_PASSWORD === 'pass1234')) {
    throw new Error('Portfolio demo mode requires a separate DEMO_PASSWORD of at least 16 characters');
  }
}

module.exports = { validateEnvironment };
