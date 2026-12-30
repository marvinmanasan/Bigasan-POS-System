package ph.bigasan.pos;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.regex.Pattern;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** What the page may ask of the phone. The other side is src/phone.ts. */
@CapacitorPlugin(name = "Shop")
public class ShopPlugin extends Plugin {

    private static final String KEY_NAME = "bigasan-device";
    private static final String FOLDER = "Download/Bigasan POS Backups/";
    private static final Pattern DAILY = Pattern.compile("Bigasan-\\d{4}-\\d{2}-\\d{2}\\.bigasan");
    private static final int KEEP_DAYS = 60;

    /** The key never leaves the key store of this phone. */
    private SecretKey guardKey() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        SecretKey saved = (SecretKey) store.getKey(KEY_NAME, null);
        if (saved != null) return saved;
        KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        maker.init(
            new KeyGenParameterSpec.Builder(KEY_NAME, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        );
        return maker.generateKey();
    }

    /** 32 random bytes. The saved copy opens only on this phone. */
    @PluginMethod
    public synchronized void deviceSecret(PluginCall call) {
        try {
            SharedPreferences saved = getContext().getSharedPreferences("device", Context.MODE_PRIVATE);
            String box = saved.getString("secret", null);
            byte[] secret = box == null ? null : open(box);
            if (secret == null) {
                secret = new byte[32];
                new SecureRandom().nextBytes(secret);
                if (!saved.edit().putString("secret", seal(secret)).commit()) throw new IOException("Not saved");
            }
            call.resolve(new JSObject().put("secret", Base64.encodeToString(secret, Base64.NO_WRAP)));
        } catch (Exception error) {
            call.reject("This phone could not protect the key.");
        }
    }

    private String seal(byte[] secret) throws GeneralSecurityException, IOException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, guardKey());
        return (
            Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) +
            ":" +
            Base64.encodeToString(cipher.doFinal(secret), Base64.NO_WRAP)
        );
    }

    /** Null when the phone lost its key. Then the recovery code is needed. */
    private byte[] open(String box) throws IOException {
        String[] parts = box.split(":");
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(
                Cipher.DECRYPT_MODE,
                guardKey(),
                new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP))
            );
            return cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP));
        } catch (GeneralSecurityException error) {
            return null;
        }
    }

    /** One encrypted file per day in Downloads, where it outlives the app. */
    @PluginMethod
    public synchronized void saveBackup(PluginCall call) {
        String name = call.getString("name", "");
        String text = call.getString("text", "");
        if (!DAILY.matcher(name).matches() || text.isEmpty()) {
            call.reject("This is not a backup.");
            return;
        }
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) saveInDownloads(name, bytes);
            else saveInOwnFolder(name, bytes);
            call.resolve();
        } catch (Exception error) {
            call.reject("The backup was not saved.");
        }
    }

    private void saveInOwnFolder(String name, byte[] bytes) throws IOException {
        File folder = getContext().getExternalFilesDir("backups");
        File draft = new File(folder, name + ".tmp");
        try (FileOutputStream out = new FileOutputStream(draft)) {
            out.write(bytes);
            out.getFD().sync();
        }
        if (!draft.renameTo(new File(folder, name))) throw new IOException("Not saved");
    }

    private void saveInDownloads(String name, byte[] bytes) throws IOException {
        ContentResolver files = getContext().getContentResolver();
        Uri downloads = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, "new-" + name);
        values.put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
        values.put(MediaStore.Downloads.RELATIVE_PATH, FOLDER);
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri file = files.insert(downloads, values);
        if (file == null) throw new IOException("Not saved");
        try (OutputStream out = files.openOutputStream(file)) {
            if (out == null) throw new IOException("Not saved");
            out.write(bytes);
        } catch (IOException error) {
            files.delete(file, null, null);
            throw error;
        }
        // The new file is whole, so the older one of today can go.
        int days = 0;
        try (
            Cursor row = files.query(
                downloads,
                new String[] {
                    MediaStore.Downloads._ID,
                    MediaStore.Downloads.DISPLAY_NAME,
                    MediaStore.Downloads.SIZE
                },
                MediaStore.Downloads.RELATIVE_PATH + "=?",
                new String[] { FOLDER },
                MediaStore.Downloads.DISPLAY_NAME + " DESC"
            )
        ) {
            while (row != null && row.moveToNext()) {
                Uri old = ContentUris.withAppendedId(downloads, row.getLong(0));
                String oldName = row.getString(1);
                if (!DAILY.matcher(oldName).matches()) continue;
                if (!oldName.equals(name)) {
                    if (++days >= KEEP_DAYS) files.delete(old, null, null);
                } else if (bytes.length < row.getLong(2) * 0.8) {
                    // Much smaller: the records were replaced today. Keep both.
                    ContentValues earlier = new ContentValues();
                    earlier.put(
                        MediaStore.Downloads.DISPLAY_NAME,
                        name.replace(".bigasan", "-earlier-" + System.currentTimeMillis() + ".bigasan")
                    );
                    files.update(old, earlier, null, null);
                } else {
                    files.delete(old, null, null);
                }
            }
        }
        ContentValues ready = new ContentValues();
        ready.put(MediaStore.Downloads.DISPLAY_NAME, name);
        ready.put(MediaStore.Downloads.IS_PENDING, 0);
        files.update(file, ready, null, null);
    }

    /** The file that waits for a place. Android closes an app that keeps much
     * data in its saved state, so the text must not stay in the call. */
    private String waiting;

    /** Lets the owner choose where a file goes. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        waiting = call.getString("text", "");
        call.getData().remove("text");
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "application/octet-stream"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "bigasan"));
        startActivityForResult(call, intent, "fileChosen");
    }

    @ActivityCallback
    private void fileChosen(PluginCall call, ActivityResult result) {
        String text = waiting;
        waiting = null;
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve();
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
            if (out == null || text == null) throw new IOException("Not saved");
            out.write(text.getBytes(StandardCharsets.UTF_8));
            call.resolve();
        } catch (IOException error) {
            call.reject("The file was not saved.");
        }
    }

    @PluginMethod
    public void print(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            PrintManager printer = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            printer.print(
                "Bigasan POS",
                getBridge().getWebView().createPrintDocumentAdapter("Bigasan POS"),
                new PrintAttributes.Builder().build()
            );
            call.resolve();
        });
    }
}
