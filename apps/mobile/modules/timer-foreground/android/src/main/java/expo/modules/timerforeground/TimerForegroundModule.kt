package expo.modules.timerforeground

import android.content.Intent
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TimerForegroundModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("HabitTimer")

    AsyncFunction("start") { title: String, endsAt: Double, itemId: String, cancelLabel: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val endsAtMs = endsAt.toLong()
      TimerForegroundService.prefs(context).edit()
        .putString(TimerForegroundService.KEY_STATUS, TimerForegroundService.STATUS_RUNNING)
        .putString(TimerForegroundService.KEY_ITEM, itemId)
        .apply()

      val intent = Intent(context, TimerForegroundService::class.java).apply {
        action = TimerForegroundService.ACTION_START
        putExtra(TimerForegroundService.EXTRA_TITLE, title)
        putExtra(TimerForegroundService.EXTRA_ENDS_AT, endsAtMs)
        putExtra(TimerForegroundService.EXTRA_CANCEL, cancelLabel)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
      true
    }

    AsyncFunction("stop") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      TimerForegroundService.prefs(context).edit()
        .putString(TimerForegroundService.KEY_STATUS, TimerForegroundService.STATUS_IDLE)
        .apply()
      val intent = Intent(context, TimerForegroundService::class.java).apply {
        action = TimerForegroundService.ACTION_STOP
      }
      context.startService(intent)
      true
    }

    Function("status") {
      val context = appContext.reactContext ?: return@Function mapOf(
        "status" to TimerForegroundService.STATUS_IDLE,
        "itemId" to "",
      )
      val p = TimerForegroundService.prefs(context)
      mapOf(
        "status" to (p.getString(TimerForegroundService.KEY_STATUS, TimerForegroundService.STATUS_IDLE)
          ?: TimerForegroundService.STATUS_IDLE),
        "itemId" to (p.getString(TimerForegroundService.KEY_ITEM, "") ?: ""),
      )
    }
  }
}
