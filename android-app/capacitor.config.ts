import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.vercel.nutrievolution_ten",
  appName: "Nutrievolution",
  webDir: "www",
  server: {
    url: "https://nutrievolution-ten.vercel.app",
    cleartext: false,
    allowNavigation: [
      "nutrievolution-ten.vercel.app",
      "*.stripe.com",
      "checkout.stripe.com",
      "billing.stripe.com",
      "*.supabase.co",
    ],
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#F6F8F4",
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
