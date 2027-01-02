import type { AttachmentFile } from '../../types'
import { authedFetch, getSavedCloudSession } from '../api/zhijiApiClient'
import { digestFile, getFile, inventoryFiles, removeFiles, storeFile } from '../localFiles'
import { syncState } from './autoSyncEngine'

const endpoint = '/api/v1/originals'
const block = 4 * 1024 * 1024
export const originalLimit = 256 * 1024 * 1024

export function originalTransfer(file:AttachmentFile, valid:()=>boolean, progress:(percent:number)=>void) {
  const account = syncState.cloud.value
  const sha = file.checksum.slice(7)
  const prefix = 'transfer:'+account?.serverUrl+':'+account?.user.id+':'+sha+':'
  function check() {
    const session = getSavedCloudSession()
    if (!valid() || !syncState.active.value || !account || !session || session.deviceId!==account.deviceId ||
        session.serverUrl!==account.serverUrl || session.user.id!==account.user.id) throw new Error('已切换账号或资料，传输已停止')
    if (!/^sha256:[a-f0-9]{64}$/.test(file.checksum) || file.sizeBytes<=0 || file.sizeBytes>originalLimit)
      throw new Error('目前支持不超过 256 MB 的完整原件')
  }
  async function request(path:string,init?:RequestInit) {
    check()
    const {res} = await authedFetch(endpoint+path,init)
    check()
    if (!res.ok) {
      const error = await res.json().catch(()=>null)
      throw new Error(error?.message || '服务未能完成传输，请检查版本或稍后重试')
    }
    return res
  }
  async function status():Promise<{size:number;ready:boolean}> {
    const res = await request('/'+sha)
    const info = await res.json()
    if (!Number.isSafeInteger(info.size) || info.size<0 || (info.ready && file.sizeBytes!==info.size))
      throw new Error('服务器文件大小不符，请核对原件')
    if (!info.ready && (info.size % block || info.size>=file.sizeBytes)) info.size=0
    return info
  }

  // 只核对当前账号和原件的分片长度。即使缓存完整，也要经过最终校验和落盘。
  async function cachedBytes() {
    check()
    const sizes = new Map((await inventoryFiles(prefix)).map(part=>[part.key,part.size]))
    check()
    let offset = 0
    while (offset<file.sizeBytes) {
      const size = Math.min(block,file.sizeBytes-offset)
      if (sizes.get(prefix+offset)!==size) break
      offset+=size
    }
    return offset
  }

  async function upload(blob:Blob) {
    if (blob.size!==file.sizeBytes || await digestFile(blob)!==file.checksum) throw new Error('本机副本与记录不一致，未上传')
    let info = await status()
    while (!info.ready) {
      const from = info.size
      const bytes = new Uint8Array(await blob.slice(from,from+block).arrayBuffer())
      let binary = ''
      for (let i=0;i<bytes.length;i+=32768) binary+=String.fromCharCode(...bytes.subarray(i,i+32768))
      const response = await request('',{method:'POST',body:JSON.stringify({
        sha,offset:from,size:file.sizeBytes,name:file.fileName,mime:file.mimeType,data:btoa(binary)
      })})
      info = await response.json()
      if (!(info.size>from) || info.size>file.sizeBytes || (info.ready && info.size!==file.sizeBytes)) throw new Error('上传进度异常')
      progress(Math.floor(100*info.size/file.sizeBytes))
    }
  }
  async function download() {
    if (!(await status()).ready) throw new Error('请先在有原件的设备上点「上传原件」')
    const parts:Blob[] = []
    const keys:string[] = []
    for (let offset=0;offset<file.sizeBytes;offset+=block) {
      check()
      const key=prefix+offset
      const expected=Math.min(block,file.sizeBytes-offset)
      let part=await getFile(key)
      if (!part || part.size!==expected) {
        part=await (await request('/'+sha+'?offset='+offset)).blob()
        if (part.size!==expected) throw new Error('文件未传完，请重试')
        await storeFile(key,part)
      }
      keys.push(key)
      parts.push(part)
      progress(Math.floor(100*(offset+part.size)/file.sizeBytes))
    }
    const result = new File(parts,file.fileName,{type:file.mimeType})
    if (await digestFile(result)!==file.checksum) {
      await removeFiles(keys)
      throw new Error('文件校验不一致，未替换本机原件')
    }
    check()
    return { file:result, clean:()=>removeFiles(keys) }
  }
  return {status,cachedBytes,upload,download,check}
}
