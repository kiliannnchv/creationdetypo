import type { NextConfig } from "next";

// Sur GitHub Pages, le site est servi sous /creationdetypo/
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
