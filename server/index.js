import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp({ serveStatic: true });

app.listen(config.port, () => {
  console.log(`FITMAX HUB is running at ${config.publicBaseUrl}`);
});
