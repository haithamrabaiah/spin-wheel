package com.bobcar.captain;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;

/** أيقونة BOB CAR العائمة فوق الشاشة الرئيسية: دائرة بحلقة خضرا ونقطة حالة (متصل). كبسة بترجعك للتطبيق، وبتقدر تسحبها. */
public final class Bubble {
    private static View view;
    private static View dot;

    private Bubble() {}

    static boolean allowed(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }

    private static SharedPreferences prefs(Context c) { return c.getApplicationContext().getSharedPreferences("bobcar", Context.MODE_PRIVATE); }

    static boolean enabled(Context c) { return prefs(c).getBoolean("bubble", false); }

    static void setEnabled(Context c, boolean on) {
        prefs(c).edit().putBoolean("bubble", on).apply();
        if (!on) hide(c);
    }

    /** النقطة الخضرا: الكابتن متصل، أو الراكب عنده رحلة شغّالة */
    static void setOnline(Context c, boolean on) {
        prefs(c).edit().putBoolean("online", on).apply();
        if (dot != null) dot.setVisibility(on ? View.VISIBLE : View.GONE);
    }

    private static GradientDrawable circle(int fill, int stroke, int width) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(fill);
        g.setStroke(width, stroke);
        return g;
    }

    static void show(Context ctx) {
        final Context c = ctx.getApplicationContext();
        if (view != null || !enabled(c) || !allowed(c)) return;
        final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return;
        final DisplayMetrics dm = c.getResources().getDisplayMetrics();
        final float d = dm.density;
        final int size = (int) (54 * d), pad = (int) (6 * d);
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        final WindowManager.LayoutParams lp = new WindowManager.LayoutParams(size, size, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = pad;
        lp.y = (int) (dm.heightPixels * 0.62f);

        final FrameLayout box = new FrameLayout(c);
        ImageView iv = new ImageView(c);
        int ring = (int) (3 * d), inner = size - (int) (6 * d);
        iv.setImageResource(R.mipmap.ic_launcher_round);
        iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        iv.setBackground(circle(Color.WHITE, Color.parseColor("#0C5235"), ring));
        iv.setPadding(ring, ring, ring, ring);
        iv.setContentDescription("BOB CAR");
        FrameLayout.LayoutParams ip = new FrameLayout.LayoutParams(inner, inner, Gravity.CENTER);
        box.addView(iv, ip);
        dot = new View(c);
        dot.setBackground(circle(Color.parseColor("#22C55E"), Color.WHITE, (int) (2 * d)));
        int ds = (int) (14 * d);
        box.addView(dot, new FrameLayout.LayoutParams(ds, ds, Gravity.TOP | Gravity.START));
        dot.setVisibility(prefs(c).getBoolean("online", false) ? View.VISIBLE : View.GONE);
        if (Build.VERSION.SDK_INT >= 21) box.setElevation(6 * d);

        box.setOnTouchListener(new View.OnTouchListener() {
            int sx, sy; float tx, ty; boolean moved;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        sx = lp.x; sy = lp.y; tx = e.getRawX(); ty = e.getRawY(); moved = false;
                        v.setAlpha(0.85f);
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = (int) (e.getRawX() - tx), dy = (int) (e.getRawY() - ty);
                        if (Math.abs(dx) + Math.abs(dy) > 12 * d) moved = true;
                        lp.x = sx + dx; lp.y = sy + dy;
                        try { wm.updateViewLayout(v, lp); } catch (Exception ignored) {}
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        v.setAlpha(1f);
                        if (!moved && e.getActionMasked() == MotionEvent.ACTION_UP) {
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
        try { wm.addView(box, lp); view = box; } catch (Exception e) { view = null; dot = null; }
    }

    /** طلب رحلة جديد: نضوّي الشاشة ونفتح التطبيق على الطلب (بيحتاج إذن «الظهور فوق التطبيقات») */
    @SuppressWarnings("deprecation")
    static boolean wake(Context ctx) {
        final Context c = ctx.getApplicationContext();
        try {
            PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
            if (pm != null) pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE, "bobcar:offer").acquire(10000);
        } catch (Exception ignored) {}
        final Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (open == null) return false;
        open.putExtra("bobOffer", true);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        new Handler(Looper.getMainLooper()).post(new Runnable() {
            @Override
            public void run() {
                // أندرويد 15 وأحدث: لازم يكون في نافذة عائمة ظاهرة عشان يسمح يفتح التطبيق من الخلفية، فبنحط نقطة شفافة صغيرة للحظة
                View pixel = null;
                final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
                if (view == null && allowed(c) && wm != null) {
                    try {
                        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
                        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(1, 1, type,
                                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
                        lp.gravity = Gravity.TOP | Gravity.START;
                        pixel = new View(c);
                        wm.addView(pixel, lp);
                    } catch (Exception e) { pixel = null; }
                }
                try { c.startActivity(open); } catch (Exception ignored) {}
                final View px = pixel;
                if (px != null) new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                    @Override
                    public void run() { try { wm.removeView(px); } catch (Exception ignored) {} }
                }, 3000);
            }
        });
        return true;
    }

    static void hide(Context ctx) {
        if (view == null) return;
        WindowManager wm = (WindowManager) ctx.getApplicationContext().getSystemService(Context.WINDOW_SERVICE);
        try { if (wm != null) wm.removeView(view); } catch (Exception ignored) {}
        view = null; dot = null;
    }
}
