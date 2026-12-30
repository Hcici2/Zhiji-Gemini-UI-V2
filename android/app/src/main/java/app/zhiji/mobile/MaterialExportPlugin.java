package app.zhiji.mobile;

import android.app.Activity;
import android.content.Intent;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

// 仅能写用户刚在系统“另存为”里选中的文档，无需读取共享存储权限。
@CapacitorPlugin(name = "MaterialExport")
public class MaterialExportPlugin extends Plugin {
    private OutputStream output;
    private boolean choosing;

    @PluginMethod
    public synchronized void choose(PluginCall call) {
        if (choosing || output != null) {
            call.reject("已有导出任务");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "application/octet-stream"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "file"));
        choosing = true;
        try {
            startActivityForResult(call, intent, "chosen");
        } catch (Exception error) {
            choosing = false;
            call.reject("无法打开文件选择器", error);
        }
    }

    @ActivityCallback
    private synchronized void chosen(PluginCall call, ActivityResult result) {
        choosing = false;
        if (call == null) return;
        Intent data = result.getData();
        JSObject response = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        try {
            output = getContext().getContentResolver().openOutputStream(data.getData(), "wt");
            if (output == null) throw new IOException("文件暂不可写");
            call.resolve(response);
        } catch (Exception error) {
            call.reject("无法写入目标文件", error);
        }
    }

    @PluginMethod
    public synchronized void append(PluginCall call) {
        if (output == null) { call.reject("文件已关闭"); return; }
        try {
            output.write(Base64.decode(call.getString("chunk", ""), Base64.DEFAULT));
            call.resolve();
        } catch (Exception error) {
            call.reject("写入失败", error);
        }
    }

    @PluginMethod
    public synchronized void finish(PluginCall call) {
        try {
            if (output != null) output.close();
            call.resolve();
        } catch (IOException error) {
            call.reject("保存文件失败", error);
        } finally { output = null; }
    }

    @Override
    protected synchronized void handleOnDestroy() {
        if (output != null) {
            try { output.close(); } catch (IOException ignored) {}
            output = null;
        }
        super.handleOnDestroy();
    }
}
