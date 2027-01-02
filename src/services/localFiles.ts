import type { AttachmentFile, AttachmentKind, WorkspaceId } from '../types'
import { readStorageJson } from './storageService'
import { sha256 } from '@noble/hashes/sha2.js'

export const kindLabels: Record<AttachmentKind,string> = {
  image:'图片', video:'视频', audio:'音频', pdf:'PDF', doc:'文档', other:'文件'
}

export function fileSize(bytes:number) {
  if (!Number.isFinite(bytes) || bytes < 0) return '大小未知'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 ** 2) return Math.ceil(bytes / 1024) + ' KB'
  return (bytes / 1024 ** 2).toFixed(1) + ' MB'
}

export function classify(name: string, mime: string): AttachmentKind {
  if (mime.startsWith('image/') || /\.(jpe?g|png|gif|webp|avif|heic|bmp)$/i.test(name)) return 'image'
  if (mime.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|wav|flac|opus)$/i.test(name)) return 'audio'
  if (mime.startsWith('video/') || /\.(mp4|mkv|webm|mov|m4v|avi)$/i.test(name)) return 'video'
  if (mime === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf'
  if (mime.startsWith('text/') || /\.(md|txt|json|csv|docx?|pptx?|xlsx?|epub|rtf)$/i.test(name)) return 'doc'
  return 'other'
}

export function readableText(file: AttachmentFile) {
  return file.mimeType.startsWith('text/') || /\.(md|txt|json|csv|log)$/i.test(file.fileName)
}

export function webLink(value?:string) {
  if (!value?.trim()) return ''
  try {
    const url = new URL(value.trim())
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

export function firstLink(text:string) {
  return webLink(text.match(/https?:\/\/[^\s<>"，。！？、；]+/i)?.[0]?.replace(/[.,;!？）】》”]+$/u,''))
}

export async function digestFile(file: Blob) {
  const hash = sha256.create()
  const step = 2 * 1024 ** 2
  for (let i=0; i<file.size; i+=step) {
    hash.update(new Uint8Array(await file.slice(i,i+step).arrayBuffer()))
  }
  return 'sha256:' + Array.from(hash.digest(), n=>n.toString(16).padStart(2,'0')).join('')
}

// 封面与文件独立读取。文件和封面均不放进同步的 JSON 或 localStorage。
function openDb() {
  return new Promise<IDBDatabase>((resolve,reject) => {
    const req = indexedDB.open('zhiji-local-files-v1',1)
    req.onupgradeneeded = () => req.result.createObjectStore('copies')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
}

async function copies<T>(mode:IDBTransactionMode, run:(store:IDBObjectStore)=>IDBRequest<T>) {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx = db.transaction('copies',mode)
      tx.onabort = () => reject(tx.error ?? new Error('本机文件存储不可用'))
      try {
        const request = run(tx.objectStore('copies'))
        tx.oncomplete = () => resolve(request.result)
      } catch (e) { tx.abort(); reject(e) }
    })
  } finally { db.close() }
}

export function fileKey(ws:WorkspaceId, id:string) {
  return ws + ':' + id
}
// 只读取 Blob 的大小和键，不把媒体文件拷贝到内存。
export async function inventoryFiles(prefix?:string) {
  const rows:{key:string;size:number}[]=[]
  await copies('readonly',store=>{
    const cursor=store.openCursor(prefix ? IDBKeyRange.bound(prefix,prefix+'\uffff') : undefined)
    cursor.onsuccess=()=>{
      const item=cursor.result
      if (!item) return
      if (typeof item.key==='string' && item.value instanceof Blob) rows.push({key:item.key,size:item.value.size})
      item.continue()
    }
    return cursor
  })
  return rows
}

// 仅删除下载缓存。原件、封面、阅读进度都用其他前缀存放。
export async function clearTransferParts(keys:string[]) {
  await copies('readwrite',store=>{
    for (const key of keys) if (key.startsWith('transfer:')) store.delete(key)
    return store.count()
  })
}
export function positionKey(ws:WorkspaceId, id:string) {
  return 'zhiji-position:' + fileKey(ws,id)
}
export function savedPosition(ws:WorkspaceId, id:string) {
  const value = readStorageJson<number>(positionKey(ws,id)).data
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

// 同一份文件在不同设备上分别保留最后一次实际翻页或播放的位置。
export interface ReadingPosition {
  id:string
  fileId:string
  checksum:string
  value:number
  updatedAt:number
}
export function lastPosition(rows:ReadingPosition[],file:AttachmentFile) {
  return rows.filter(r=>r.fileId===file.id && r.checksum===file.checksum)
    .sort((a,b)=>b.updatedAt-a.updatedAt || a.id.localeCompare(b.id))[0]
}
export async function storeFile(key:string, file:Blob, cover?:Blob) {
  await copies('readwrite', store=>{
    if (cover) store.put(cover,key + ':cover')
    else store.delete(key + ':cover')
    return store.put(file.slice(0,file.size,file.type),key)
  })
}

export function removeFiles(keys:string[]) {
  if (!keys.length) return Promise.resolve()
  return copies('readwrite', store=>{
    for (const key of keys) {
      store.delete(key + ':cover')
      store.delete(key)
    }
    return store.count()
  }).then(()=>{ for (const key of keys) localStorage.removeItem('zhiji-position:' + key) })
}
export function getFile(key:string):Promise<Blob|undefined> {
  return copies('readonly',store=>store.get(key))
}
export async function readOriginal(ws:WorkspaceId, att:AttachmentFile) {
  if (!att.localCopy) return
  const blob = await getFile(fileKey(ws,att.id))
  if (blob && blob.size === att.sizeBytes) return blob
}

export async function makeCover(file:Blob, kind:AttachmentKind) {
  if (kind !== 'image' || file.type === 'image/svg+xml') return
  // 封面生成失败不影响保存原件。
  try {
    const image = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    const scale = Math.min(1,560 / Math.max(image.width,image.height))
    canvas.width = Math.max(1, Math.round(image.width*scale))
    canvas.height = Math.max(1, Math.round(image.height*scale))
    canvas.getContext('2d')?.drawImage(image,0,0,canvas.width,canvas.height)
    image.close()
    return await new Promise<Blob|undefined>(resolve => canvas.toBlob(blob=>resolve(blob ?? undefined),'image/webp',0.82))
  } catch { return }
}

export function markLabel(unit:'page' | 'seconds' | 'note', value:number) {
  if (unit === 'note') return '随记'
  if (unit === 'page') return '第 ' + Math.floor(value) + ' 页'
  const parts = [Math.floor(value / 60) % 60, Math.floor(value % 60)]
  if (value >= 3600) parts.unshift(Math.floor(value / 3600))
  return parts.map(n=>String(n).padStart(2,'0')).join(':')
}
