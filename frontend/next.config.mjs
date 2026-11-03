import { config as loadEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = dirname(fileURLToPath(import.meta.url));
loadEnv({ path: resolve(frontendRoot, "../.env"), override: false });
const previewHost = process.env.REPLIT_DEV_DOMAIN
  ?.replace(/^https?:\/\//, "")
  .split("/")[0];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ["localhost", "127.0.0.1", ...(previewHost ? [previewHost] : [])],
};

export default nextConfig;
