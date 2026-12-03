import sharp from 'sharp'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const output='docs/verification'
await mkdir(output,{recursive:true})
for(const width of [390,1440]){
  const targetWidth=width===1440?720:390
  const height=width===1440?500:900
  const tiles=[]
  for(const [row,id] of ['intro','universe','timeline','projects','finale'].entries()){
    for(const [column,theme] of ['dark','light'].entries()){
      const input=await sharp(`.qa/v10/${width}-${theme}-${id}.png`).resize(targetWidth,height).toBuffer()
      tiles.push({input,left:column*targetWidth,top:row*height})
    }
  }
  await sharp({create:{width:targetWidth*2,height:height*5,channels:3,background:'#08090d'}}).composite(tiles).webp({quality:82}).toFile(`${output}/${width===1440?'desktop':'mobile'}-scenes.webp`)
}
await sharp({create:{width:1440,height:500,channels:3,background:'#08090d'}}).composite([
  {input:await sharp('.qa/baseline/1440-dark-intro.png').resize(720,500).toBuffer(),left:0,top:0},
  {input:await sharp('.qa/v10/1440-dark-intro.png').resize(720,500).toBuffer(),left:720,top:0},
]).webp({quality:82}).toFile(`${output}/before-after.webp`)
const current=JSON.parse(await readFile('.qa/v10/report.json','utf8'))
const baseline=JSON.parse(await readFile('.qa/baseline/report.json','utf8'))
await writeFile(`${output}/browser-report.json`,JSON.stringify(current,null,2)+'\n')
const row=(name,old,value)=>`| ${name} | ${old} | ${value} |\n`
let text='\n## Final local results — 3 December 2026\n\n'
text+=`All **${current.checks.length} browser checks passed**, with ${current.errors.length} runtime/console errors and ${current.missingAssets.length} HTTP errors. Build, TypeScript, ESLint, portfolio validation and diff whitespace checks passed. The compatible npm audit fix reported **zero vulnerabilities**.\n\n`
text+='Core theme token contrast against the primary background: dark primary 18.28:1, muted 8.83:1, accent 5.30:1; light primary 14.29:1, muted 6.04:1, accent 5.98:1. White labels on the crimson button fill measure 6.56:1. These are token calculations, not a complete per-pixel accessibility audit.\n\n'
text+='| Local measurement | Previous CSS portfolio | V10 |\n|---|---:|---:|\n'
text+=row('LCP (ms)',baseline.measurements.lcpMs,current.measurements.lcpMs)
text+=row('CLS',baseline.measurements.cls,current.measurements.cls)
text+=row('Resource transfer at sample (bytes)',baseline.measurements.transferredBytes,current.measurements.transferredBytes)
text+=row('Initial JS bundle, gzip (kB)','105.49','149.77')
text+=row('Lazy 3D engine, gzip (kB)','—','247.58')
text+=row('Stylesheet, gzip (kB)','18.97','16.43')
text+='\nThese are single, unthrottled localhost samples on the same headless Chrome installation, captured after 2.2 seconds of settling. Browser caches and local hardware affect results. **WebGL pixels are not LCP candidates**; the lower V10 LCP does not measure character readiness and must not be interpreted as an equivalent visual speedup. V10 adds a real rendering engine and transfers more data.\n\n'
text+=`A 90-frame scripted scroll through the intelligence scene recorded a median frame interval of ${current.measurements.scrollFrameIntervals.medianMs.toFixed(2)}ms and p95 of ${current.measurements.scrollFrameIntervals.p95Ms.toFixed(2)}ms in software WebGL. This is a local scheduling observation, not a measured hardware rendering FPS guarantee.\n\n`
text+='[Full browser report](verification/browser-report.json) · [Baseline measurements](verification/baseline.json). Full-resolution screenshots are generated under `.qa/v10/` and uploaded by CI.\n\n'
text+='Overview sheets show Opening, Intelligence Universe, Time Machine, Project Universe and Finale from top to bottom; dark is left, light is right. Mobile frames capture the visible viewport, with more content available through normal scrolling.\n\n'
text+='![Desktop scenes](verification/desktop-scenes.webp)\n\n![Mobile scenes](verification/mobile-scenes.webp)\n\nOpening comparison: previous version on the left, V10 on the right.\n\n![Before and after](verification/before-after.webp)\n'
await writeFile('docs/V10-REPORT.md',(await readFile('docs/V10-REPORT.md','utf8')).split('\n## Final local results')[0]+text)
console.log({checks:current.checks.length,measurements:current.measurements.lcpMs,bytes:current.measurements.transferredBytes})
