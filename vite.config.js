import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/* Firma tanımları derlemeye seçilerek girer: FIRMALAR=ornek npm run build → pakette yalnız o firma bulunur,
   diğerlerinin adı ve bilgisi kodda yer almaz. FIRMALAR verilmezse hepsi girer (yalnız geliştirirken). */
function firmaSecici() {
  const SANAL = 'virtual:firmalar'
  const klasor = resolve(import.meta.dirname, 'src/firmalar')
  return {
    name: 'firma-secici',
    resolveId: (id) => (id === SANAL ? '\0' + SANAL : null),
    load(id) {
      if (id !== '\0' + SANAL) return null
      const hepsi = readdirSync(klasor).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3))
      const istenen = (process.env.FIRMALAR ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      const olmayan = istenen.filter((k) => !hepsi.includes(k))
      if (olmayan.length) throw new Error(`Tanımsız firma: ${olmayan.join(', ')}`)
      const kodlar = istenen.length ? istenen : hepsi
      return `${kodlar.map((k) => `import ${k} from ${JSON.stringify(`${klasor}/${k}.js`)}`).join('\n')}\nexport default { ${kodlar.join(', ')} }\n`
    },
  }
}

export default defineConfig({
  // Alt klasörde yayın için: TABAN=/managitor-showcase/ npm run build
  base: process.env.TABAN ?? '/',
  plugins: [firmaSecici(), react(), tailwindcss()],
})
