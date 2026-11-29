import type { LegalConfig } from "@/types/nutrition";

export const LEGAL_CONFIG: LegalConfig = {
  brandName: "Nutrievolution",
  ownerName: "José Javier Fernández Román",
  email: "josejavier.fernandezroman@gmail.com",
  address: "C/ Libertad 18, 13600 Alcázar de San Juan, España",
  country: "España",
  appUrl:
    process.env.NEXT_PUBLIC_APP_URL || "https://nutrievolution-ten.vercel.app",
  appVersion: "3.0.0",
  lastUpdated: "2026-04-01",
  androidPackageName: "app.vercel.nutrievolution_ten",
  privacySummary: {
    localFirst: true,
    gdprCompliant: true,
    retentionNote:
      "Tus registros diarios y fotografías se almacenan prioritariamente en tu dispositivo (IndexedDB y localStorage). Solo se sincronizan en la nube si activas voluntariamente tu cuenta.",
    rightsEmail: "josejavier.fernandezroman@gmail.com",
  },
};
