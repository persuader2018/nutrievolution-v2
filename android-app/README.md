# Nutrievolution Android (Capacitor + Google Health Connect)

Este directorio contiene la aplicación Android nativa de **Nutrievolution** (`app.vercel.nutrievolution_ten`) construida con **Capacitor 7** y el plugin nativo `HealthConnectBridgePlugin.kt` para sincronización bidireccional real con **Google Health Connect**.

## Qué sincroniza con Google Health Connect

- **Nutrición (`WRITE_NUTRITION`)**: envía automáticamente cada comida registrada (calorías, proteínas, carbohidratos, grasas y fibra).
- **Hidratación (`WRITE_HYDRATION`)**: envía automáticamente cada registro de agua diario.
- **Peso corporal y % de grasa (`READ_WEIGHT`, `READ_BODY_FAT`)**: importa automáticamente las mediciones de los últimos 30 días procedentes de básculas inteligentes u otras apps conectadas a Health Connect.

## Cómo generar el `.aab` firmado para Google Play (en 1 clic con GitHub Actions)

Por seguridad, **nunca** subas `signing.keystore` ni contraseñas al repositorio. Configura estos **4 Secrets** en tu repositorio de GitHub (`Settings → Secrets and variables → Actions → New repository secret`):

| Secret de GitHub | Qué valor poner |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | El archivo `signing.keystore` codificado en Base64 (en una sola línea) |
| `ANDROID_KEYSTORE_PASSWORD` | La contraseña del almacén de claves (keystore password) |
| `ANDROID_KEY_ALIAS` | El alias de la clave de firma (por ejemplo, `android`) |
| `ANDROID_KEY_PASSWORD` | La contraseña de la clave (key password) |

### Cómo obtener `ANDROID_KEYSTORE_BASE64` en Windows (PowerShell)

Ejecuta en PowerShell en la carpeta donde guardes tu archivo `signing.keystore` (en privado, fuera del repo):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("signing.keystore")) | Set-Clipboard
```

El resultado queda copiado en tu portapapeles listo para pegar en el secret `ANDROID_KEYSTORE_BASE64`.

### Lanzar la compilación del `.aab`

1. Ve a tu repositorio en GitHub → pestaña **Actions**.
2. Selecciona **Build Android AAB (Google Health Connect)**.
3. Pulsa **Run workflow** (puedes indicar un `version_code` superior al último subido en Google Play Console, por ejemplo `10`).
4. Cuando termine (~3–4 minutos), descarga el artefacto **`Nutrievolution-HealthConnect-AAB`** y sube `app-release.aab` a Google Play Console.
