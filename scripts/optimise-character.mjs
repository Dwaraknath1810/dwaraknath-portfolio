import sharp from 'sharp'
import { mkdir, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'

const source = process.argv[2]
if (!source) throw new Error('Usage: node scripts/optimise-character.mjs <owner-supplied-image-folder>')
const output = 'public/cinematic/character'
await mkdir(output, { recursive: true })
const names = { 'front.png': 'front', '45 degree.png': 'angle-45', 'side pose.png': 'side', 'back pose.png': 'back', 'walking pose.png': 'walking', 'closeup.png': 'closeup', 'hero-portrait-cutout.webp': 'original' }
const report = []
const previews = []
for (const [file, name] of Object.entries(names)) {
  const input = path.join(source, file)
  const image = sharp(input)
  const metadata = await image.metadata()
  const statistics = await image.stats()
  const alpha = metadata.hasAlpha ? statistics.channels.at(-1) : null
  // Keep the original WebP byte for byte; alternate poses only undergo image compression.
  if (name === 'original') {
    const { copyFile } = await import('node:fs/promises')
    await copyFile(input, `${output}/${name}.webp`)
  } else await image.clone().webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(`${output}/${name}.webp`)
  await image.clone().resize({ width: 560, withoutEnlargement: true }).webp({ quality: 85, alphaQuality: 100, effort: 6 }).toFile(`${output}/${name}-small.webp`)
  const entry = { file, output: `${name}.webp`, width: metadata.width, height: metadata.height, hasAlpha: metadata.hasAlpha, alphaRange: alpha ? [alpha.min, alpha.max] : null, sourceBytes: (await stat(input)).size, optimisedBytes: (await stat(`${output}/${name}.webp`)).size, smallBytes: (await stat(`${output}/${name}-small.webp`)).size }
  report.push(entry)
  previews.push({ input: await image.clone().resize({ width: 180, height: 240, fit: 'contain', background: '#25252b' }).flatten({ background: '#25252b' }).png().toBuffer(), left: previews.length * 180, top: 0 })
}
await mkdir('.qa', { recursive: true })
await sharp({ create: { width: 1260, height: 240, channels: 3, background: '#25252b' } }).composite(previews).png().toFile('.qa/character-audit.png')
await writeFile('docs/character-assets.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
