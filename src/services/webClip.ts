import { webLink } from './localFiles'

const mb=1024*1024
const imageTypes:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif'}
const allowedImage=(type:string)=>Object.prototype.hasOwnProperty.call(imageTypes,type)
export type ClipImage={url:string;file?:File}
export type Article={title:string;body:string;source:string;images:ClipImage[];skipped:number}
export type CaptureAddition={title:string;body?:string;source?:string;files:File[]}

function absolute(path:string|null,base:string) {
  if (!path) return ''
  try { return webLink(new URL(path,base || undefined).href) } catch { return '' }
}
function decode(bytes:Uint8Array,type:string) {
  const head=new TextDecoder().decode(bytes.subarray(0,1500))
  const charset=(type+' '+head).match(/charset\s*=\s*["']?([\w-]+)/i)?.[1]
  try { return new TextDecoder(charset).decode(bytes) } catch { return new TextDecoder().decode(bytes) }
}
function base64(value:string) {
  return Uint8Array.from(atob(value),c=>c.charCodeAt(0))
}
function imageFile(bytes:Uint8Array<ArrayBuffer>,type:string,index:number) {
  if (!allowedImage(type) || !bytes.length || bytes.length>4*mb) return
  return new File([bytes],'网页配图 '+index+'.'+imageTypes[type],{type})
}

// 只从不挂载的 template 取纯文本和图片地址。不要将来源 HTML 插入页面或加载其脚本、框架等资源。
export function extractArticle(html:string,source='',embedded=new Map<string,Uint8Array<ArrayBuffer>>(),types=new Map<string,string>()):Article {
  if (html.length>8*mb) throw Error('网页过大，请只粘贴需要的段落。')
  const template=document.createElement('template')
  template.innerHTML=html
  const doc=template.content
  doc.querySelectorAll('script,style,iframe,object,embed,form,nav,aside,footer,dialog,noscript,svg,template,[hidden],[aria-hidden="true"],[role="navigation"],[role="banner"]').forEach(n=>n.remove())
  const root=doc.querySelector('article,main,[role="main"]') ?? doc
  const clean=(s?:string|null)=>(s ?? '').replace(/\s+/g,' ').trim()
  const title=clean(root.querySelector('h1')?.textContent) || clean(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')) || clean(doc.querySelector('title')?.textContent)
  source=webLink(source) || webLink(doc.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '') ||
    webLink(html.slice(0,1024).match(/saved from url=\(\d+\)(https?:\/\/[^\s]+)/i)?.[1])
  const images:ClipImage[]=[]
  const seen=new Set<string>()
  let skipped=0
  for (const el of root.querySelectorAll('img')) {
    const raw=el.getAttribute('data-src') || el.getAttribute('src') || ''
    if (!raw || seen.has(raw) || ['width','height'].some(k=>el.hasAttribute(k) && Number(el.getAttribute(k))<=1)) continue
    seen.add(raw)
    if (images.length>=8) {skipped++;continue}
    const url=absolute(raw,source)
    const key=embedded.has(raw)?raw:url
    const inline=raw.match(/^data:(image\/[\w+-]+);base64,/i)
    let file:File|undefined
    try {
      if (inline) file=imageFile(base64(raw.slice(inline[0].length)),inline[1]!.toLowerCase(),images.length+1)
      else if (embedded.has(key)) file=imageFile(embedded.get(key)!,types.get(key) ?? '',images.length+1)
    } catch { /* 不完整的内嵌图不影响阅读正文。 */ }
    if (file) images.push({url:'',file})
    else if (url && source && new URL(url).origin===new URL(source).origin) images.push({url})
    else skipped++
  }
  root.querySelectorAll('title,head').forEach(n=>n.remove())
  const lines:string[]=[]
  let line=''
  const flush=()=>{const s=clean(line);if (s) lines.push(s);line=''}
  function walk(node:Node,depth:number) {
    if (node.nodeType===Node.TEXT_NODE) {line+=node.textContent;return}
    if (depth>100) return
    const tag=node.nodeName
    const block=/^(P|SECTION|DIV|ARTICLE|MAIN|PRE|BR|H[1-6]|UL|OL|LI|TR|FIGURE|FIGCAPTION|BLOCKQUOTE|HEADER|ADDRESS|HR)$/.test(tag)
    if (block) flush()
    if (tag==='H1' && clean(node.textContent)===title) return
    if (/^H[1-6]$/.test(tag)) line=tag==='H1'||tag==='H2'?'## ':'### '
    if (tag==='LI') line='- '
    if (tag==='TD'||tag==='TH') line+=' '
    if (tag==='BLOCKQUOTE') line='> '
    for (const child of node.childNodes) walk(child,depth+1)
    if (block) flush()
  }
  walk(root,0)
  flush()
  const body=lines.join('\n\n')
  if (!body) throw Error('没有提取到正文，请直接粘贴内容。')
  if (body.length>100000) throw Error('正文超过 10 万字，请分段粘贴。')
  return {title:title.slice(0,150),source,body,images,skipped}
}

// 支持 Chrome「网页，单个文件」的 multipart/related 主文档与内嵌图片。附件中的其他页面不执行、不展开。
function archive(bytes:Uint8Array) {
  const ascii=new TextDecoder('utf-8').decode(bytes)
  const header=ascii.slice(0,8192).split(/\r?\n\r?\n/)[0] ?? ''
  const boundary=header.match(/boundary\s*=\s*"?([^"\s;]+)/i)?.[1]
  if (!boundary || boundary.length>160) throw Error('未识别网页存档，请改为粘贴正文。')
  let source=webLink(header.match(/^Snapshot-Content-Location:\s*(.+)$/im)?.[1])
  const embedded=new Map<string,Uint8Array<ArrayBuffer>>()
  const types=new Map<string,string>()
  let html=''
  for (const part of ascii.split('--'+boundary,512).slice(1)) {
    const split=part.search(/\r?\n\r?\n/)
    if (split<0) continue
    const meta=part.slice(0,split).replace(/\r?\n[ \t]+/g,' ')
    const field=(name:string)=>meta.match(new RegExp('^'+name+':\\s*(.+)$','im'))?.[1]?.trim() ?? ''
    const type=field('Content-Type').split(';')[0]?.trim().toLowerCase() || ''
    if (!(type==='text/html' && !html) && !allowedImage(type)) continue
    const location=field('Content-Location')
    const encoding=field('Content-Transfer-Encoding').toLowerCase()
    const body=part.slice(split).trim()
    let data:Uint8Array<ArrayBuffer>
    try {
      if (encoding==='base64') data=base64(body)
      else if (encoding==='quoted-printable') data=Uint8Array.from(body.replace(/=\r?\n/g,'').replace(/=([a-f0-9]{2})/gi,(_,v)=>String.fromCharCode(parseInt(v,16))),c=>c.charCodeAt(0))
      else data=new TextEncoder().encode(body)
    } catch { continue }
    if (type==='text/html') {
      source=webLink(location) || source
      html=decode(data,field('Content-Type'))
    } else {
      const id=field('Content-ID').replace(/[<>]/g,'')
      for (const key of [location,id?'cid:'+id:'']) if(key){embedded.set(key,data);types.set(key,type)}
    }
  }
  return extractArticle(html,source,embedded,types)
}

export async function readPage(file:File,source:string) {
  if (file.size>16*mb) throw Error('文件超过 16 MB，请只粘贴需要的正文。')
  const data=new Uint8Array(await file.arrayBuffer())
  if (/\.mht(?:ml)?$/i.test(file.name) || /multipart\/related/i.test(file.type)) return archive(data)
  if (!/\.html?$/i.test(file.name) && !file.type.startsWith('text/html')) throw Error('请选择 HTML 或 MHTML 网页。')
  return extractArticle(decode(data,file.type),source)
}

// 用户明确操作后直连原站。不带登录凭据，不通过同步服务器转发，不在离线阅读时再连接原站。
async function request(source:string,abort:AbortSignal,image=false) {
  const url=webLink(source)
  if (!url) throw Error('请输入完整的 http 或 https 网址。')
  const controller=new AbortController()
  const cancel=()=>controller.abort()
  abort.throwIfAborted()
  abort.addEventListener('abort',cancel,{once:true})
  const timeout=window.setTimeout(cancel,image?5000:12000)
  try {
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:image?'error':'follow'})
    const type=response.headers.get('content-type')?.toLowerCase() || ''
    if (!response.ok || !response.body || (image ? !allowedImage(type.split(';')[0]!) : !/^text\/html\b/.test(type))) throw Error()
    const reader=response.body.getReader()
    const chunks:Uint8Array<ArrayBuffer>[]=[]
    let size=0
    while(true) {
      const {value,done}=await reader.read()
      if (done) break
      size+=value.byteLength
      if (size>4*mb) {await reader.cancel();throw Error()}
      chunks.push(value as Uint8Array<ArrayBuffer>)
    }
    return {bytes:new Uint8Array(await new Blob(chunks).arrayBuffer()),type,url:response.url}
  } catch { throw Error('无法直接读取这个网页。可粘贴正文，或导入浏览器保存的 HTML、MHTML 文件。') }
  finally {window.clearTimeout(timeout);abort.removeEventListener('abort',cancel)}
}
export async function fetchPage(source:string,signal:AbortSignal) {
  const {bytes,type,url}=await request(source,signal)
  return extractArticle(decode(bytes,type),url)
}
export async function fetchImage(url:string,index:number,signal:AbortSignal) {
  const {bytes,type}=await request(url,signal,true)
  return imageFile(bytes,type.split(';')[0]!,index)
}
