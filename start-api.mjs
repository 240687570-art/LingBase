import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(process.cwd(), '.env') });
await import('./apps/api/dist/apps/api/src/index.js');
