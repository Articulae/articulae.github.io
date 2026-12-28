import Link from 'next/link'
import {ArrowRight, AudioLines, ScanLine, BookOpen, ExternalLink} from 'lucide-react'
import {targetPose} from '@articula/phonetics'
import {Heading} from '@/components/ui/Sections'
import {SideMouth} from '@/components/anatomy/SideMouth'

export const metadata={title:'How Articula teaches pronunciation',description:'How the mouth diagrams, speech estimates and sound comparisons in Articula work.'}

export default function Methodology(){
  return <article className="sub-page article-page">
    <Heading title="See how to say it." actions={<Link href="/compare" className="link">Try a demonstration <ArrowRight size={16}/></Link>}>
      Articula connects a sound you can hear to a movement you can try.
    </Heading>
    <div className="panel article-intro">
      <div className="stack">
        <span className="eyebrow">Try this now</span>
        <h2>From “sink” to “think”</h2>
        <p>Stretch the S in “sink”. Feel the narrow stream of air behind your front teeth. Keep the air moving and bring the tip of your tongue just between your teeth. Now try the TH in “think”.</p>
        <p>The symbols <strong>/s/</strong> and <strong>/θ/</strong> each stand for one sound. This is the International Phonetic Alphabet, or IPA. The letters you see on the page can spell several different sounds.</p>
        <Link className="link" href="/sounds/voiceless-th">Explore the TH sound <ArrowRight size={16}/></Link>
      </div>
      <figure className="exercise-diagram"><SideMouth pose={targetPose('θ',false)} compact airflow/><figcaption>Target pronunciation · /θ/</figcaption></figure>
    </div>
    <div className="article-columns">
      <section className="stack">
        <h2><ScanLine/>Reading the diagrams</h2>
        <h3>Target pronunciation</h3>
        <p>The side view cuts through the centre of the mouth. Follow the tongue, the gap at the lips and the blue airflow. Open the 3D view to look down the centre groove or around the sides. The proportions and timing are simplified for teaching.</p>
        <h3>Typical articulation</h3>
        <p>Demonstrations compare two example positions. When an assessment suggests a different sound, you can compare a typical shape for that sound with a target. Coral marks the starting position, green the target, and arrows show what to try.</p>
        <h3>Estimated from audio</h3>
        <p>An optional experimental model estimates movement from sound. It predicts a few points on the tongue, lips and jaw. The drawing fills in the rest. Several mouth shapes can sound alike. Articula has no direct view of your mouth and cannot measure muscle activity.</p>
        <Link href="/privacy" className="link">How recordings are handled <ArrowRight size={16}/></Link>
      </section>
      <section className="stack">
        <h2><AudioLines/>Reading the feedback</h2>
        <h3>What did the model hear?</h3>
        <p>Optional speech models compare audio with the words you meant to say. A sound suggestion needs evidence for a particular alternative. When the evidence is unclear, start with the target instructions. A provider’s score describes its own assessment and can vary with recording quality.</p>
        <h3>How does the mouth follow speech?</h3>
        <p>Articula uses a dictionary and a spelling fallback. Nearby sounds influence each other, so the lips can start rounding before a vowel. Studio clips use synthesis timings. Some voices and recording replays use approximate timing. A stop such as /p/ needs a brief release to be audible.</p>
        <h3>Which accent is right for me?</h3>
        <p>Choose a model for the sound you want to learn. The first lessons cover American English. Many speakers merge the vowels in “cot” and “caught”. You can also make an American R by bunching or curling your tongue. Both options are in Settings.</p>
        <Link className="link" href="/settings">Pronunciation preferences <ArrowRight size={16}/></Link>
      </section>
    </div>
    <section className="panel settings-block" id="sources">
      <h2 className="row"><BookOpen size={20}/>Sources & review</h2>
      <p>The illustrations, poses and instructions are original teaching approximations. They still need independent review by phoneticians and testing with learners across accents. Use them for language practice. They have no clinical validation.</p>
      <div className="row wrap-row references">
        <a href="https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/">Essentials of Linguistics, chapter 3 <ExternalLink/></a>
        <a href="https://www.seeingspeech.ac.uk/">Seeing Speech <ExternalLink/></a>
        <a href="https://github.com/cmusphinx/cmudict">CMU Pronouncing Dictionary <ExternalLink/></a>
        <a href="https://www.internationalphoneticassociation.org/content/ipa-chart">IPA chart <ExternalLink/></a>
      </div>
    </section>
  </article>
}
