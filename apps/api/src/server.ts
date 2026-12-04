import { createApp } from './app';
import { env } from './config/env';

createApp().listen(env.PORT, () => {
  console.log(`EasyReading API listening at http://localhost:${env.PORT}`);
});
