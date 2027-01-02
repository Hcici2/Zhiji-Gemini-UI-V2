import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export type SharedFile = {name:string; size:number; type?:string; uri:string}
export type SharedItem = {id:string; text:string; title:string; files:SharedFile[]; invalid:boolean}

export const shareInbox=registerPlugin<{
  peek(): Promise<SharedItem | {id?:undefined}>
  finish(input:{id:string}): Promise<void>
  addListener(event:'available',cb:()=>void): Promise<PluginListenerHandle>
}>('ShareInbox')

export const receivesShares=Capacitor.getPlatform()==='android' && Capacitor.isPluginAvailable('ShareInbox')

export async function readSharedFiles(items:SharedFile[]) {
  const files:File[]=[]
  for (const item of items) {
    if (!item.uri.startsWith('content://')) throw new Error('文件来源不可用')
    const response=await fetch(Capacitor.convertFileSrc(item.uri),{cache:'no-store',redirect:'error'})
    if (!response.ok) throw new Error('无法打开分享的文件')
    const blob=await response.blob()
    if ((item.size>=0 && blob.size!==item.size) || (!blob.size && item.size!==0))
      throw new Error('分享的文件未能完整读取')
    files.push(new File([blob],item.name,{type:item.type || blob.type}))
  }
  return files
}
