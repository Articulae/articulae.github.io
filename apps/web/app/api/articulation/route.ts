import {handle} from '@/services/backend'
export const runtime='nodejs'
export const POST=(request:Request)=>handle(request,'articulation')
