package id.kalakas.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(NotificationSettings.class);
        registerPlugin(ApkUpdater.class);
        super.onCreate(state);
    }
}
