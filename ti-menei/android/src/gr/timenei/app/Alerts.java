package gr.timenei.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Ειδοποιήσεις πριν λήξει ένας λογαριασμός. Η εφαρμογή δίνει το πρόγραμμα έτοιμο, εδώ μπαίνει ένα ξυπνητήρι
 * για την επόμενη ειδοποίηση. Ξαναμπαίνει μετά από επανεκκίνηση, ενημέρωση ή αλλαγή ώρας.
 */
public class Alerts extends BroadcastReceiver {
    private static final String CHANNEL = "payments";

    @Override public void onReceive(Context c, Intent i) { run(c); }

    static void save(Context c, String json) {
        store(c).edit().putString("alerts", json).commit();
        run(c);
    }

    /** Δείχνει όσες ήρθε η ώρα τους και προγραμματίζει την επόμενη. */
    static synchronized void run(Context c) {
        SharedPreferences p = store(c);
        Calendar now = Calendar.getInstance();
        List<JSONObject> due = new ArrayList<JSONObject>();
        long next = plan(p.getString("alerts", "[]"), p.getLong("alertsRun", now.getTimeInMillis()), now, due);
        p.edit().putLong("alertsRun", now.getTimeInMillis()).commit();
        for (JSONObject o : due) show(c, o.optString("k"), o.optString("t"), o.optString("b"));
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = PendingIntent.getBroadcast(c, 3, new Intent(c, Alerts.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (next > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi); else am.cancel(pi);
    }

    /** Βάζει στο due όσες πέρασε η ώρα τους σήμερα μετά τον τελευταίο έλεγχο, επιστρέφει πότε είναι η επόμενη (0: καμία). */
    static long plan(String json, long last, Calendar now, List<JSONObject> due) {
        long t = now.getTimeInMillis(), next = 0;
        Calendar d = (Calendar) now.clone();
        d.set(Calendar.HOUR_OF_DAY, 0); d.set(Calendar.MINUTE, 0); d.set(Calendar.SECOND, 0); d.set(Calendar.MILLISECOND, 0);
        long from = Math.max(Math.min(last, t), d.getTimeInMillis() - 1);   // το «αύριο» ενός χθεσινού μηνύματος δεν ισχύει πια
        try {
            JSONArray a = new JSONArray(json);
            for (int k = 0; k < a.length(); k++) {
                JSONObject o = a.getJSONObject(k);
                String s = o.getString("at");   // 2027-01-07T09, τοπική ώρα
                Calendar x = (Calendar) now.clone();
                x.clear();
                x.set(Integer.parseInt(s.substring(0, 4)), Integer.parseInt(s.substring(5, 7)) - 1, Integer.parseInt(s.substring(8, 10)), Integer.parseInt(s.substring(11, 13)), 0, 0);
                long at = x.getTimeInMillis();
                if (at > t) { if (next == 0 || at < next) next = at; } else if (at > from) due.add(o);
            }
        } catch (Exception e) { /* χαλασμένο πρόγραμμα: θα ξαναγραφτεί μόλις ανοίξει η εφαρμογή */ }
        return next;
    }

    static void show(Context c, String key, String title, String text) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        try {
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {   // κανάλι: τάξεις του Android 8, που δεν έχει το android.jar με το οποίο χτίζεται
                Class<?> k = Class.forName("android.app.NotificationChannel");
                Object ch = k.getConstructor(String.class, CharSequence.class, int.class).newInstance(CHANNEL, "Πληρωμές", 3);
                NotificationManager.class.getMethod("createNotificationChannel", k).invoke(nm, ch);
                b = Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, CHANNEL);
            } else b = new Notification.Builder(c).setDefaults(Notification.DEFAULT_ALL);
            Intent open = new Intent(c, MainActivity.class).putExtra("open", "cal").setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            b.setSmallIcon(R.drawable.n_bell).setColor(0xFF1F4F96).setContentTitle(title).setContentText(text).setAutoCancel(true).setShowWhen(true)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(PendingIntent.getActivity(c, 4, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            nm.notify(key, 1, b.build());   // ίδιο κλειδί: το «σήμερα» αντικαθιστά το «αύριο»
        } catch (Exception e) { /* χωρίς άδεια ή κανάλι δεν εμφανίζεται τίποτα */ }
    }

    static void cancel(Context c, String key) { ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(key, 1); }

    static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT < 24) return true;
        try { return Boolean.TRUE.equals(NotificationManager.class.getMethod("areNotificationsEnabled").invoke(c.getSystemService(Context.NOTIFICATION_SERVICE))); }
        catch (Exception e) { return true; }
    }

    private static SharedPreferences store(Context c) { return c.getSharedPreferences("timenei", Context.MODE_PRIVATE); }
}
