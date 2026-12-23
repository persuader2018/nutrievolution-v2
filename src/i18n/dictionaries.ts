export type Locale = "es" | "en";

export const DICTIONARIES: Record<Locale, Record<string, string>> = {
  es: {
    // Navegación
    "nav.diary": "Diario",
    "nav.foods": "Comida",
    "nav.hydration": "Hidratación",
    "nav.ai": "IA",
    "nav.aiPremium": "IA Premium",
    "nav.evolution": "Evolución",
    "nav.account": "Cuenta",
    "nav.legal": "Legal",

    // Tomas
    "meal.breakfast": "Desayuno",
    "meal.lunch": "Almuerzo",
    "meal.dinner": "Cena",
    "meal.snack": "Tentempié",

    // Categorías de alimentos
    "cat.frutas": "Frutas",
    "cat.verduras": "Verduras",
    "cat.carnes": "Carnes",
    "cat.pescados": "Pescados",
    "cat.huevos_lacteos": "Huevos y Lácteos",
    "cat.legumbres_cereales": "Legumbres y Cereales",
    "cat.grasas_frutos_secos": "Grasas y Frutos Secos",
    "cat.suplementos": "Suplementos",
    "cat.platos_preparados": "Platos Preparados",
    "cat.bebidas": "Bebidas",
    "cat.otros": "Otros",

    // Comunes
    "common.today": "Hoy",
    "common.save": "Guardar",
    "common.cancel": "Cancelar",
    "common.delete": "Eliminar",
    "common.close": "Cerrar",
    "common.loading": "Cargando...",
    "common.back": "Volver",
    "common.add": "Añadir",
    "common.kcal": "kcal",
    "common.protein": "Proteínas",
    "common.carbs": "Carbohidratos",
    "common.fat": "Grasas",
    "common.fiber": "Fibra",
    "common.water": "Agua",

    // Auth / Cuenta
    "auth.signInGoogle": "Continuar con Google",
    "auth.signIn": "Iniciar sesión",
    "auth.signUp": "Crear cuenta",
    "auth.signOut": "Cerrar sesión",
    "auth.callbackLoading": "Completando acceso con Google...",
    "auth.callbackSuccess": "Sesión iniciada. Redirigiendo a tu diario...",
    "auth.callbackError": "No se pudo completar el inicio de sesión con Google.",
    "auth.backToAccount": "Volver a Cuenta",

    // PRO / Google Play Billing
    "pro.badge": "Nutrievolution PRO",
    "pro.offerSummary":
      "3 meses gratis sin compromiso y después 1,99 €/mes en Google Play.",
    "pro.subscribePlay": "Suscribirse en Google Play",
    "pro.restorePlay": "Restaurar compras de Google Play",
    "pro.managePlay": "Gestionar suscripción en Google Play",
    "pro.downloadAndroid": "Descargar app en Google Play para suscribirte",
    "pro.active": "PRO Activo",
    "pro.unlimitedAi": "Análisis IA ilimitados",

    // Cookies & Legal
    "cookies.title": "Privacidad y cookies",
    "cookies.acceptAll": "Aceptar todas",
    "cookies.essentialOnly": "Solo necesarias",
    "cookies.configure": "Configurar",
    "legal.notice": "Aviso legal",
    "legal.privacy": "Privacidad",
    "legal.cookies": "Cookies",
    "legal.terms": "Términos",
    "legal.deleteAccount": "Baja de cuenta",

    // Errores comunes
    "error.authRequired":
      "Inicia sesión (cuenta gratis en 10 segundos) para usar tus 5 análisis IA gratis al mes.",
    "error.quotaExceeded":
      "Has usado tus 5 análisis IA gratis este mes. Activa Nutrievolution PRO (3 meses gratis y después 1,99 €/mes en Google Play) para análisis ilimitados.",
    "error.network": "Error de conexión. Inténtalo de nuevo en unos segundos.",
  },
  en: {
    // Navigation
    "nav.diary": "Diary",
    "nav.foods": "Food",
    "nav.hydration": "Hydration",
    "nav.ai": "AI",
    "nav.aiPremium": "AI Premium",
    "nav.evolution": "Progress",
    "nav.account": "Account",
    "nav.legal": "Legal",

    // Meals
    "meal.breakfast": "Breakfast",
    "meal.lunch": "Lunch",
    "meal.dinner": "Dinner",
    "meal.snack": "Snack",

    // Food categories
    "cat.frutas": "Fruits",
    "cat.verduras": "Vegetables",
    "cat.carnes": "Meat & Poultry",
    "cat.pescados": "Fish & Seafood",
    "cat.huevos_lacteos": "Eggs & Dairy",
    "cat.legumbres_cereales": "Legumes & Grains",
    "cat.grasas_frutos_secos": "Fats & Nuts",
    "cat.suplementos": "Supplements",
    "cat.platos_preparados": "Prepared Meals",
    "cat.bebidas": "Drinks",
    "cat.otros": "Other",

    // Common
    "common.today": "Today",
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.delete": "Delete",
    "common.close": "Close",
    "common.loading": "Loading...",
    "common.back": "Back",
    "common.add": "Add",
    "common.kcal": "kcal",
    "common.protein": "Protein",
    "common.carbs": "Carbs",
    "common.fat": "Fat",
    "common.fiber": "Fiber",
    "common.water": "Water",

    // Auth / Account
    "auth.signInGoogle": "Continue with Google",
    "auth.signIn": "Sign in",
    "auth.signUp": "Create account",
    "auth.signOut": "Sign out",
    "auth.callbackLoading": "Completing Google sign-in...",
    "auth.callbackSuccess": "Signed in! Redirecting to your diary...",
    "auth.callbackError": "Could not complete Google sign-in.",
    "auth.backToAccount": "Back to Account",

    // PRO / Google Play Billing
    "pro.badge": "Nutrievolution PRO",
    "pro.offerSummary":
      "3 months free, cancel anytime, then €1.99/month via Google Play.",
    "pro.subscribePlay": "Subscribe on Google Play",
    "pro.restorePlay": "Restore Google Play purchases",
    "pro.managePlay": "Manage subscription on Google Play",
    "pro.downloadAndroid": "Get the Android app on Google Play to subscribe",
    "pro.active": "PRO Active",
    "pro.unlimitedAi": "Unlimited AI analyses",

    // Cookies & Legal
    "cookies.title": "Privacy & cookies",
    "cookies.acceptAll": "Accept all",
    "cookies.essentialOnly": "Essential only",
    "cookies.configure": "Settings",
    "legal.notice": "Legal Notice",
    "legal.privacy": "Privacy",
    "legal.cookies": "Cookies",
    "legal.terms": "Terms",
    "legal.deleteAccount": "Delete Account",

    // Common errors
    "error.authRequired":
      "Sign in (free account in 10 seconds) to use your 5 free AI analyses per month.",
    "error.quotaExceeded":
      "You have used your 5 free AI analyses this month. Activate Nutrievolution PRO (3 months free, then €1.99/month on Google Play) for unlimited analyses.",
    "error.network": "Connection error. Please try again in a few seconds.",
  },
};
