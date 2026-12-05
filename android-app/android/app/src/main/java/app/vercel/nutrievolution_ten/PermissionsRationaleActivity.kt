package app.vercel.nutrievolution_ten

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

/**
 * Actividad requerida por Google Health Connect para mostrar la política de privacidad
 * y el uso de permisos de salud de Nutrievolution.
 */
class PermissionsRationaleActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val privacyIntent = Intent(
            Intent.ACTION_VIEW,
            Uri.parse("https://nutrievolution-ten.vercel.app/legal/privacidad")
        )
        startActivity(privacyIntent)
        finish()
    }
}
