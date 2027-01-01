package fyi.politidex.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class PolitiDexWidgetProvider extends AppWidgetProvider {
    private static final String FEED_URL = "https://politidex.fyi/api/widget-feed";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        final PendingResult pending = goAsync();
        EXECUTOR.execute(() -> {
            try {
                JSONObject data = fetchFeed();
                for (int widgetId : appWidgetIds) {
                    updateWidget(context, appWidgetManager, widgetId, data);
                }
            } finally {
                pending.finish();
            }
        });
    }

    private static JSONObject fetchFeed() {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(FEED_URL);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            conn.setRequestProperty("Accept", "application/json");
            if (conn.getResponseCode() != 200) return null;
            BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
            reader.close();
            return new JSONObject(sb.toString());
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static void updateWidget(Context context, AppWidgetManager mgr, int widgetId, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_politidex);
        String name = "PolitiDex";
        String office = "Bound by Truth";
        String headline = "Tap to open Word vs Action receipts.";
        String updateLine = "politidex.fyi";
        String targetUrl = "https://politidex.fyi/";

        if (data != null) {
            JSONObject featured = data.optJSONObject("featured");
            if (featured != null) {
                name = featured.optString("name", name);
                String party = featured.optString("party", "");
                String off = featured.optString("office", "");
                office = party.isEmpty() ? off : (off + " (" + party + ")");
                headline = featured.optString("headline", headline);
                targetUrl = featured.optString("url", targetUrl);
            }
            JSONArray updates = data.optJSONArray("ledgerUpdates");
            if (updates != null && updates.length() > 0) {
                JSONObject first = updates.optJSONObject(0);
                if (first != null) {
                    updateLine = "Latest: " + first.optString("title", "");
                }
            }
        }

        views.setTextViewText(R.id.widget_name, name);
        views.setTextViewText(R.id.widget_office, office);
        views.setTextViewText(R.id.widget_headline, headline);
        views.setTextViewText(R.id.widget_update, updateLine);

        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(targetUrl));
        intent.setPackage(context.getPackageName());
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            context,
            widgetId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pi);
        mgr.updateAppWidget(widgetId, views);
    }
}
