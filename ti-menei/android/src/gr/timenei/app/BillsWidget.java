package gr.timenei.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widget αρχικής οθόνης: πότε λήγουν λογαριασμοί και πότε ανανεώνονται συνδρομές. */
public class BillsWidget extends AppWidgetProvider {
    private static final String TICK = "gr.timenei.app.TICK";
    private static final String[] MONTHS = { "Ιαν", "Φεβ", "Μαρ", "Απρ", "Μαΐ", "Ιουν", "Ιουλ", "Αυγ", "Σεπ", "Οκτ", "Νοε", "Δεκ" };

    static class Row { String name, when; boolean renew; int days; }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
        tickAtMidnight(c);
        Alerts.run(c);   // δεύτερη ευκαιρία, αν το κινητό κοίμισε το ξυπνητήρι
    }

    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }

    @Override public void onReceive(Context c, Intent i) {
        super.onReceive(c, i);
        if (TICK.equals(i.getAction())) { refresh(c); Alerts.run(c); }
    }

    @Override public void onDisabled(Context c) { ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(tick(c)); }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return;
        int[] ids = m.getAppWidgetIds(new ComponentName(c, BillsWidget.class));
        if (ids == null || ids.length == 0) return;
        for (int id : ids) draw(c, m, id);
        tickAtMidnight(c);
    }

    /** Ζητάει από την αρχική οθόνη να το προσθέσει (Android 8+). */
    static boolean pin(Context c) {
        if (Build.VERSION.SDK_INT < 26) return false;
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            Object ok = AppWidgetManager.class.getMethod("isRequestPinAppWidgetSupported").invoke(m);
            if (!Boolean.TRUE.equals(ok)) return false;
            Object done = AppWidgetManager.class.getMethod("requestPinAppWidget", ComponentName.class, Bundle.class, PendingIntent.class)
                .invoke(m, new ComponentName(c, BillsWidget.class), null, null);
            return Boolean.TRUE.equals(done);
        } catch (Exception e) { return false; }
    }

    private static PendingIntent tick(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, BillsWidget.class).setAction(TICK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Λίγο μετά τα μεσάνυχτα αλλάζουν οι «σε 3 μέρες». Δεν ξυπνάει το κινητό, περιμένει να ανάψει. */
    private static void tickAtMidnight(Context c) {
        Calendar k = Calendar.getInstance();
        k.add(Calendar.DAY_OF_MONTH, 1);
        k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 1); k.set(Calendar.SECOND, 0);
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).set(AlarmManager.RTC, k.getTimeInMillis(), tick(c));
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        int h = m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        float font = Math.max(1f, c.getResources().getConfiguration().fontScale);
        int max = h <= 0 ? 3 : Math.max(1, Math.min(10, (int) ((h - 20 - 22 * font) / Math.max(34, 23 * font))));
        List<Row> rows = rows(c.getSharedPreferences("timenei", Context.MODE_PRIVATE).getString("widget", "[]"), Calendar.getInstance(), max);

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_bills);
        v.removeAllViews(R.id.w_rows);
        for (Row r : rows) {
            RemoteViews x = new RemoteViews(c.getPackageName(), r.days < 0 ? R.layout.w_row_late : r.days <= 3 ? R.layout.w_row_soon : R.layout.w_row);
            if (r.renew) x.setImageViewResource(R.id.w_icon, r.days < 0 ? R.drawable.w_ren_bad : R.drawable.w_ren);
            x.setTextViewText(R.id.w_name, r.name);
            x.setTextViewText(R.id.w_when, r.when);
            v.addView(R.id.w_rows, x);
        }
        v.setViewVisibility(R.id.w_none, rows.isEmpty() ? View.VISIBLE : View.GONE);
        Intent open = new Intent(c, MainActivity.class).putExtra("open", "cal").setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(android.R.id.background, PendingIntent.getActivity(c, 2, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(id, v);
    }

    /** Όσα πέρασαν, και από κάθε λογαριασμό μόνο η επόμενη φορά. */
    static List<Row> rows(String json, Calendar now, int max) {
        List<Row> out = new ArrayList<Row>();
        Set<String> seen = new HashSet<String>();
        try {
            JSONArray a = new JSONArray(json);
            for (int k = 0; k < a.length() && out.size() < max; k++) {
                JSONObject o = a.getJSONObject(k);
                String d = o.getString("d");
                int y = Integer.parseInt(d.substring(0, 4)), mo = Integer.parseInt(d.substring(5, 7)) - 1, day = Integer.parseInt(d.substring(8, 10));
                int days = days(y, mo, day) - days(now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH));
                if (days < -31 || (days >= 0 && !seen.add(o.optString("k")))) continue;
                Row r = new Row();
                String amt = o.optString("a");
                r.name = o.getString("t") + (amt.length() > 0 ? "  " + amt : "");
                r.renew = o.optBoolean("r");
                r.days = days;
                r.when = days < 0 ? "Πέρασε" : days == 0 ? "Σήμερα" : days == 1 ? "Αύριο" : days <= 30 ? "σε " + days + " μέρες" : day + " " + MONTHS[mo];
                out.add(r);
            }
        } catch (Exception e) { /* άδειο widget αντί για λάθος */ }
        return out;
    }

    private static int days(int y, int m, int d) {
        Calendar k = Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"));
        k.clear(); k.set(y, m, d);
        return (int) (k.getTimeInMillis() / 86400000L);
    }
}
