package id.kalakas.app;

import android.app.NotificationChannel;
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

    @PluginMethod
    public void open(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:" + getContext().getPackageName()));
        getActivity().startActivity(intent);
        call.resolve();
    }
}
