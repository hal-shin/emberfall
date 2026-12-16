// One clean Chrome profile per run. Keep the raw reports for diagnosis, including
// redirects, missing resources and every category's unscored manual checks.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const base = new URL(process.env.EMBERFALL_URL || 'http://127.0.0.1:4187/')
const runs = Number(process.env.AUDIT_RUNS || 1)
if (!Number.isInteger(runs) || runs < 1 || runs > 9) throw Error('Set AUDIT_RUNS to 1–9')
const paths = process.argv.length > 2 ? process.argv.slice(2) : ['/', '/about']
const output = '.work/audit/' + base.host.replace(':', '-')
mkdirSync(output, { recursive: true })
const categories = ['performance', 'accessibility', 'best-practices', 'seo', 'agentic-browsing']
const metrics = [
  'first-contentful-paint',
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
  'total-byte-weight',
]
const summary = []
for (const path of paths) {
  const url = new URL(path, base)
  if (url.origin !== base.origin) throw Error('Use a path on ' + base.origin)
  for (const device of ['mobile', 'desktop']) {
    for (let i = 1; i <= runs; i++) {
      const key = path.replace(/[^a-z0-9-]+/gi, '-').replace(/^-|-$/g, '') || 'home'
      const prefix = join(output, [key, device, i].join('-'))
      execFileSync(
        'lighthouse',
        [
          url.href,
          ...(device === 'desktop' ? ['--preset=desktop'] : []),
          '--chrome-flags=--headless=new --enable-unsafe-swiftshader',
          '--only-categories=' + categories.join(','),
          '--output=json',
          '--output=html',
          '--output-path=' + prefix,
          '--quiet',
        ],
        { stdio: 'inherit' },
      )
      const report = JSON.parse(readFileSync(prefix + '.report.json', 'utf8'))
      if (report.runtimeError) throw Error(report.runtimeError.message)
      const scores = {}
      const failures = []
      for (const id of categories) {
        const category = report.categories[id]
        if (category.score == null) throw Error('Missing score for ' + id)
        scores[id] = Math.round(100 * category.score)
        for (const { id: name, weight } of category.auditRefs) {
          const audit = report.audits[name]
          if (
            weight &&
            (audit.scoreDisplayMode === 'error' || (audit.score != null && audit.score < 0.9))
          ) {
            failures.push(name)
          }
        }
      }
      const timing = Object.fromEntries(metrics.map((id) => [id, report.audits[id].numericValue]))
      summary.push({ url: report.finalDisplayedUrl, device, run: i, scores, timing, failures })
      console.log(
        prefix,
        scores,
        metrics.map((id) => report.audits[id].displayValue).join(' · '),
        failures,
      )
      if (report.runWarnings.length) console.warn(report.runWarnings)
      writeFileSync(join(output, 'summary.json'), JSON.stringify(summary, null, 2) + '\n')
    }
  }
}
