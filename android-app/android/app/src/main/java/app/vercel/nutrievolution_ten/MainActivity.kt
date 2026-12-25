package app.vercel.nutrievolution_ten

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(HealthConnectBridgePlugin::class.java)
        registerPlugin(PlayBillingBridgePlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
