import {analyze} from './data.js'
import {profile} from './diagnostics.js'

self.onmessage=async({data:{file,robot}})=>{
  try{
    const data=analyze(await file.text())
    if(robot)data.robot=robot
    self.postMessage({data,analysis:profile(data)})
  }catch(error){self.postMessage({error:error.message})}
}
