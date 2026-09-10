package expo.modules.timerforeground

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat

// Notificación persistente con cronómetro nativo (cuenta regresiva). Un solo
// servicio a la vez: la app no permite sesiones paralelas.
class TimerForegroundService : Service() {
  companion object {
    const val CHANNEL_ID = "habit_timer"
    const val NOTIF_ID = 7101
    const val ACTION_START = "START"
    const val ACTION_STOP = "STOP"
    const val ACTION_CANCEL = "CANCEL"
    const val EXTRA_TITLE = "title"
    const val EXTRA_ENDS_AT = "endsAt"
    const val EXTRA_CANCEL = "cancelLabel"
    const val PREFS = "habit_timer"
    const val KEY_STATUS = "status"
    const val KEY_ITEM = "itemId"

    const val STATUS_IDLE = "idle"
    const val STATUS_RUNNING = "running"
    const val STATUS_CANCELLED = "cancelled"

    fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  }

  private val handler = Handler(Looper.getMainLooper())
  private val finishRunnable = Runnable {
    prefs(this).edit().putString(KEY_STATUS, STATUS_IDLE).apply()
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        handler.removeCallbacks(finishRunnable)
        prefs(this).edit().putString(KEY_STATUS, STATUS_IDLE).apply()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        return START_NOT_STICKY
      }
      ACTION_CANCEL -> {
        handler.removeCallbacks(finishRunnable)
        prefs(this).edit().putString(KEY_STATUS, STATUS_CANCELLED).apply()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        return START_NOT_STICKY
      }
    }

    val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Recallyah"
    val endsAt = intent?.getLongExtra(EXTRA_ENDS_AT, 0L) ?: 0L
    val cancelLabel = intent?.getStringExtra(EXTRA_CANCEL) ?: "Cancelar"
    ensureChannel()

    val notification = buildNotification(title, endsAt, cancelLabel)
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NOTIF_ID, notification)
    }

    handler.removeCallbacks(finishRunnable)
    val delay = (endsAt - System.currentTimeMillis()).coerceAtLeast(0L)
    handler.postDelayed(finishRunnable, delay + 400)
    return START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(finishRunnable)
    super.onDestroy()
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val mgr = getSystemService(NotificationManager::class.java)
    if (mgr.getNotificationChannel(CHANNEL_ID) != null) return
    mgr.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, "Cronómetro", NotificationManager.IMPORTANCE_LOW).apply {
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
    )
  }

  private fun buildNotification(title: String, endsAt: Long, cancelLabel: String): Notification {
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val contentPi = PendingIntent.getActivity(
      this,
      0,
      launch,
      PendingIntent.FLAG_UPDATE_CURRENT or immutableFlag(),
    )

    val stopIntent = Intent(this, TimerForegroundService::class.java).setAction(ACTION_CANCEL)
    val stopPi = PendingIntent.getService(
      this,
      1,
      stopIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or immutableFlag(),
    )

    val icon = resources.getIdentifier("notification_icon", "drawable", packageName).let {
      if (it != 0) it else android.R.drawable.ic_lock_idle_alarm
    }

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(icon)
      .setContentTitle(title)
      .setContentIntent(contentPi)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setWhen(endsAt)
      .setShowWhen(true)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .addAction(0, cancelLabel, stopPi)
      .build()
  }

  private fun immutableFlag(): Int =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
}
