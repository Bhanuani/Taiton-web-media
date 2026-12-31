package com.taiton.hardware;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Hardware/TEE-backed AndroidKeyStore AES-256-GCM storage for customer session tokens.
 * Never persists plaintext tokens or passwords on disk.
 */
@CapacitorPlugin(name = "TaitonAuth")
public class TaitonAuthPlugin extends Plugin {

    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "taiton_customer_session_aes_key";
    private static final String PREFS_NAME = "taiton_secure_auth_prefs";
    private static final String KEY_ENCRYPTED_SESSION = "enc_session_v1";
    private static final String KEY_HAS_AUTHENTICATED_BEFORE = "has_authenticated_before";
    private static final String KEY_REMEMBER_ME = "remember_me";
    private static final String KEY_REMEMBERED_IDENTIFIER = "remembered_identifier";
    private static final String KEY_ENCRYPTED_GEMINI_KEY = "enc_gemini_key_v1";
    private static final String KEY_GEMINI_MODEL = "gemini_model_pref_v1";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_TAG_LENGTH_BITS = 128;

    private final ExecutorService authExecutor = Executors.newSingleThreadExecutor();

    @Override
    protected void handleOnDestroy() {
        authExecutor.shutdownNow();
        super.handleOnDestroy();
    }

    private synchronized SecretKey getOrCreateSecretKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(ANDROID_KEYSTORE);
        ks.load(null);
        if (ks.containsAlias(KEY_ALIAS)) {
            KeyStore.Entry entry = ks.getEntry(KEY_ALIAS, null);
            if (entry instanceof KeyStore.SecretKeyEntry) {
                return ((KeyStore.SecretKeyEntry) entry).getSecretKey();
            }
        }

        KeyGenerator keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build();
        keyGen.init(spec);
        return keyGen.generateKey();
    }

    private String encryptString(String plaintext) throws Exception {
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey());
        byte[] iv = cipher.getIV();
        byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(iv, Base64.NO_WRAP)
            + ":"
            + Base64.encodeToString(ciphertext, Base64.NO_WRAP);
    }

    private String decryptString(String payload) throws Exception {
        if (payload == null || payload.isEmpty()) return null;
        String[] parts = payload.split(":", 2);
        if (parts.length != 2) return null;
        byte[] iv = Base64.decode(parts[0], Base64.NO_WRAP);
        byte[] ciphertext = Base64.decode(parts[1], Base64.NO_WRAP);
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateSecretKey(), new GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv));
        byte[] plainBytes = cipher.doFinal(ciphertext);
        return new String(plainBytes, StandardCharsets.UTF_8);
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void getAuthState(PluginCall call) {
        authExecutor.execute(() -> {
            SharedPreferences p = prefs();
            String enc = p.getString(KEY_ENCRYPTED_SESSION, null);
            String sessionJson = null;
            if (enc != null && !enc.isEmpty()) {
                try {
                    sessionJson = decryptString(enc);
                } catch (Exception e) {
                    // Invalidate unreadable/corrupted ciphertext rather than failing silently
                    p.edit().remove(KEY_ENCRYPTED_SESSION).apply();
                    sessionJson = null;
                }
            }

            JSObject out = new JSObject();
            out.put("hasToken", sessionJson != null && !sessionJson.isEmpty());
            out.put("sessionJson", sessionJson != null ? sessionJson : "");
            out.put("hasAuthenticatedBefore", p.getBoolean(KEY_HAS_AUTHENTICATED_BEFORE, false));
            out.put("rememberMe", p.getBoolean(KEY_REMEMBER_ME, true));
            out.put("rememberedIdentifier", p.getString(KEY_REMEMBERED_IDENTIFIER, ""));
            out.put("keystoreBacked", true);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void saveSession(PluginCall call) {
        String sessionJson = call.getString("sessionJson");
        boolean rememberMe = Boolean.TRUE.equals(call.getBoolean("rememberMe", true));
        boolean markAuthenticated = Boolean.TRUE.equals(call.getBoolean("markAuthenticated", true));
        String identifierHint = call.getString("identifierHint", "");
        if (sessionJson == null || sessionJson.trim().isEmpty()) {
            call.reject("Missing session payload");
            return;
        }

        authExecutor.execute(() -> {
            try {
                String encrypted = encryptString(sessionJson);
                SharedPreferences.Editor editor = prefs().edit()
                    .putString(KEY_ENCRYPTED_SESSION, encrypted)
                    .putBoolean(KEY_REMEMBER_ME, rememberMe);

                if (markAuthenticated) {
                    editor.putBoolean(KEY_HAS_AUTHENTICATED_BEFORE, true);
                }

                if (rememberMe && identifierHint != null && !identifierHint.trim().isEmpty()) {
                    editor.putString(KEY_REMEMBERED_IDENTIFIER, identifierHint.trim());
                } else if (!rememberMe) {
                    editor.remove(KEY_REMEMBERED_IDENTIFIER);
                }
                editor.apply();

                JSObject out = new JSObject();
                out.put("saved", true);
                out.put("keystoreBacked", true);
                call.resolve(out);
            } catch (Exception e) {
                call.reject("Unable to encrypt session in AndroidKeyStore: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void clearSession(PluginCall call) {
        boolean preserveReturningFlag = Boolean.TRUE.equals(call.getBoolean("preserveReturningFlag", true));
        authExecutor.execute(() -> {
            SharedPreferences.Editor editor = prefs().edit().remove(KEY_ENCRYPTED_SESSION);
            if (!preserveReturningFlag) {
                editor.remove(KEY_HAS_AUTHENTICATED_BEFORE).remove(KEY_REMEMBERED_IDENTIFIER);
            }
            editor.commit();

            JSObject out = new JSObject();
            out.put("cleared", true);
            out.put("hasAuthenticatedBefore", prefs().getBoolean(KEY_HAS_AUTHENTICATED_BEFORE, false));
            call.resolve(out);
        });
    }

    @PluginMethod
    public void getGeminiConfig(PluginCall call) {
        authExecutor.execute(() -> {
            SharedPreferences p = prefs();
            String encKey = p.getString(KEY_ENCRYPTED_GEMINI_KEY, null);
            String apiKey = null;
            if (encKey != null && !encKey.isEmpty()) {
                try {
                    apiKey = decryptString(encKey);
                } catch (Exception e) {
                    p.edit().remove(KEY_ENCRYPTED_GEMINI_KEY).commit();
                    apiKey = null;
                }
            }

            String model = p.getString(KEY_GEMINI_MODEL, "");
            JSObject out = new JSObject();
            out.put("hasKey", apiKey != null && !apiKey.trim().isEmpty());
            out.put("apiKey", apiKey != null ? apiKey : "");
            out.put("model", model != null ? model : "");
            out.put("keystoreBacked", true);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void saveGeminiConfig(PluginCall call) {
        String rawKey = call.getString("apiKey", null);
        String model = call.getString("model", null);
        authExecutor.execute(() -> {
            try {
                SharedPreferences.Editor editor = prefs().edit();
                if (rawKey != null && !rawKey.trim().isEmpty()) {
                    String encrypted = encryptString(rawKey.trim());
                    editor.putString(KEY_ENCRYPTED_GEMINI_KEY, encrypted);
                }
                if (model != null && !model.trim().isEmpty()) {
                    editor.putString(KEY_GEMINI_MODEL, model.trim());
                }
                editor.commit();

                String storedEnc = prefs().getString(KEY_ENCRYPTED_GEMINI_KEY, null);
                JSObject out = new JSObject();
                out.put("saved", true);
                out.put("hasKey", storedEnc != null && !storedEnc.isEmpty());
                out.put("model", prefs().getString(KEY_GEMINI_MODEL, ""));
                out.put("keystoreBacked", true);
                call.resolve(out);
            } catch (Exception e) {
                call.reject("Unable to save Gemini configuration in AndroidKeyStore");
            }
        });
    }

    @PluginMethod
    public void clearGeminiConfig(PluginCall call) {
        authExecutor.execute(() -> {
            prefs().edit().remove(KEY_ENCRYPTED_GEMINI_KEY).commit();
            JSObject out = new JSObject();
            out.put("cleared", true);
            out.put("hasKey", false);
            call.resolve(out);
        });
    }
}
