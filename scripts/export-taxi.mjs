import { writeFile } from 'node:fs/promises'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { buildTaxi } from '../src/vehicles/taxi.ts'

// The Three.js exporter uses this browser API to read the GLB container chunks.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}
const bytes = await new GLTFExporter().parseAsync(buildTaxi(), {binary:true})
await writeFile(new URL('../public/art/taxi.glb', import.meta.url), Buffer.from(bytes))
console.log('Wrote taxi.glb', bytes.byteLength, 'bytes')
