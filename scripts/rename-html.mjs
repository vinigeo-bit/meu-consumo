import { renameSync } from 'node:fs'
renameSync('dist-html/index.html', 'dist-html/meu-consumo.html')
console.log('Gerado: dist-html/meu-consumo.html')
