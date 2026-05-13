export interface ApiConfig {
  port: number;
  host: string;
}

export function loadConfig(): ApiConfig {
  return {
    port: Number(process.env.LINGBASE_API_PORT ?? 4300),
    host: process.env.LINGBASE_API_HOST ?? "0.0.0.0"
  };
}

