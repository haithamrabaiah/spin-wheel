package com.qcar.captain;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.PixelFormat;
import android.os.Build;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageView;

/** أيقونة BOB CAR العائمة فوق الشاشة الرئيسية والتطبيقات الثانية. كبسة بترجعك للتطبيق، وبتقدر تسحبها. */
public final class Bubble {
    private static View view;

    private Bubble() {}

    static boolean allowed(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }

    private static SharedPreferences prefs(Context c) { return c.getApplicationContext().getSharedPreferences("bobcar", Context.MODE_PRIVATE); }

    static boolean enabled(Context c) { return prefs(c).getBoolean("bubble", false); }

    static void setEnabled(Context c, boolean on) {
        prefs(c).edit().putBoolean("bubble", on).apply();
        if (!on) hide(c);
    }

    static void show(Context ctx) {
        final Context c = ctx.getApplicationContext();
        if (view != null || !enabled(c) || !allowed(c)) return;
        final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return;
        final DisplayMetrics dm = c.getResources().getDisplayMetrics();
        final float d = dm.density;
        final int size = (int) (58 * d), pad = (int) (8 * d);
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        final WindowManager.LayoutParams lp = new WindowManager.LayoutParams(size, size, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = dm.widthPixels - size - pad;
        lp.y = (int) (dm.heightPixels * 0.3f);
        final ImageView iv = new ImageView(c);
        iv.setImageResource(R.mipmap.ic_launcher_round);
        iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        iv.setContentDescription("BOB CAR");
        iv.setOnTouchListener(new View.OnTouchListener() {
            int sx, sy; float tx, ty; boolean moved;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        sx = lp.x; sy = lp.y; tx = e.getRawX(); ty = e.getRawY(); moved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = (int) (e.getRawX() - tx), dy = (int) (e.getRawY() - ty);
                        if (Math.abs(dx) + Math.abs(dy) > 12 * d) moved = true;
                        lp.x = sx + dx; lp.y = sy + dy;
                        try { wm.updateViewLayout(v, lp); } catch (Exception ignored) {}
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!moved) {
                            Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                            if (open != null) {
                                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
                                c.startActivity(open);
                            }
                        } else {
                            lp.x = lp.x + size / 2 < dm.widthPixels / 2 ? pad : dm.widthPixels - size - pad;
                            try { wm.updateViewLayout(v, lp); } catch (Exception ignored) {}
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });
        try { wm.addView(iv, lp); view = iv; } catch (Exception e) { view = null; }
    }

    static void hide(Context ctx) {
        if (view == null) return;
        WindowManager wm = (WindowManager) ctx.getApplicationContext().getSystemService(Context.WINDOW_SERVICE);
        try { if (wm != null) wm.removeView(view); } catch (Exception ignored) {}
        view = null;
    }
}
