import mongoose from 'mongoose';
import { env } from './config/env';
import { app } from './app';

mongoose.connect(env.MONGODB_URI)
  .then(() => app.listen(env.PORT, () => console.log(`API on http://localhost:${env.PORT}`)))
  .catch(err => { console.error('Database connection failed:', err.message); process.exit(1); });
