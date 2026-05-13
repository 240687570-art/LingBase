import cors from "@fastify/cors";
import Fastify from "fastify";
import { loadConfig } from "./config.js";
import { registerRoutes } from "./routes.js";

const config = loadConfig();
const app = Fastify({
  logger: true
});

await app.register(cors, {
  origin: true
});

await registerRoutes(app);

try {
  await app.listen({
    port: config.port,
    host: config.host
  });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

