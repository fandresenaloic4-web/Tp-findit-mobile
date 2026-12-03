package com.tedavit.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FirebaseConfig")
public class FirebaseConfigPlugin extends Plugin {
    @PluginMethod
    public void isConfigured(PluginCall call) {
        int resourceId = getContext().getResources().getIdentifier(
            "google_app_id",
            "string",
            getContext().getPackageName()
        );
        JSObject result = new JSObject();
        result.put("configured", resourceId != 0 && !getContext().getString(resourceId).isEmpty());
        call.resolve(result);
    }
}
