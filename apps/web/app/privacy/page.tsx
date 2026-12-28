import Link from 'next/link'
import {ArrowRight, Cloud, Database, Globe2, Monitor, ShieldCheck} from 'lucide-react'
import {Heading} from '@/components/ui/Sections'

export const metadata={title:'Privacy and your voice',description:'Choose local practice, on-device analysis or a cloud service and control your recordings.'}
export default function Privacy(){
  return <article className="sub-page article-page">
    <Heading title="Privacy and your voice" actions={<Link href="/settings" className="link">Manage privacy <ArrowRight size={16}/></Link>}>
      Every new session opens in local practice. There’s no account to create.
    </Heading>
    <div className="panel settings-block">
      <h2 className="row"><ShieldCheck/>Local practice is the default</h2>
      <p>Your typed phrases and microphone audio stay in this browser. The browser requests microphone permission when you press Record. Stop ends the recording, and Cancel discards it. The microphone is released when you leave the recording view or reach 20 seconds.</p>
      <p>The app loads its pages, dictionary, voices and other files from the site. It fetches the same studio audio collection for everyone, so requests don’t include your practice text. The device voice option only uses voices the browser identifies as local.</p>
    </div>
    <div className="article-columns">
      <section className="stack">
        <h2><Database/>On this device</h2>
        <h3>Practice history</h3>
        <p>By default this browser saves practice text, sounds, dates, durations, exercise results and available assessments, including recognised text. Preferences and history stay in this browser profile. Other people with access to it may see them.</p>
        <h3>Recordings</h3>
        <p>You can replay recent takes in the practice view. Audio is temporary unless you turn on Save recordings. That switch applies to new entries. Movement estimates are temporary even when audio saving is enabled.</p>
        <h3>Your controls</h3>
        <p>Delete a single attempt in Progress. In Settings you can disable new history, delete saved recordings, export history without audio, or clear all attempts. Disabling history preserves existing entries. Clearing site data in your browser also removes settings and downloaded models.</p>
        <Link href="/progress" className="link">Review local history <ArrowRight size={16}/></Link>
      </section>
      <section className="stack">
        <h2><Monitor/>On-device AI</h2>
        <p>If you choose to download the optional model, your device contacts Hugging Face to retrieve a fixed file. You can import the same file from disk. The browser verifies and tests it, then stores it locally if space allows. Audio and text stay on the device. Delete the model in Settings.</p>
        <h2><Cloud/>Cloud services</h2>
        <p>Choose an available provider and review the consent screen. Each analysis takes another action. Sending to Microsoft Azure Speech or Calliphon shares your audio and reference phrase through this site’s server. Enabling Azure neural playback separately sends reference text when you press play. The optional movement service receives audio only.</p>
        <p>Articula processes requests in memory. The selected provider’s terms apply. Return to local practice or reload the page to stop future sharing. If a service fails, the app won’t send the recording to a different service.</p>
        <div className="references row wrap-row">
          <a href="https://learn.microsoft.com/en-us/legal/cognitive-services/speech-service/speech-to-text/data-privacy-security">Microsoft Speech privacy</a>
          <a href="https://calliphon.com/privacy">Calliphon privacy</a>
        </div>
      </section>
    </div>
    <section className="panel settings-block">
      <h2 className="row"><Globe2/>Site access</h2>
      <p>This app includes no advertising or analytics trackers. As with any website, its host can see network information such as your IP address and the pages you request, including individual sound lessons. Review the hosting organisation’s privacy terms before using external services.</p>
    </section>
  </article>
}
