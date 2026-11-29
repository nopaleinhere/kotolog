package com.sedate.kotolog;

import android.content.Context;
import com.lynx.tasm.provider.AbsTemplateProvider;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class KotoLogTemplateProvider extends AbsTemplateProvider {
    private final Context appContext;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    public KotoLogTemplateProvider(Context context) {
        this.appContext = context.getApplicationContext();
    }

    @Override
    public void loadTemplate(String url, Callback callback) {
        executor.execute(() -> {
            String assetPath = url == null ? "main.lynx.bundle" : url;
            if (assetPath.startsWith("assets://")) {
                assetPath = assetPath.substring("assets://".length());
            }
            if (assetPath.isEmpty()) {
                assetPath = "main.lynx.bundle";
            }

            try (InputStream is = appContext.getAssets().open(assetPath);
                 ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                byte[] chunk = new byte[16384];
                int read;
                while ((read = is.read(chunk)) != -1) {
                    buffer.write(chunk, 0, read);
                }
                callback.onSuccess(buffer.toByteArray());
            } catch (IOException e) {
                callback.onFailed(e.getMessage() != null ? e.getMessage() : "Failed to load bundle");
            }
        });
    }
}
