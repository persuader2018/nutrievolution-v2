package app.vercel.nutrievolution_ten

import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Volume
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

@CapacitorPlugin(name = "HealthConnectBridge")
class HealthConnectBridgePlugin : Plugin() {

    private val pluginScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var pendingPermissionCall: PluginCall? = null
    private var permissionLauncher: ActivityResultLauncher<Set<String>>? = null

    private val requiredPermissions: Set<String> = setOf(
        HealthPermission.getWritePermission(NutritionRecord::class),
        HealthPermission.getWritePermission(HydrationRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(BodyFatRecord::class)
    )

    override fun load() {
        super.load()
        val activity = bridge?.activity ?: return
        permissionLauncher = activity.activityResultRegistry.register(
            "nutrievolution_health_connect_permissions",
            PermissionController.createRequestPermissionResultContract()
        ) { grantedPermissions ->
            val call = pendingPermissionCall
            pendingPermissionCall = null
            if (call != null) {
                val allGranted = grantedPermissions.containsAll(requiredPermissions)
                val result = JSObject().apply {
                    put("granted", allGranted)
                    put(
                        "message",
                        if (allGranted) {
                            "Permisos de Google Health Connect concedidos."
                        } else {
                            "No se concedieron todos los permisos de Google Health Connect."
                        }
                    )
                }
                call.resolve(result)
            }
        }
    }

    override fun handleOnDestroy() {
        permissionLauncher?.unregister()
        permissionLauncher = null
        pluginScope.cancel()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val status = HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE)
        val result = JSObject()
        when (status) {
            HealthConnectClient.SDK_AVAILABLE -> {
                result.put("available", true)
                result.put("installed", true)
                result.put("statusMessage", "Google Health Connect disponible en este dispositivo.")
            }
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> {
                result.put("available", false)
                result.put("installed", false)
                result.put(
                    "statusMessage",
                    "Instala o actualiza la app Google Health Connect desde Google Play."
                )
            }
            else -> {
                result.put("available", false)
                result.put("installed", false)
                result.put(
                    "statusMessage",
                    "Google Health Connect no está disponible en esta versión de Android."
                )
            }
        }
        call.resolve(result)
    }

    @PluginMethod
    override fun checkPermissions(call: PluginCall) {
        if (HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE) != HealthConnectClient.SDK_AVAILABLE) {
            val res = JSObject().apply {
                put("granted", false)
                put("permissionsGranted", false)
            }
            call.resolve(res)
            return
        }

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val granted = client.permissionController.getGrantedPermissions()
                val allGranted = granted.containsAll(requiredPermissions)
                val res = JSObject().apply {
                    put("granted", allGranted)
                    put("permissionsGranted", allGranted)
                }
                call.resolve(res)
            } catch (_: Exception) {
                val res = JSObject().apply {
                    put("granted", false)
                    put("permissionsGranted", false)
                }
                call.resolve(res)
            }
        }
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        if (HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE) != HealthConnectClient.SDK_AVAILABLE) {
            val res = JSObject().apply {
                put("granted", false)
                put("message", "Google Health Connect no está instalado o actualizado.")
            }
            call.resolve(res)
            return
        }

        val launcher = permissionLauncher
        if (launcher == null) {
            val res = JSObject().apply {
                put("granted", false)
                put("message", "No se pudo abrir la pantalla de permisos de Health Connect.")
            }
            call.resolve(res)
            return
        }

        pendingPermissionCall?.reject("Solicitud anterior reemplazada.")
        pendingPermissionCall = call

        bridge.activity.runOnUiThread {
            try {
                launcher.launch(requiredPermissions)
            } catch (e: Exception) {
                pendingPermissionCall = null
                val res = JSObject().apply {
                    put("granted", false)
                    put("message", e.localizedMessage ?: "Error al solicitar permisos.")
                }
                call.resolve(res)
            }
        }
    }

    @PluginMethod
    fun writeNutrition(call: PluginCall) {
        if (HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE) != HealthConnectClient.SDK_AVAILABLE) {
            call.resolve(
                JSObject().apply {
                    put("ok", false)
                    put("synced", false)
                    put("message", "Health Connect no disponible.")
                }
            )
            return
        }

        val name = call.getString("name") ?: "Comida Nutrievolution"
        val mealTypeCode = call.getInt("mealType") ?: 4
        val energyKcal = call.getDouble("energyKcal") ?: 0.0
        val proteinGrams = call.getDouble("proteinGrams") ?: 0.0
        val carbsGrams = call.getDouble("carbsGrams") ?: 0.0
        val fatGrams = call.getDouble("fatGrams") ?: 0.0
        val fiberGrams = call.getDouble("fiberGrams")
        val startInstant = parseInstantOrDefault(call.getString("startTime"), Instant.now().minus(10, ChronoUnit.MINUTES))
        val endInstant = parseInstantOrDefault(call.getString("endTime"), startInstant.plus(10, ChronoUnit.MINUTES))
        val safeEnd = if (endInstant.isAfter(startInstant)) endInstant else startInstant.plus(1, ChronoUnit.MINUTES)
        val zoneOffset: ZoneOffset = ZoneId.systemDefault().rules.getOffset(startInstant)

        val mappedMealType = when (mealTypeCode) {
            1 -> MealType.MEAL_TYPE_BREAKFAST
            2 -> MealType.MEAL_TYPE_LUNCH
            3 -> MealType.MEAL_TYPE_DINNER
            else -> MealType.MEAL_TYPE_SNACK
        }

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val record = NutritionRecord(
                    startTime = startInstant,
                    startZoneOffset = zoneOffset,
                    endTime = safeEnd,
                    endZoneOffset = zoneOffset,
                    energy = Energy.kilocalories(energyKcal.coerceAtLeast(0.0)),
                    protein = Mass.grams(proteinGrams.coerceAtLeast(0.0)),
                    totalCarbohydrate = Mass.grams(carbsGrams.coerceAtLeast(0.0)),
                    totalFat = Mass.grams(fatGrams.coerceAtLeast(0.0)),
                    dietaryFiber = fiberGrams?.takeIf { it >= 0.0 }?.let { Mass.grams(it) },
                    name = name,
                    mealType = mappedMealType,
                    metadata = Metadata.manualEntry()
                )
                client.insertRecords(listOf(record))
                call.resolve(
                    JSObject().apply {
                        put("ok", true)
                        put("synced", true)
                    }
                )
            } catch (e: Exception) {
                call.resolve(
                    JSObject().apply {
                        put("ok", false)
                        put("synced", false)
                        put("message", e.localizedMessage ?: "No se pudo guardar la comida en Health Connect.")
                    }
                )
            }
        }
    }

    @PluginMethod
    fun writeHydration(call: PluginCall) {
        if (HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE) != HealthConnectClient.SDK_AVAILABLE) {
            call.resolve(
                JSObject().apply {
                    put("ok", false)
                    put("synced", false)
                    put("message", "Health Connect no disponible.")
                }
            )
            return
        }

        val volumeMl = call.getDouble("volumeMl") ?: 0.0
        if (volumeMl <= 0.0) {
            call.resolve(
                JSObject().apply {
                    put("ok", false)
                    put("synced", false)
                    put("message", "Volumen inválido.")
                }
            )
            return
        }

        val startInstant = parseInstantOrDefault(call.getString("startTime"), Instant.now().minus(1, ChronoUnit.MINUTES))
        val endInstant = parseInstantOrDefault(call.getString("endTime"), Instant.now())
        val safeEnd = if (endInstant.isAfter(startInstant)) endInstant else startInstant.plus(1, ChronoUnit.MINUTES)
        val zoneOffset: ZoneOffset = ZoneId.systemDefault().rules.getOffset(startInstant)

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val record = HydrationRecord(
                    startTime = startInstant,
                    startZoneOffset = zoneOffset,
                    endTime = safeEnd,
                    endZoneOffset = zoneOffset,
                    volume = Volume.liters(volumeMl / 1000.0),
                    metadata = Metadata.manualEntry()
                )
                client.insertRecords(listOf(record))
                call.resolve(
                    JSObject().apply {
                        put("ok", true)
                        put("synced", true)
                    }
                )
            } catch (e: Exception) {
                call.resolve(
                    JSObject().apply {
                        put("ok", false)
                        put("synced", false)
                        put("message", e.localizedMessage ?: "No se pudo guardar la hidratación en Health Connect.")
                    }
                )
            }
        }
    }

    @PluginMethod
    fun readBodyMetrics(call: PluginCall) {
        if (HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE) != HealthConnectClient.SDK_AVAILABLE) {
            call.resolve(JSObject().apply { put("metrics", JSArray()) })
            return
        }

        val daysBack = (call.getInt("daysBack") ?: 30).coerceIn(1, 365)
        val now = Instant.now()
        val start = now.minus(daysBack.toLong(), ChronoUnit.DAYS)
        val dateFormatter = DateTimeFormatter.ISO_LOCAL_DATE.withZone(ZoneId.systemDefault())

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val weightResponse = client.readRecords(
                    ReadRecordsRequest(
                        recordType = WeightRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(start, now)
                    )
                )
                val bodyFatResponse = client.readRecords(
                    ReadRecordsRequest(
                        recordType = BodyFatRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(start, now)
                    )
                )

                val byDate = linkedMapOf<String, MutableMap<String, Any>>()

                for (w in weightResponse.records) {
                    val dateKey = dateFormatter.format(w.time)
                    val kg = Math.round(w.weight.inKilograms * 10.0) / 10.0
                    val entry = byDate.getOrPut(dateKey) { mutableMapOf("date" to dateKey, "source" to "health_connect") }
                    entry["weightKg"] = kg
                }

                for (bf in bodyFatResponse.records) {
                    val dateKey = dateFormatter.format(bf.time)
                    val pct = Math.round(bf.percentage.value * 10.0) / 10.0
                    val entry = byDate.getOrPut(dateKey) { mutableMapOf("date" to dateKey, "source" to "health_connect") }
                    entry["bodyFatPct"] = pct
                }

                val metricsArray = JSArray()
                for (dateKey in byDate.keys.sorted()) {
                    val map = byDate[dateKey] ?: continue
                    val obj = JSObject().apply {
                        put("date", dateKey)
                        put("source", "health_connect")
                        (map["weightKg"] as? Double)?.let { put("weightKg", it) }
                        (map["bodyFatPct"] as? Double)?.let { put("bodyFatPct", it) }
                    }
                    metricsArray.put(obj)
                }

                call.resolve(JSObject().apply { put("metrics", metricsArray) })
            } catch (_: Exception) {
                call.resolve(JSObject().apply { put("metrics", JSArray()) })
            }
        }
    }

    private fun parseInstantOrDefault(raw: String?, fallback: Instant): Instant {
        if (raw.isNullOrBlank()) return fallback
        return try {
            Instant.parse(raw)
        } catch (_: Exception) {
            fallback
        }
    }

    companion object {
        private const val PROVIDER_PACKAGE = "com.google.android.apps.healthdata"
    }
}
