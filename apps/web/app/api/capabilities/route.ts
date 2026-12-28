import {available,response} from '@/services/backend'
export const dynamic='force-dynamic'
export const GET=async()=>response(await available())
