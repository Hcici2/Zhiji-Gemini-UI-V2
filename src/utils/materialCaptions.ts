import type { AttachmentFile } from '../types'
import { fileSize, kindLabels, lastPosition, markLabel, type ReadingPosition } from '../services/localFiles'

// 只在同一原件的各设备进度中取最近一次，翻页与播放沿用阅读器的排序规则。
export function materialCaptions(files:AttachmentFile[], rows:ReadingPosition[]) {
  const grouped = new Map<string,ReadingPosition[]>()
  for (const row of rows) {
    const list = grouped.get(row.fileId)
    if (list) list.push(row)
    else grouped.set(row.fileId,[row])
  }
  return new Map(files.map(f=>{
    const value = lastPosition(grouped.get(f.id) ?? [],f)?.value
    const at = value && f.fileType==='pdf' ? markLabel('page',value)
      : value && (f.fileType==='audio' || f.fileType==='video') ? '上次播放至 '+markLabel('seconds',value) : ''
    return [f.id,[kindLabels[f.fileType] || '文件',at || fileSize(f.sizeBytes),
      f.localCopy && f.syncStatus==='missing' ? '本机无原件' : ''].filter(Boolean).join(' · ')]
  }))
}
