package id.kalakas.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.NotificationChannel;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import android.app.NotificationManager;
import android.content.Intent;
import android.os.Build;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NotificationSettings")
public class NotificationSettings extends Plugin {
    @PluginMethod
    public void prepareBarChannel(PluginCall call) {
        String id = "kalakas_bar_priority";
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = getContext().getSystemService(NotificationManager.class);
            NotificationChannel old = manager.getNotificationChannel("kalakas_bar");
            if (old != null && (old.getImportance() == NotificationManager.IMPORTANCE_NONE ||
                    (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && old.hasUserSetImportance()))) {
                id = old.getId();
            } else if (manager.getNotificationChannel(id) == null) {
                NotificationChannel channel = new NotificationChannel(id, "Bar Harian Prioritas",
                    NotificationManager.IMPORTANCE_HIGH);
                channel.setSound(null, null);
                channel.enableVibration(false);
                channel.setShowBadge(false);
                manager.createNotificationChannel(channel);
            }
        }
        JSObject result = new JSObject();
        result.put("id", id);
        call.resolve(result);
    }

    private static final int BAR_ID = 900001;

    private PendingIntent shortcut(String tab, int code) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("kalakas://quick/" + tab),
            getContext(), MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(getContext(), code, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @PluginMethod
    public void showDailyBar(PluginCall call) {
        String channel = call.getString("channelId", "kalakas_bar_priority");
        String spending = call.getString("spending", "");
        String workout = call.getString("workout", "");
        int agenda = call.getInt("agenda", 0);
        String title = "Hari ini  •  " + agenda + " agenda";
        String body = "Pengeluaran " + spending + "  •  " + workout;
        NotificationManager manager = (NotificationManager) getContext().getSystemService(android.content.Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            for (StatusBarNotification status : manager.getActiveNotifications()) {
                if (status.getId() != BAR_ID) continue;
                Bundle extras = status.getNotification().extras;
                if (body.equals(extras.getString("kalakas.daily.summary"))
                    && title.equals(extras.getString(Notification.EXTRA_TITLE))
                    && channel.equals(extras.getString("kalakas.daily.channel"))) {
                    call.resolve();
                    return;
                }
            }
        }

        Bundle extras = new Bundle();
        extras.putString("kalakas.daily.summary", body);
        extras.putString("kalakas.daily.channel", channel);
        NotificationCompat.Builder base = new NotificationCompat.Builder(getContext(), channel)
            .setSmallIcon(R.drawable.ic_stat_cika).setColor(0xff2346d8)
            .setOngoing(true).setAutoCancel(false).setOnlyAlertOnce(true).setShowWhen(false)
            .setPriority(NotificationCompat.PRIORITY_HIGH).setSilent(true)
            .setContentIntent(shortcut("today", 100));
        Notification redacted = base.setContentTitle("KalaKas • Ringkasan hari ini")
            .setContentText("Buka KalaKas untuk melihat ringkasan.").build();
        Notification bar = base.setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(redacted)
            .setContentTitle(title).setContentText(body).setSubText("Ringkasan harian")
            .setLargeIcon(BitmapFactory.decodeResource(getContext().getResources(), R.drawable.cika_daily))
            .setStyle(new NotificationCompat.InboxStyle().setBigContentTitle(title)
                .addLine("Buku kas  •  " + spending).addLine("Olahraga  •  " + workout))
            .addAction(R.drawable.ic_stat_cika, "Catat kas", shortcut("finance", 101))
            .addAction(R.drawable.ic_stat_cika, "Olahraga", shortcut("workout", 102))
            .addAction(R.drawable.ic_stat_cika, "Agenda", shortcut("calendar", 103))
            .addExtras(extras).build();
        manager.notify(BAR_ID, bar);
        call.resolve();
    }

    @PluginMethod
    public void open(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:" + getContext().getPackageName()));
        getActivity().startActivity(intent);
        call.resolve();
    }
}
