import { createWebsiteServer } from './website.mjs';
const server = createWebsiteServer();
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Website server ready'));
const shutdown = () => server.close(() => process.exit(0));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
