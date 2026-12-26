<#
.SYNOPSIS
  知己 ZHIJI 自动化数据备份脚本（Windows）
  备份本地 SQLite 数据库与附件原件目录，生成带时间戳与 SHA-256 校验值的压缩包，自动保留近 14 份。
#>
param(
  [string]$DataDir = "E:\AIProjects\Zhiji-Gemini-UI-V2\server\data",
  [string]$BackupDir = "E:\AIProjects\Zhiji-Gemini-UI-V2\backups",
  [int]$KeepCount = 14
)

$ErrorActionPreference = 'Stop'
if (!(Test-Path $DataDir)) {
  Write-Output "数据目录不存在（尚未产生服务端数据）：$DataDir"
  exit 0
}
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$zipPath = Join-Path $BackupDir "zhiji-server-backup-$stamp.zip"

Compress-Archive -Path (Join-Path $DataDir '*') -DestinationPath $zipPath -Force
$hash = (Get-FileHash $zipPath -Algorithm SHA256).Hash
Write-Output "BACKUP_OK: $zipPath"
Write-Output "SHA256: $hash"

# 自动清理超出保留份数的旧备份
$all = Get-ChildItem $BackupDir -Filter 'zhiji-server-backup-*.zip' | Sort-Object LastWriteTime -Descending
if ($all.Count -gt $KeepCount) {
  $all | Select-Object -Skip $KeepCount | Remove-Item -Force
  Write-Output "已清理 $($all.Count - $KeepCount) 份过期备份，保留最新 $KeepCount 份。"
}
