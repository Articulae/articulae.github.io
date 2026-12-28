import type { Metadata, Viewport } from 'next'
import {Shell} from '@/components/ui/Shell'
import './globals.css'

export const metadata:Metadata={
  title:{default:'Articula — See how to say it.',template:'%s · Articula'},
  description:'See the tongue, lips and airflow behind English sounds. Listen, record and compare your pronunciation privately in your browser.'
}
export const viewport:Viewport={width:'device-width',initialScale:1}
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en"><body><Shell>{children}</Shell></body></html>
}
