package com.qcar.captain;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private View cover;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BubblePlugin.class);
        super.onCreate(savedInstanceState);
    }

    // لما يطلع المستخدم من التطبيق: شعار BOB CAR يغطي الشاشة (هو اللي بيبين بقائمة التطبيقات المفتوحة)
    @Override
    public void onPause() {
        super.onPause();
        if (cover == null) {
            ImageView v = new ImageView(this);
            v.setImageResource(R.drawable.splash);
            v.setScaleType(ImageView.ScaleType.CENTER_CROP);
            v.setBackgroundColor(Color.WHITE);
            ((ViewGroup) getWindow().getDecorView()).addView(v, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            cover = v;
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (cover != null) {
            ((ViewGroup) getWindow().getDecorView()).removeView(cover);
            cover = null;
        }
        Bubble.hide(this);
    }

    // لما يروح على الشاشة الرئيسية: الأيقونة العائمة (إذا مفعّلة ومسموحة)
    @Override
    public void onStop() {
        super.onStop();
        Bubble.show(this);
    }

    @Override
    public void onDestroy() {
        Bubble.hide(this);
        super.onDestroy();
    }
}
