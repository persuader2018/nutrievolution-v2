package app.vercel.nutrievolution_ten

import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.android.billingclient.api.acknowledgePurchase
import com.android.billingclient.api.queryProductDetails
import com.android.billingclient.api.queryPurchasesAsync
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

@CapacitorPlugin(name = "PlayBillingBridge")
class PlayBillingBridgePlugin : Plugin() {

    private val pluginScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val connectMutex = Mutex()
    private var billingClient: BillingClient? = null
    private var pendingPurchaseCall: PluginCall? = null
    private var pendingProductId: String = DEFAULT_PRODUCT_ID

    private val purchasesUpdatedListener = PurchasesUpdatedListener { billingResult, purchases ->
        val call = pendingPurchaseCall ?: return@PurchasesUpdatedListener
        val expectedProductId = pendingProductId
        pendingPurchaseCall = null

        when (billingResult.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                val targetPurchase = purchases
                    ?.firstOrNull {
                        it.purchaseState == Purchase.PurchaseState.PURCHASED &&
                            (it.products.contains(expectedProductId) || it.products.isNotEmpty())
                    }

                if (targetPurchase == null) {
                    call.resolve(
                        JSObject().apply {
                            put("ok", false)
                            put("purchased", false)
                            put("message", "No se recibió una compra completada desde Google Play.")
                        }
                    )
                    return@PurchasesUpdatedListener
                }

                pluginScope.launch {
                    val ackOk = acknowledgeIfNeeded(targetPurchase)
                    val resolvedProductId = targetPurchase.products.firstOrNull() ?: expectedProductId
                    call.resolve(
                        JSObject().apply {
                            put("ok", true)
                            put("purchased", true)
                            put("productId", resolvedProductId)
                            put("purchaseToken", targetPurchase.purchaseToken)
                            put("orderId", targetPurchase.orderId ?: "")
                            put("acknowledged", ackOk)
                        }
                    )
                }
            }

            BillingClient.BillingResponseCode.USER_CANCELED -> {
                call.resolve(
                    JSObject().apply {
                        put("ok", false)
                        put("purchased", false)
                        put("canceled", true)
                        put("message", "Compra cancelada por el usuario.")
                    }
                )
            }

            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> {
                pluginScope.launch {
                    val existing = findActiveSubscriptionPurchase(expectedProductId)
                    if (existing != null) {
                        val ackOk = acknowledgeIfNeeded(existing)
                        call.resolve(
                            JSObject().apply {
                                put("ok", true)
                                put("purchased", true)
                                put("productId", existing.products.firstOrNull() ?: expectedProductId)
                                put("purchaseToken", existing.purchaseToken)
                                put("orderId", existing.orderId ?: "")
                                put("acknowledged", ackOk)
                            }
                        )
                    } else {
                        call.resolve(
                            JSObject().apply {
                                put("ok", false)
                                put("purchased", false)
                                put("message", "Ya tienes esta suscripción activa en Google Play.")
                            }
                        )
                    }
                }
            }

            else -> {
                call.resolve(
                    JSObject().apply {
                        put("ok", false)
                        put("purchased", false)
                        put(
                            "message",
                            billingResult.debugMessage.ifBlank {
                                "No se pudo completar la suscripción en Google Play (código ${billingResult.responseCode})."
                            }
                        )
                    }
                )
            }
        }
    }

    override fun handleOnDestroy() {
        pendingPurchaseCall = null
        try {
            billingClient?.endConnection()
        } catch (_: Exception) {
        }
        billingClient = null
        pluginScope.cancel()
        super.handleOnDestroy()
    }

    private suspend fun ensureConnected(): BillingClient? = connectMutex.withLock {
        val current = billingClient
        if (current != null && current.isReady) {
            return@withLock current
        }

        val client = current ?: BillingClient.newBuilder(context)
            .setListener(purchasesUpdatedListener)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder()
                    .enableOneTimeProducts()
                    .enablePrepaidPlans()
                    .build()
            )
            .build()
            .also { billingClient = it }

        val deferred = CompletableDeferred<Boolean>()
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(billingResult: BillingResult) {
                if (!deferred.isCompleted) {
                    deferred.complete(billingResult.responseCode == BillingClient.BillingResponseCode.OK)
                }
            }

            override fun onBillingServiceDisconnected() {
                if (!deferred.isCompleted) {
                    deferred.complete(false)
                }
            }
        })

        val ready = try {
            deferred.await()
        } catch (_: Exception) {
            false
        }

        if (ready && client.isReady) client else null
    }

    private suspend fun acknowledgeIfNeeded(purchase: Purchase): Boolean {
        if (purchase.isAcknowledged) return true
        val client = ensureConnected() ?: return false
        return try {
            val params = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(purchase.purchaseToken)
                .build()
            val result = client.acknowledgePurchase(params)
            result.responseCode == BillingClient.BillingResponseCode.OK
        } catch (_: Exception) {
            false
        }
    }

    private suspend fun querySubscriptionProduct(productId: String): ProductDetails? {
        val client = ensureConnected() ?: return null
        val product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(productId)
            .setProductType(BillingClient.ProductType.SUBS)
            .build()
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(listOf(product))
            .build()
        val result = client.queryProductDetails(params)
        if (result.billingResult.responseCode != BillingClient.BillingResponseCode.OK) {
            return null
        }
        return result.productDetailsList?.firstOrNull { it.productId == productId }
            ?: result.productDetailsList?.firstOrNull()
    }

    private data class ResolvedOffer(
        val freeTrialOfferToken: String?,
        val freeTrialPeriod: String?,
        val baseOfferToken: String?,
        val formattedPrice: String
    )

    private fun extractOffers(details: ProductDetails): ResolvedOffer {
        val offers = details.subscriptionOfferDetails.orEmpty()
        var freeTrialToken: String? = null
        var freeTrialPeriod: String? = null
        var baseOfferToken: String? = null
        var paidFormattedPrice = ""

        for (offer in offers) {
            val phases = offer.pricingPhases.pricingPhaseList
            val freePhase = phases.firstOrNull { it.priceAmountMicros == 0L }
            val paidPhase = phases.lastOrNull { it.priceAmountMicros > 0L } ?: phases.lastOrNull()

            if (paidPhase != null && paidFormattedPrice.isBlank()) {
                paidFormattedPrice = paidPhase.formattedPrice
            }

            if (freePhase != null && freeTrialToken == null) {
                freeTrialToken = offer.offerToken
                freeTrialPeriod = freePhase.billingPeriod
            } else if (freePhase == null && baseOfferToken == null) {
                baseOfferToken = offer.offerToken
                if (paidPhase != null) {
                    paidFormattedPrice = paidPhase.formattedPrice
                }
            }
        }

        if (baseOfferToken == null) {
            baseOfferToken = offers.firstOrNull()?.offerToken
        }

        return ResolvedOffer(
            freeTrialOfferToken = freeTrialToken,
            freeTrialPeriod = freeTrialPeriod,
            baseOfferToken = baseOfferToken,
            formattedPrice = paidFormattedPrice.ifBlank { "1,99 €" }
        )
    }

    private suspend fun findActiveSubscriptionPurchase(productId: String): Purchase? {
        val client = ensureConnected() ?: return null
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.SUBS)
            .build()
        val result = client.queryPurchasesAsync(params)
        if (result.billingResult.responseCode != BillingClient.BillingResponseCode.OK) {
            return null
        }
        return result.purchasesList.firstOrNull {
            it.purchaseState == Purchase.PurchaseState.PURCHASED &&
                (it.products.contains(productId) || it.products.isNotEmpty())
        }
    }

    @PluginMethod
    fun querySubscriptionDetails(call: PluginCall) {
        val productId = call.getString("productId")?.takeIf { it.isNotBlank() } ?: DEFAULT_PRODUCT_ID

        pluginScope.launch {
            try {
                val details = querySubscriptionProduct(productId)
                if (details == null) {
                    call.resolve(
                        JSObject().apply {
                            put("available", false)
                            put("productId", productId)
                            put("title", "Nutrievolution PRO")
                            put("formattedPrice", "1,99 €")
                            put("hasFreeTrial", false)
                            put("freeTrialPeriod", "")
                            put("offerToken", "")
                            put("baseOfferToken", "")
                        }
                    )
                    return@launch
                }

                val resolved = extractOffers(details)
                val preferredToken = resolved.freeTrialOfferToken ?: resolved.baseOfferToken ?: ""
                call.resolve(
                    JSObject().apply {
                        put("available", true)
                        put("productId", details.productId)
                        put("title", details.title)
                        put("formattedPrice", resolved.formattedPrice)
                        put("hasFreeTrial", resolved.freeTrialOfferToken != null)
                        put("freeTrialPeriod", resolved.freeTrialPeriod ?: "")
                        put("offerToken", preferredToken)
                        put("baseOfferToken", resolved.baseOfferToken ?: "")
                    }
                )
            } catch (e: Exception) {
                call.resolve(
                    JSObject().apply {
                        put("available", false)
                        put("productId", productId)
                        put("title", "Nutrievolution PRO")
                        put("formattedPrice", "1,99 €")
                        put("hasFreeTrial", false)
                        put("freeTrialPeriod", "")
                        put("offerToken", "")
                        put("baseOfferToken", "")
                        put("message", e.localizedMessage ?: "Error al consultar Google Play Billing.")
                    }
                )
            }
        }
    }

    @PluginMethod
    fun purchaseSubscription(call: PluginCall) {
        val productId = call.getString("productId")?.takeIf { it.isNotBlank() } ?: DEFAULT_PRODUCT_ID
        val currentActivity = bridge?.activity
        if (currentActivity == null) {
            call.resolve(
                JSObject().apply {
                    put("ok", false)
                    put("purchased", false)
                    put("message", "No se pudo iniciar la ventana de compra de Google Play.")
                }
            )
            return
        }

        pluginScope.launch {
            try {
                val client = ensureConnected()
                val details = if (client != null) querySubscriptionProduct(productId) else null
                if (client == null || details == null) {
                    call.resolve(
                        JSObject().apply {
                            put("ok", false)
                            put("purchased", false)
                            put("message", "La suscripción no está disponible todavía en Google Play.")
                        }
                    )
                    return@launch
                }

                val resolved = extractOffers(details)
                val offerToken = resolved.freeTrialOfferToken ?: resolved.baseOfferToken
                if (offerToken.isNullOrBlank()) {
                    call.resolve(
                        JSObject().apply {
                            put("ok", false)
                            put("purchased", false)
                            put("message", "No se encontró una oferta activa para esta suscripción en Google Play.")
                        }
                    )
                    return@launch
                }

                val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
                    .setProductDetails(details)
                    .setOfferToken(offerToken)
                    .build()

                val flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(listOf(productParams))
                    .build()

                pendingPurchaseCall?.resolve(
                    JSObject().apply {
                        put("ok", false)
                        put("purchased", false)
                        put("canceled", true)
                        put("message", "Compra anterior reemplazada.")
                    }
                )
                pendingPurchaseCall = call
                pendingProductId = productId

                currentActivity.runOnUiThread {
                    val launchResult = client.launchBillingFlow(currentActivity, flowParams)
                    if (launchResult.responseCode != BillingClient.BillingResponseCode.OK) {
                        val failedCall = pendingPurchaseCall
                        pendingPurchaseCall = null
                        failedCall?.resolve(
                            JSObject().apply {
                                put("ok", false)
                                put("purchased", false)
                                put(
                                    "message",
                                    launchResult.debugMessage.ifBlank {
                                        "No se pudo abrir Google Play Billing (código ${launchResult.responseCode})."
                                    }
                                )
                            }
                        )
                    }
                }
            } catch (e: Exception) {
                pendingPurchaseCall = null
                call.resolve(
                    JSObject().apply {
                        put("ok", false)
                        put("purchased", false)
                        put("message", e.localizedMessage ?: "Error al iniciar la compra en Google Play.")
                    }
                )
            }
        }
    }

    @PluginMethod
    fun queryActivePurchases(call: PluginCall) {
        pluginScope.launch {
            try {
                val client = ensureConnected()
                if (client == null) {
                    call.resolve(
                        JSObject().apply {
                            put("active", false)
                            put("purchases", JSArray())
                        }
                    )
                    return@launch
                }

                val params = QueryPurchasesParams.newBuilder()
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build()
                val result = client.queryPurchasesAsync(params)
                if (result.billingResult.responseCode != BillingClient.BillingResponseCode.OK) {
                    call.resolve(
                        JSObject().apply {
                            put("active", false)
                            put("purchases", JSArray())
                        }
                    )
                    return@launch
                }

                val purchasedList = result.purchasesList.filter {
                    it.purchaseState == Purchase.PurchaseState.PURCHASED
                }

                val arr = JSArray()
                for (p in purchasedList) {
                    val ackOk = acknowledgeIfNeeded(p)
                    val obj = JSObject().apply {
                        put("productId", p.products.firstOrNull() ?: DEFAULT_PRODUCT_ID)
                        put("purchaseToken", p.purchaseToken)
                        put("orderId", p.orderId ?: "")
                        put("isAcknowledged", ackOk)
                    }
                    arr.put(obj)
                }

                call.resolve(
                    JSObject().apply {
                        put("active", arr.length() > 0)
                        put("purchases", arr)
                    }
                )
            } catch (_: Exception) {
                call.resolve(
                    JSObject().apply {
                        put("active", false)
                        put("purchases", JSArray())
                    }
                )
            }
        }
    }

    companion object {
        private const val DEFAULT_PRODUCT_ID = "nutrievolution_pro_monthly"
    }
}
