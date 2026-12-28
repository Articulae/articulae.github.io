import Link from 'next/link'
export default function NotFound(){
  return <section className="sub-page empty">
    <h1>We couldn’t find that page</h1>
    <p>Try the sound explorer to find a lesson, or return to the studio.</p>
    <div className="row"><Link href="/sounds" className="btn">Browse sounds</Link>
    <Link href="/practice" className="btn primary">Open the studio</Link></div>
  </section>
}
