// 本地生成可播放的测试文件，不依赖用户资料或外部下载。
function silentWav() {
  const data=Buffer.alloc(44+48000*2*52)
  data.write('RIFF')
  data.writeUInt32LE(data.length-8,4)
  data.write('WAVEfmt ',8)
  data.writeUInt32LE(16,16)
  data.writeUInt16LE(1,20)
  data.writeUInt16LE(1,22)
  data.writeUInt32LE(48000,24)
  data.writeUInt32LE(96000,28)
  data.writeUInt16LE(2,32)
  data.writeUInt16LE(16,34)
  data.write('data',36)
  data.writeUInt32LE(data.length-44,40)
  return data
}
function pages() {
  let result='%PDF-1.4\n'
  const offsets=[]
  function object(s) {
    offsets.push(result.length)
    result+=offsets.length+' 0 obj\n'+s+'\nendobj\n'
  }
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object('<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>')
  for(let n=0;n<3;n++) object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 540] /Resources << /Font << /F1 6 0 R >> >> /Contents '+(7+n)+' 0 R >>')
  object('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  for(let n=1;n<=3;n++) {
    const readings = [
      ['05:45','1.35','NE','Arrive before sunrise. Check safe access to the bank.'],
      ['06:20','1.42','E','Record the ferry wake separately from the wind.'],
      ['07:10','1.51','E','Reeds obscure the lower scale. Try the east bank.']
    ]
    const [time,level,wind,note]=readings[n-1]
    const line = (x,y,size,text)=>'BT /F1 '+size+' Tf '+x+' '+y+' Td ('+text+') Tj ET\n'
    const body='0.12 0.36 0.30 rg\n'+line(30,499,9,'STATION 01      /      RIVER SURVEY                                            0'+n+'   /   03')+
      line(30,451,23,'Water level observations')+
      '0.93 0.96 0.94 rg 30 349 340 71 re f\n0.12 0.26 0.22 rg\n'+
      line(44,397,9,'LOCAL TIME')+line(156,397,9,'GAUGE')+line(262,397,9,'WIND')+
      line(44,367,17,time)+line(156,367,17,level+' m')+line(262,367,17,wind)+
      line(30,311,12,'Field notes')+line(30,288,11,note)+line(30,243,12,'Gauge reading   /   m')+
      readings.map(([t,h],i)=>line(30,201-i*43,10,t)+line(328,201-i*43,10,h)+
        (n-1===i?'0.17 0.50 0.37':'0.74 0.83 0.77')+' rg 79 '+(198-i*43)+' '+Math.round((Number(h)-1)*455)+' 11 re f\n0.12 0.26 0.22 rg\n').join('')+
      line(30,38,9,'Sample measurements for offline reading and device handoff')
    object('<< /Length '+body.length+' >>\nstream\n'+body+'endstream')
  }
  const end=result.length
  result+='xref\n0 10\n0000000000 65535 f \n'+offsets.map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')
  return Buffer.from(result+'trailer\n<< /Size 10 /Root 1 0 R >>\nstartxref\n'+end+'\n%%EOF\n')
}

function fieldSamples() {
  const { execFileSync } = require('node:child_process')
  const render = (...args) => execFileSync('ffmpeg',['-v','error','-nostdin','-f','lavfi','-i',...args,'pipe:1'],{windowsHide:true})
  const audio = silentWav()
  // 生成低音量、带间隔的测试噪声，用来验证播放和跳转。
  let seed=37
  for (let i=44;i<audio.length;i+=2) {
    seed=(seed*16807)%2147483647
    if (Math.floor((i-44)/96000)%17) audio.writeInt16LE((seed%1200)-600,i)
  }
  return [
    {name:'岸线观测表.pdf',mimeType:'application/pdf',buffer:pages()},
    {name:'一号点环境声.wav',mimeType:'audio/wav',buffer:audio},
    {name:'水纹对焦测试.webm',mimeType:'video/webm',buffer:render('testsrc2=size=320x180:rate=10:duration=9','-c:v','libvpx','-threads','2','-deadline','realtime','-f','webm')},
    {name:'测点网格.png',mimeType:'image/png',buffer:render('color=c=0xe6f3ee:s=640x400,drawgrid=w=40:h=40:t=1:c=0x88ae99,drawbox=x=220:y=140:w=40:h=40:c=0x197547:t=fill','-frames:v','1','-f','image2pipe','-vcodec','png')},
    {name:'走访准备.txt',mimeType:'text/plain',buffer:Buffer.from('日出前核对潮位。\n收声前关闭提示音，记录风向和往来船只。')}
  ]
}
module.exports = { silentWav, pages, fieldSamples }
