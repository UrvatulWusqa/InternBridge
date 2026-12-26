const { env, checkEnv } = require('./config/env');
const { connectDatabase } = require('./config/database');
const createApp = require('./app');

async function start() {
  checkEnv();
  const app = createApp(); // Loads the models, so that connectDatabase can build their indexes.
  await connectDatabase(env.mongoUri);
  app.listen(env.port, () => console.log(`InternBridge API is running on port ${env.port}`));
}

start().catch((err) => {
  console.error('The server could not start:', err.message);
  process.exit(1);
});
