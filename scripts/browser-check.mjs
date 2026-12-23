import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import path from 'node:path'
import { ChromeProtocol, debuggingUrl, evaluate } from './chrome-protocol.mjs'

const baseUrl = process.env.PORTFOLIO_URL || 'http://127.0.0.1:4173'
const baseline = process.env.QA_BASELINE === '1'
const group = process.env.QA_GROUP
const widths = [320,375,390,430,768,1024,1440,1920]
const groups = ['dark-small','dark-large','light-small','light-large','interactions']
if (group && !groups.includes(group)) throw new Error('Unknown QA_GROUP')
const output = path.resolve(baseline ? '.qa/baseline' : '.qa/v10', group || '')
const report = { url: baseUrl, scope: 'Headless Chrome with software WebGL. No physical device or Safari/Firefox coverage.', checks: [], errors: [], missingAssets: [], measurements: {}, screenshots: [] }
let chrome, protocol
const check = (name, passed, details) => { report.checks.push({ name, passed: Boolean(passed), details }); if (!passed) console.error('FAIL:', name, details ?? '') }
const ids = ['intro', 'snapshot', 'universe', 'timeline', 'workbench', 'projects', 'finale']
try {
  await mkdir(output, { recursive: true })
  chrome = spawn(process.env.CHROME_BINARY || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${path.join(output, 'chrome-profile')}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const endpoint = await debuggingUrl(chrome)
  chrome.stderr.resume()
  protocol = await ChromeProtocol.connect(endpoint, ({ method, params }) => {
    if (method === 'Runtime.exceptionThrown') report.errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text)
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') report.errors.push(params.args.map(arg => arg.value || arg.description).join(' '))
    if (method === 'Network.responseReceived' && params.response.status >= 400) report.missingAssets.push({ url: params.response.url, status: params.response.status })
  })
  report.browser = await protocol.request('Browser.getVersion')
  const { targetId } = await protocol.request('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await protocol.request('Target.attachToTarget', { targetId, flatten: true })
  const send = protocol.session(sessionId)
  await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable'].map(method => send(method)))
  const evalJS = expression => evaluate(send, expression)
  const resize = (width, height = width < 768 ? 900 : 1000) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 })
  const navigate = async () => {
    await send('Page.navigate', { url: baseUrl })
    for (let i = 0; i < 100; i++) {
      if (await evalJS(`document.readyState === 'complete' && !!document.querySelector('#intro h1')`)) break
      await sleep(100)
    }
    await evalJS('document.fonts.ready.then(() => true)')
    await sleep(2200)
  }
  const scroll = async (id, fraction = 0) => {
    await evalJS(`(() => { const e=document.getElementById('${id}'); scrollTo({top:e.getBoundingClientRect().top+scrollY+e.offsetHeight*${fraction},behavior:'instant'}) })()`)
    await sleep(group && group !== 'interactions' ? 480 : 700)
  }
  const capture = async name => {
    const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile(path.join(output, name + '.png'), Buffer.from(result.data, 'base64'))
    report.screenshots.push(name + '.png')
  }
  await resize(1440)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lcp=0;window.__cls=0;new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lcp=e.startTime)).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)window.__cls+=e.value})).observe({type:'layout-shift',buffered:true});` })
  await navigate()
  report.measurements = await evalJS(`({lcpMs:window.__lcp,cls:window.__cls,navigation:performance.getEntriesByType('navigation')[0].toJSON(),transferredBytes:performance.getEntriesByType('resource').reduce((s,e)=>s+e.transferSize,0),resources:performance.getEntriesByType('resource').map(e=>({name:e.name.split('/').pop(),bytes:e.transferSize}))})`)
  if (baseline) {
    await capture('1440-dark-intro')
    await evalJS(`document.querySelector('.film-theme-toggle').click()`)
    await capture('1440-light-intro')
  } else {
    await scroll('intro', .115)
    check('MapAnything scan starts on scroll', await evalJS(`document.documentElement.dataset.portrait==='ready' && getComputedStyle(document.querySelector('.film-portrait')).maskImage!=='none'`))
    await capture('portrait-scan')
    await scroll('intro', .27)
    // The outer title is tilted in perspective. Check the slide offset in local coordinates.
    check('Role is fully visible during the point-cloud stage', await evalJS(`(() => {
      const role = document.querySelector('.opening-role')
      const style = getComputedStyle(role)
      const rect = role.getBoundingClientRect()
      return Math.abs(new DOMMatrix(style.transform).m42)<1 && role.scrollWidth<=role.clientWidth+1 &&
        role.scrollHeight<=role.clientHeight+1 && rect.width>0 && rect.top>document.querySelector('.film-header').getBoundingClientRect().bottom
    })()`))
    await capture('portrait-cloud')
    await scroll('intro', .51)
    await capture('portrait-network')
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
    await sleep(350)
    check('Switching to reduced motion restores the photo',await evalJS(`!document.querySelector('canvas') && getComputedStyle(document.querySelector('.film-portrait')).maskImage==='none'`))
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
    await sleep(600)
    await scroll('finale')
    check('Contact is reachable directly with links intact', await evalJS(`document.querySelector('.film-app').dataset.scene==='finale' && document.querySelectorAll('.film-finale-links a').length===3`))
    await scroll('intro')
    check('Reverse scroll restores full portrait', await evalJS(`parseFloat(getComputedStyle(document.querySelector('.film-portrait-wrap')).getPropertyValue('--scan'))>=document.querySelector('.film-portrait-wrap').clientHeight`))
    for (const theme of ['dark', 'light']) {
      if (group && !group.startsWith(theme)) continue
      await evalJS(`if(document.querySelector('.film-app').dataset.theme!=='${theme}')document.querySelector('.film-theme-toggle').click()`)
      for (const width of widths) {
        if (group && group.endsWith('small') !== (width < 768)) continue
        await resize(width); await sleep(100); await scroll('intro')
        const layout = await evalJS(`(() => {const h=document.querySelector('h1').getBoundingClientRect();return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,h1Right:h.right,missing:[...document.querySelectorAll('a[href^="#"]')].map(a=>a.hash.slice(1)).filter(id=>!document.getElementById(id)),headings:document.querySelectorAll('h1').length,projects:document.querySelectorAll('.film-project-card').length}})()`)
        const portrait = await evalJS(`(() => { const p=document.querySelector('.film-portrait-wrap').getBoundingClientRect(),h=document.querySelector('h1').getBoundingClientRect();return {width:p.width,height:p.height,top:p.top,titleBottom:h.bottom,loaded:document.querySelector('.film-portrait').naturalWidth>0,visible:getComputedStyle(document.querySelector('.film-portrait-wrap')).visibility}})()`)
        check(`${theme} ${width}: portrait layout and loading`,portrait.width>0&&portrait.height>0&&portrait.loaded&&(width>=768||portrait.visible==='visible'&&portrait.top>portrait.titleBottom),portrait)
        check(`${theme} ${width}: title, anchors, six projects`,layout.scrollWidth<=width&&layout.h1Right<=width&&layout.missing.length===0&&layout.headings===1&&layout.projects===6,layout)
        await scroll('intro', .25)
        const reveal = await evalJS(`(() => {
          const role = document.querySelector('.opening-role').getBoundingClientRect()
          const photo = document.querySelector('.film-portrait-wrap').getBoundingClientRect()
          const menu = document.querySelector('.film-header').getBoundingClientRect()
          return {top:role.top, menu:menu.bottom, left:photo.left, right:photo.right}
        })()`)
        check(`${theme} ${width}: visible role and portrait during scan`,reveal.top>=reveal.menu&&reveal.left>=0&&reveal.right<=width+1,reveal)
        for (const id of ids) {
          await scroll(id)
          check(`${theme} ${width} ${id}: 3D recovered after motion preference change`,
            await evalJS(`document.documentElement.dataset.cinematic==='ready' && !!document.querySelector('canvas') && ![...document.querySelectorAll('#${id} .scene-stage')].some(e=>!e.offsetWidth)`))
          if(id==='timeline') {
            check(`${theme} ${width}: clock and 3D bezel visible`,await evalJS(`getComputedStyle(document.querySelector('.film-clock')).visibility==='visible'&&Number(getComputedStyle(document.querySelector('.cinematic-canvas')).opacity)>0`))
            check(`${theme} ${width}: year buttons clear 06 and history`,await evalJS(`(() => {const six=document.querySelector('.film-clock-face span:nth-child(3)').getBoundingClientRect(),buttons=document.querySelector('.film-year-buttons').getBoundingClientRect(),history=document.querySelector('.film-timeline-items').getBoundingClientRect();return buttons.top>=six.bottom+16&&history.top>=buttons.bottom+16})()`))
          }
          else check(`${theme} ${width} ${id}: canvas is not covered by scene background`,await evalJS(`getComputedStyle(document.getElementById('${id}')).backgroundImage==='none'&&getComputedStyle(document.getElementById('${id}')).backgroundColor==='rgba(0, 0, 0, 0)'`))
          check(`${theme} ${width} ${id}: no overflow`,await evalJS('document.documentElement.scrollWidth<=innerWidth'))
          if (id === 'finale') {
            await evalJS(`window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})`)
            await sleep(150)
            const end = await evalJS(`(() => {
              const portrait = document.querySelector('.film-finale-silhouette')
              const foot = document.querySelector('.film-finale-foot a').getBoundingClientRect()
              return {scan:parseFloat(portrait.style.getPropertyValue('--scan')),height:portrait.clientHeight,foot:foot.bottom,viewport:innerHeight}
            })()`)
            check(`${theme} ${width}: portrait fully restored at bottom`,end.scan>=end.height&&end.foot<=end.viewport+1,end)
          }
          if ([390,1440].includes(width)) await capture(`${width}-${theme}-${id}`)
        }
      }
    }
    if (!group || group === 'interactions') {
      await resize(1440); await scroll('universe',.12)
      const p1=await evalJS(`Number(document.querySelector('.film-app').dataset.progress)`)
      await scroll('universe',.3)
      const p2=await evalJS(`Number(document.querySelector('.film-app').dataset.progress)`)
      await scroll('universe',.12)
      const p3=await evalJS(`Number(document.querySelector('.film-app').dataset.progress)`)
      check('Forward/reverse restore deterministic progress',p2>p1&&Math.abs(p3-p1)<.002,{p1,p2,p3})
      const before=await evalJS('scrollY')
      await evalJS(`document.querySelector('.film-theme-toggle').click()`);await sleep(150)
      check('Theme preserves scroll and persists',await evalJS(`Math.abs(scrollY-${before})<2&&localStorage.getItem('portfolio-theme')===document.querySelector('.film-app').dataset.theme`))
      await scroll('timeline')
      check('Year buttons select history',await evalJS(`(async()=>{const b=[...document.querySelectorAll('.film-year-buttons button')].find(b=>b.textContent==='2024');b.click();await new Promise(r=>setTimeout(r,100));return b.getAttribute('aria-pressed')==='true'&&document.querySelector('.film-timeline-items').textContent.includes('Software Development Intern')})()`))
      await scroll('projects')
      for(const [label,count] of [['Personal AI',2],['Professional work',2],['ML projects',2],['All projects',6]])
        check(`Filter ${label}`,await evalJS(`(async()=>{[...document.querySelectorAll('.film-project-filters button')].find(b=>b.textContent.startsWith('${label}')).click();await new Promise(r=>setTimeout(r,100));return document.querySelectorAll('.film-project-card').length===${count}})()`))
      await evalJS(`document.querySelector('.film-project-details summary').focus()`)
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'})
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13})
      check('Keyboard opens evidence',await evalJS(`document.querySelector('.film-project-details').open`));await sleep(300)
      check('Architecture image loads',await evalJS(`document.querySelector('.film-project-diagram img').complete&&document.querySelector('.film-project-diagram img').naturalWidth>0`))
      const assets=await evalJS(`(async()=>{const urls=[...new Set([...document.querySelectorAll('img')].map(i=>i.currentSrc||i.src))];return await Promise.all(urls.map(async url=>({url,ok:(await fetch(url)).ok})))})()`)
      check('All image URLs resolve',assets.every(a=>a.ok),assets)
      check('Resume returns PDF',await evalJS(`fetch('/Dwaraknath_Balaji_AI_Engineer_Resume.pdf').then(r=>r.text()).then(s=>s.startsWith('%PDF-'))`))
      check('Public/private source links preserved',await evalJS(`['Driver-drowsiness-detection','Sentimental-analysis','multi-agent-ai','jarvis'].every(slug=>[...document.querySelectorAll('a[href]')].some(a=>a.href==='https://github.com/Dwaraknath1810/'+slug))`))
      await resize(390);await evalJS(`document.querySelector('.film-menu-button').focus();document.querySelector('.film-menu-button').click()`)
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
      check('Mobile Escape closes and returns focus',await evalJS(`document.querySelector('.film-menu-button').getAttribute('aria-expanded')==='false'&&document.activeElement===document.querySelector('.film-menu-button')`))
      await resize(1440);await navigate()
      check('Theme survives reload',await evalJS(`localStorage.getItem('portfolio-theme')===document.querySelector('.film-app').dataset.theme`))
      check('3D canvas starts',await evalJS(`document.documentElement.dataset.cinematic==='ready'`))
      await scroll('universe')
      report.measurements.scrollFrameIntervals=await evalJS(`new Promise(resolve=>{let previous=performance.now(),values=[];function frame(now){values.push(now-previous);previous=now;scrollBy({top:4,behavior:'instant'});if(values.length<90)requestAnimationFrame(frame);else resolve({medianMs:values.sort((a,b)=>a-b)[45],p95Ms:values[85],frames:values.length,renderer:'software WebGL; not a hardware FPS benchmark'})}requestAnimationFrame(frame)})`)
      await evalJS(`document.querySelector('canvas').dispatchEvent(new Event('webglcontextlost',{cancelable:true}))`);await sleep(250)
      check('Context loss falls back',await evalJS(`document.documentElement.dataset.cinematic==='fallback'&&document.querySelectorAll('.film-project-card').length===6&&getComputedStyle(document.querySelector('.film-portrait')).maskImage==='none'`));await capture('context-loss-fallback')
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await navigate()
      check('Reduced motion disables canvas',await evalJS(`document.documentElement.dataset.cinematic==='fallback'&&!document.querySelector('canvas')&&getComputedStyle(document.documentElement).scrollBehavior==='auto'`));await capture('reduced-motion-fallback')
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
      await send('Page.addScriptToEvaluateOnNewDocument',{source:`const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'||type==='webgl'?null:native.call(this,type,...args)}`});await navigate()
      check('WebGL-disabled portfolio readable',await evalJS(`!document.querySelector('canvas')&&document.querySelectorAll('.film-project-card').length===6&&document.querySelector('.film-portrait').naturalWidth>0`));await capture('webgl-disabled-fallback')
    }
  }
  check('Only original portrait is used, without opening/closing rings',await evalJS(`[...document.querySelectorAll('.film-portrait,.film-finale-silhouette img')].every(i=>i.getAttribute('src')==='/hero-portrait-cutout.webp')&&!document.querySelector('.film-portrait-rings,.film-finale-horizon')`))
  check('No runtime or console errors',report.errors.length===0,report.errors)
  check('No HTTP errors',report.missingAssets.length===0,report.missingAssets)
}catch(error){report.errors.push(error.stack);check('Suite completes',false,error.message)}
finally{
  report.passed=report.checks.every(c=>c.passed)
  await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2))
  protocol?.close()
  chrome?.kill('SIGTERM')
  chrome?.stderr.destroy()
  chrome?.unref()
  console.log(`${report.passed?'PASS':'FAIL'}: ${report.checks.length} checks. ${output}/report.json`)
  if(!report.passed)process.exitCode=1
}
