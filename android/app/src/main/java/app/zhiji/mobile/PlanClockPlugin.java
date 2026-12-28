package app.zhiji.mobile;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.UUID;

// SystemUI runs the chronometer. WebView owns the work segments and settlement.
@CapacitorPlugin(name = "PlanClock")
public class PlanClockPlugin extends Plugin {
    private static final String CHANNEL = "plan-clock";
    private static final int ID = 202602;

    private SharedPreferences preferences() {
        return getContext().getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
    }

    private PendingIntent action(String name, String token, String session) {
        Intent intent = new Intent(getContext(), MainActivity.class)
            .setAction("app.zhiji.mobile.clock." + name)
            .putExtra("clockToken", token)
            .putExtra("clockSession", session)
            .putExtra("clockAction", name)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(getContext(), ID, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    public void load() {
        handleOnNewIntent(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (intent == null) return;
        String token = intent.getStringExtra("clockToken");
        if (token == null || !token.equals(preferences().getString("token", null))) return;
        intent.removeExtra("clockToken");
        JSObject data = new JSObject();
        data.put("session", intent.getStringExtra("clockSession"));
        data.put("action", intent.getStringExtra("clockAction"));
        notifyListeners("clockAction", data, true);
    }

    @PluginMethod
    public void update(PluginCall call) {
        NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        String session = call.getString("session");
        if (session == null || !manager.areNotificationsEnabled()) {
            preferences().edit().remove("token").apply();
            manager.cancel(ID);
            call.resolve();
            return;
        }
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "计划计时", NotificationManager.IMPORTANCE_LOW));
        String token = UUID.randomUUID().toString();
        preferences().edit().putString("token", token).apply();
        boolean running = call.getBoolean("running", false);
        boolean countdown = call.getBoolean("countdown", false);
        long when = call.getLong("when", System.currentTimeMillis());
        Notification.Builder builder = new Notification.Builder(getContext(), CHANNEL)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(call.getString("title"))
            .setContentText(call.getString("label"))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(running)
            .setWhen(when)
            .setUsesChronometer(running)
            .setChronometerCountDown(countdown)
            .setContentIntent(action("open", token, session))
            .addAction(new Notification.Action.Builder(null, running ? "暂停" : "继续",
                action(running ? "pause" : "resume", token, session)).build())
            .addAction(new Notification.Action.Builder(null, "结束", action("finish", token, session)).build());
        if (running && countdown) builder.setTimeoutAfter(Math.max(1, when - System.currentTimeMillis()));
        manager.notify(ID, builder.build());
        call.resolve();
    }
}
