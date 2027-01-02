package app.zhiji.mobile;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Process;
import android.provider.OpenableColumns;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayDeque;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;

// BridgeActivity 在启动和收到新 Intent 时都走这个入口。只通知有待确认的分享，
// 原件由用户点保存后再读取。未确认的内容不写入磁盘或同步队列。
@CapacitorPlugin(name = "ShareInbox")
public class ShareInboxPlugin extends Plugin {
    private static final class Pending {
        final String id = UUID.randomUUID().toString();
        final LinkedHashSet<Uri> files = new LinkedHashSet<>();
        String text = "";
        String title = "";
        boolean invalid;
    }
    private final ArrayDeque<Pending> pending = new ArrayDeque<>();

    @Override
    @SuppressWarnings("deprecation")
    protected void handleOnNewIntent(Intent intent) {
        if (intent == null || !(Intent.ACTION_SEND.equals(intent.getAction()) ||
                Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction()))) return;
        Pending entry = new Pending();
        try {
            CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (text != null) entry.text = text.toString();
            String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            if (subject != null) entry.title = subject;
            Object streams = intent.getExtras() == null ? null : intent.getExtras().get(Intent.EXTRA_STREAM);
            if (streams instanceof Uri) entry.files.add((Uri) streams);
            else if (streams instanceof List<?>) {
                for (Object value : (List<?>) streams) {
                    if (value instanceof Uri) entry.files.add((Uri) value);
                    else entry.invalid = true;
                }
            } else if (streams != null) entry.invalid = true;
            ClipData clip = intent.getClipData();
            if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) {
                ClipData.Item item = clip.getItemAt(i);
                if (item.getUri() != null) entry.files.add(item.getUri());
                if (entry.text.isEmpty() && item.getText() != null) entry.text = item.getText().toString();
            }
        } catch (RuntimeException malformed) {
            entry.invalid = true;
        }
        synchronized (pending) { pending.add(entry); }
        notifyListeners("available", new JSObject());
    }

    private JSObject describe(Uri uri, int index) {
        ContentResolver resolver = getContext().getContentResolver();
        if (!"content".equals(uri.getScheme()) || uri.getAuthority() == null ||
                uri.getAuthority().equals(getContext().getPackageName() + ".fileprovider") ||
                getContext().checkUriPermission(uri, Process.myPid(), Process.myUid(),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION) != PackageManager.PERMISSION_GRANTED) return null;
        String name = null;
        long size = -1;
        try (Cursor cursor = resolver.query(uri, new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE},
                null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int n = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                int s = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (n >= 0) name = cursor.getString(n);
                if (s >= 0 && !cursor.isNull(s)) size = cursor.getLong(s);
            }
        } catch (RuntimeException ignored) { /* 有些提供方只支持打开流。 */ }
        if (name == null || name.trim().isEmpty()) name = "分享文件 " + index;
        JSObject file = new JSObject();
        file.put("uri", uri.toString());
        file.put("name", name.replace('/', '_').replace('\\', '_'));
        file.put("size", size);
        file.put("type", resolver.getType(uri));
        return file;
    }

    @PluginMethod
    public void peek(PluginCall call) {
        Pending item;
        synchronized (pending) { item = pending.peek(); }
        JSObject result = new JSObject();
        if (item != null) {
            JSArray files = new JSArray();
            boolean invalid = item.invalid || (item.files.isEmpty() && item.text.trim().isEmpty());
            for (Uri uri : item.files) {
                try {
                    JSObject file = describe(uri, files.length() + 1);
                    if (file != null) files.put(file);
                    else invalid = true;
                } catch (RuntimeException unavailable) { invalid = true; }
            }
            result.put("id", item.id);
            result.put("title", item.title);
            result.put("text", item.text);
            result.put("files", files);
            result.put("invalid", invalid);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void finish(PluginCall call) {
        synchronized (pending) {
            if (!pending.isEmpty() && pending.peek().id.equals(call.getString("id"))) pending.remove();
        }
        call.resolve();
    }
}
