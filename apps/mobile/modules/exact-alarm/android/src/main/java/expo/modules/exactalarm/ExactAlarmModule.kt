package expo.modules.exactalarm

import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Puente mínimo con AlarmManager para el permiso de ALARMA EXACTA.
//
// Por qué existe: expo-notifications ya usa la alarma exacta cuando puede
// (ExpoSchedulingDelegate: si `canScheduleExactAlarms()` es true usa
// `setExactAndAllowWhileIdle`, y si no cae a la INEXACTA), pero NO expone ese
// chequeo a JavaScript. Sin poder consultarlo, la app no puede saber si sus
// recordatorios van a llegar a horario o si el sistema los va a diferir — que es
// exactamente el bug que vimos en ColorOS, donde la alarma inexacta se corría ~3
// días.
//
// Y ahora hace falta de verdad: pasamos de USE_EXACT_ALARM (que se concede solo,
// pero Google Play solo se lo permite a apps de alarma/calendario — Recallyah es de
// hábitos, así que NO califica y bloquearía la publicación) a SCHEDULE_EXACT_ALARM,
// que lo concede el usuario y en Android 13+ viene DENEGADO por defecto.
class ExactAlarmModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExactAlarm")

    // ¿Puede la app programar alarmas exactas AHORA MISMO?
    //
    // Antes de Android 12 (S) no existe el permiso: la alarma exacta es un derecho
    // de toda app, así que devolvemos true. De ahí en adelante, lo decide el
    // usuario y puede REVOCARLO en cualquier momento — por eso se consulta cada vez
    // y no se cachea.
    Function("canScheduleExactAlarms") {
      val context = appContext.reactContext ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return@Function true
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      alarmManager.canScheduleExactAlarms()
    }

    // Abre la pantalla del sistema donde se concede ("Alarmas y recordatorios").
    // No hay diálogo in-app para esto: Android obliga a pasar por Ajustes.
    AsyncFunction("openSettings") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return@AsyncFunction false

      val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
        data = Uri.parse("package:${context.packageName}")
        // Se lanza desde fuera de una Activity: sin esto, Android tira
        // ActivityNotFoundException/AndroidRuntimeException.
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }

      // Algunos fabricantes (y algunas ROMs recortadas) no traen esa pantalla. Si
      // no existe, caemos a los ajustes de la app en vez de crashear: es peor
      // dejar al usuario sin salida que llevarlo a un lugar aproximado.
      try {
        context.startActivity(intent)
        true
      } catch (e: Exception) {
        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
          data = Uri.parse("package:${context.packageName}")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
          context.startActivity(fallback)
          true
        } catch (e2: Exception) {
          false
        }
      }
    }
  }
}
