package com.bobcar.captain;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** واجهة الأيقونة العائمة للتطبيق: Capacitor.Plugins.BobBubble */
@CapacitorPlugin(name = "BobBubble")
public class BubblePlugin extends Plugin {
    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("allowed", Bubble.allowed(getContext()));
        r.put("enabled", Bubble.enabled(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void request(PluginCall call) {
        if (!Bubble.allowed(getContext()) && Build.VERSION.SDK_INT >= 23) {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void wake(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", Bubble.wake(getContext()));
        r.put("allowed", Bubble.allowed(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void setOnline(PluginCall call) {
        Bubble.setOnline(getContext(), Boolean.TRUE.equals(call.getBoolean("on", false)));
        call.resolve();
    }

    @PluginMethod
    public void setEnabled(PluginCall call) {
        Bubble.setEnabled(getContext(), Boolean.TRUE.equals(call.getBoolean("on", true)));
        call.resolve();
    }
}
