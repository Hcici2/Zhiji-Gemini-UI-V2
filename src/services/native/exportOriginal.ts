import { Capacitor, registerPlugin } from '@capacitor/core'

const exporter = registerPlugin<{
  choose(options:{name:string;type:string}):Promise<{cancelled?:boolean}>
  append(options:{chunk:string}):Promise<void>
  finish():Promise<void>
}>('MaterialExport')

export async function exportOriginal(name:string, file:Blob) {
  if (Capacitor.getPlatform() !== 'android') {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    return true
  }
  const result = await exporter.choose({ name, type:file.type.split(';')[0] || 'application/octet-stream' })
  if (result.cancelled) return false
  try {
    const step = 256 * 1024
    for (let i=0; i<file.size; i+=step) {
      const data = new Uint8Array(await file.slice(i,i+step).arrayBuffer())
      let block = ''
      for (let j=0; j<data.length; j+=32768) block += String.fromCharCode(...data.subarray(j,j+32768))
      await exporter.append({chunk:btoa(block)})
    }
  } finally { await exporter.finish() }
  return true
}
