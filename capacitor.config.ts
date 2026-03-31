import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.ssgpt.app",
  appName: "ssgpt1",
  webDir: "dist",
  server: {
    url: "https://7b424e75-7d92-4795-a337-0d3252fb2585.lovableproject.com?forceHideBadge=true",
    cleartext: true,
  },
};

export default config;
