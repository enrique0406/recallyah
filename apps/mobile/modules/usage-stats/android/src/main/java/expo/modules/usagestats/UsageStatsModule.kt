package expo.modules.usagestats

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Puente con UsageStatsManager + el permiso especial PACKAGE_USAGE_STATS.
//
// NO es un permiso runtime (no hay diálogo in-app). El usuario tiene que
// activarlo en Ajustes → Acceso especial → Uso de datos de apps. Este módulo
// solo: (1) pregunta si ya está concedido, (2) abre esa pantalla, (3) lee el
// tiempo en primer plano por paquete entre dos timestamps.
class UsageStatsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("UsageStats")

    Function("hasUsageAccess") {
      val context = appContext.reactContext ?: return@Function false
      hasUsageAccess(context)
    }

    AsyncFunction("openSettings") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      val targeted = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
        data = Uri.parse("package:${context.packageName}")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      try {
        context.startActivity(targeted)
        true
      } catch (e: Exception) {
        // Varias ROMs ignoran el extra de package y/o no tienen el intent
        // filtrado. Caemos a la lista completa de "Uso de datos de apps".
        val list = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
          context.startActivity(list)
          true
        } catch (e2: Exception) {
          false
        }
      }
    }

    // Segundos en primer plano por packageName entre `fromMs` y `toMs`.
    Function("queryUsage") { fromMs: Double, toMs: Double ->
      val context = appContext.reactContext ?: return@Function emptyList<Map<String, Any>>()
      if (!hasUsageAccess(context)) return@Function emptyList<Map<String, Any>>()

      val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val start = fromMs.toLong().coerceAtLeast(0)
      val end = toMs.toLong().coerceAtLeast(start)
      val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_BEST, start, end) ?: emptyList()

      stats
        .filter { it.totalTimeInForeground > 0 && !it.packageName.isNullOrBlank() }
        .map { row ->
          mapOf(
            "packageName" to row.packageName,
            "seconds" to (row.totalTimeInForeground / 1000L).toInt(),
          )
        }
    }
  }

  private fun hasUsageAccess(context: Context): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        appOps.unsafeCheckOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          context.packageName,
        )
      } else {
        @Suppress("DEPRECATION")
        appOps.checkOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          context.packageName,
        )
      }
    return mode == AppOpsManager.MODE_ALLOWED
  }
}
