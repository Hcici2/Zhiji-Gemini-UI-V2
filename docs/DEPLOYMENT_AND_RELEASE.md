# 知己 ZHIJI · 生产部署、运维备份与全平台上架发布指南

> 覆盖：云服务器一键上线（Web + API + 同步）、Windows / macOS 桌面端发版、Android / iOS 手机端打包与上架合规清单。

---

## 一、云服务器全栈一键上线（Docker Compose）

### 1. 准备工作
- 1 台 Linux 云服务器（推荐 2C4G、Ubuntu 22.04+、已安装 Docker 与 Docker Compose）
- 1 个已解析到服务器的域名（例如 `zhiji.yourdomain.com`）

### 2. 一键启动全栈服务
```bash
git clone https://github.com/Hcici2/Zhiji-Gemini-UI-V2.git /opt/zhiji
cd /opt/zhiji

# 生成 32 位以上强随机 JWT 密钥并启动全栈容器
export JWT_SECRET="$(openssl rand -hex 32)"
export POSTGRES_PASSWORD="$(openssl rand -hex 16)"
export CORS_ORIGIN="https://zhiji.yourdomain.com,https://localhost"

docker compose -f docker/docker-compose.prod.yml up -d --build
```

启动后验证健康检查：
```bash
curl http://127.0.0.1:8080/api/v1/health
```

### 3. 开启自动 HTTPS（推荐 Caddy，3 行配置自动续签 Let's Encrypt 证书）
```caddyfile
zhiji.yourdomain.com {
    reverse_proxy 127.0.0.1:8080
}
```
配置完成后，电脑端、手机端与浏览器全部统一填写 `https://zhiji.yourdomain.com` 即可实现全球公网秒级双向同步！

---

## 二、数据库定时备份与灾难恢复

### 1. Linux 云服务器每日自动备份
```bash
chmod +x /opt/zhiji/scripts/backup-zhiji-db.sh
crontab -e
# 添加以下行（每天凌晨 03:00 自动备份并保留最近 14 天）：
0 3 * * * /opt/zhiji/scripts/backup-zhiji-db.sh >> /var/log/zhiji-backup.log 2>&1
```

### 2. Windows 本地开发环境一键备份
```powershell
.\scripts\backup-zhiji-db.ps1
```

### 3. 建议每季度做一次恢复演练
- 验证压缩包 SHA-256 完整性 → 在临时目录/测试容器解包恢复 → 调用 `/api/v1/health` 与 `/api/v1/sync/pull` 核验记录数一致。

---

## 三、电脑端桌面软件发版（Windows `.exe` & macOS `.dmg`）

本项目已内置 **GitHub Actions 云端自动构建流水线**（`.github/workflows/desktop-release.yml`）：

1. 升级 `src-tauri/tauri.conf.json` 中的 `version`（例如 `2.1.0` → `2.2.0`）；
2. 推送语义化版本标签：
   ```bash
   git tag v2.2.0
   git push origin v2.2.0
   ```
3. 前往 GitHub 仓库 **Actions** 页面，等待全栈 15 套测试通过后，云端自动编译产出：
   - **Windows**：`知己 ZHIJI_2.2.0_x64-setup.exe`（NSIS 中文安装向导）
   - **macOS**：`知己 ZHIJI_2.2.0_universal.dmg`（Apple Silicon + Intel 通用包）
4. 在 GitHub **Releases** 检查草稿无误后点击 **Publish release** 即可公开发布。

> **正式面向大众分发签名提示**：
> - Windows 消除 SmartScreen 弹窗：购买代码签名证书或提交至 Microsoft Store（微软商店提供免费签名）。
> - macOS 消除“无法验证开发者”提示：在 GitHub Secrets 配置 Apple Developer 证书与公证凭据（`APPLE_CERTIFICATE`、`APPLE_ID` 等）。

---

## 四、手机端打包与商店上架指南（Android & iOS）

### 1. Android 正式版签名 APK / AAB（Android Studio）
1. 同步最新前端构建产物到原生工程：
   ```bash
   npm run mobile:sync
   ```
2. 用 Android Studio 打开 `android/` 目录 → 顶部菜单 **`Build → Generate Signed App Bundle / APK`**：
   - 生成并妥善保管你的签名密钥库（`zhiji-release.jks`，切勿提交至 Git！）
   - 官网直链分发选 **APK**；上架 Google Play / 华为 / 小米 / 应用宝选 **Android App Bundle (.aab)**。
3. **国内安卓应用商店上架必备**：软件著作权登记证书 + App ICP 备案 + 独立隐私政策网页链接。

### 2. iOS App Store / TestFlight 上架（需 macOS + Xcode）
```bash
npm i @capacitor/ios
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```
- 在 Xcode 配置 Apple Developer Team ID 与 Bundle Identifier（`app.zhiji.mobile`），通过 **Product → Archive** 上传至 App Store Connect，先发 **TestFlight** 邀请内测，通过审核后正式发布。

---

## 五、上线前安全与合规自查清单
- [ ] 生产环境 `JWT_SECRET` 已替换为 32 位以上高强度随机串（非默认开发值）；
- [ ] 全站已强制开启 HTTPS（TLS 1.3），关闭明文 HTTP 公网暴露；
- [ ] 防火墙仅开放 `80` / `443` 端口，数据库 `5432` 与 Redis `6379` 禁止暴露公网；
- [ ] 提供清晰的 **隐私政策**、**账号注销（彻底清除云端数据）** 与 **全量 Markdown/JSON 导出** 入口；
- [ ] 定时备份任务已生效且异地留存至少 1 份副本。
