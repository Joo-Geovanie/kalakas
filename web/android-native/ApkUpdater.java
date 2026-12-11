package id.kalakas.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdater extends Plugin {
    private static final String RELEASE_URL =
        "https://github.com/Joo-Geovanie/kalakas/releases/download/latest-apk/KalaKas.apk";
    private static final long LIMIT = 128L * 1024 * 1024;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    private File apk() {
        return new File(getContext().getCacheDir(), "kalakas-update.apk");
    }

    @PluginMethod
    public void download(PluginCall call) {
        final int build = call.getInt("build", 0);
        final String checksum = call.getString("sha256", "");
        if (build < 1 || !checksum.matches("[a-f0-9]{64}")) {
            call.reject("Informasi pembaruan belum lengkap.");
            return;
        }
        worker.execute(() -> {
            File part = new File(getContext().getCacheDir(), "kalakas-update.part.apk");
            try {
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                HttpsURLConnection connection = (HttpsURLConnection) new URL(RELEASE_URL).openConnection();
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                try {
                    if (connection.getResponseCode() != 200) throw new IOException("APK belum tersedia.");
                    long total = 0;
                    try (InputStream input = connection.getInputStream();
                         FileOutputStream output = new FileOutputStream(part)) {
                        byte[] buffer = new byte[32768];
                        int count;
                        while ((count = input.read(buffer)) != -1) {
                            total += count;
                            if (total > LIMIT || Thread.currentThread().isInterrupted()) throw new IOException("Unduhan dihentikan.");
                            digest.update(buffer, 0, count);
                            output.write(buffer, 0, count);
                        }
                    }
                } finally {
                    connection.disconnect();
                }
                StringBuilder hex = new StringBuilder(64);
                for (byte b : digest.digest()) hex.append(String.format("%02x", b & 255));
                if (!checksum.contentEquals(hex)) throw new IOException("Rilis berubah. Coba unduh lagi.");
                verifyArchive(part, build);
                if (!part.renameTo(apk())) throw new IOException("Gagal menyimpan APK.");
                call.resolve();
            } catch (Exception e) {
                call.reject("Unduhan gagal. Periksa koneksi lalu coba lagi.", e);
            } finally {
                part.delete();
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void verifyArchive(File file, int build) throws Exception {
        PackageManager pm = getContext().getPackageManager();
        String id = getContext().getPackageName();
        PackageInfo installed = pm.getPackageInfo(id, PackageManager.GET_SIGNATURES);
        PackageInfo update = pm.getPackageArchiveInfo(file.getPath(), PackageManager.GET_SIGNATURES);
        if (update == null || !id.equals(update.packageName) || PackageInfoCompat.getLongVersionCode(update) != build
            || build <= PackageInfoCompat.getLongVersionCode(installed) || installed.signatures == null
            || installed.signatures.length == 0 || !Arrays.equals(installed.signatures, update.signatures)) {
            throw new IOException("Paket pembaruan tidak cocok.");
        }
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    @PluginMethod
    public void install(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                if (!canInstall()) {
                    Intent permission = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getContext().getPackageName()));
                    startActivityForResult(call, permission, "permissionResult");
                } else {
                    openInstaller(call);
                }
            } catch (RuntimeException e) {
                call.reject("Pengaturan pemasangan tidak dapat dibuka.", e);
            }
        });
    }

    @ActivityCallback
    private void permissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (!canInstall()) {
            call.reject("Izinkan KalaKas memasang pembaruan, lalu coba lagi.");
            return;
        }
        openInstaller(call);
    }

    @SuppressWarnings("deprecation")
    private void openInstaller(PluginCall call) {
        worker.execute(() -> {
            try {
                verifyArchive(apk(), call.getInt("build", 0));
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk());
                Intent installer = new Intent(Intent.ACTION_INSTALL_PACKAGE, uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    .putExtra(Intent.EXTRA_RETURN_RESULT, true);
                getActivity().runOnUiThread(() -> {
                    try {
                        startActivityForResult(call, installer, "installResult");
                    } catch (RuntimeException e) {
                        call.reject("Pemasang Android tidak dapat dibuka.", e);
                    }
                });
            } catch (Exception e) {
                call.reject("APK belum siap. Unduh kembali.", "DOWNLOAD_REQUIRED", e);
            }
        });
    }

    @ActivityCallback
    private void installResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK) {
            apk().delete();
            call.resolve();
        } else {
            call.reject("Pembaruan belum dipasang.");
        }
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdownNow();
    }
}
