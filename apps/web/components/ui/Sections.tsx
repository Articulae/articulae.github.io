import type {ReactNode} from 'react'
export function Heading({title,children,actions}:{title:string;children?:ReactNode;actions?:ReactNode}){
  return <div className="section-heading row between">
    <div><h1>{title}</h1>{children&&<p className="muted">{children}</p>}</div>
    {actions}
  </div>
}
export function Setting({title,note,children}:{title:string;note?:string;children:ReactNode}){
  return <div className="setting row between"><div><strong>{title}</strong>{note&&<p>{note}</p>}</div>{children}</div>
}
