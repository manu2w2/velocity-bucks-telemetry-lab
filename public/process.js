import {useProfile} from './diagnostics.js'

export function processFile(file,robot){
  if(!file||file.size>32000000||!/\.csv$/i.test(file.name))throw Error('Selecciona un CSV de hasta 32 MB.')
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
    worker.onmessage=({data:{data,analysis,error}})=>{
      worker.terminate()
      if(error)reject(new Error(error))
      else resolve(useProfile(data,analysis))
    }
    worker.onerror=()=>{
      worker.terminate()
      reject(new Error('El analizador no pudo iniciarse. Recarga la página en un navegador actualizado.'))
    }
    worker.postMessage({file,robot})
  })
}
