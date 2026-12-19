import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Despliegue en Vercel con servidor (necesario para las API Routes
  // como /api/link-preview). Para Firebase Hosting usar Vercel o
  // migrar la función a Cloud Functions; ver CONFIGURACION.md.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
