import { poseFor, retroflex, type ArticulationPose, type Manner, type Place } from './pose'

export type Focus = 'tongue' | 'lips' | 'air' | 'voice' | 'jaw'
export interface Step { part: Focus; text: string }
export interface Sound {
  ipa:string
  slug:string
  name:string
  examples:string[]
  spelling:string
  locale:'en-US'
  manner:Manner
  place:Place
  voiced:boolean
  pose:ArticulationPose
  alternatives: {name:string;pose:ArticulationPose}[]
  phases: string[]
  glideTo?:string
  confusions:string[]
  steps:Step[]
  exercise:string
  note:string
  source:string
  review:'Needs phonetic review'
}

const sounds: Sound[]=[]
const glides:Record<string,string>={eɪ:'ɪ',aɪ:'ɪ',ɔɪ:'ɪ',aʊ:'ʊ',oʊ:'ʊ'}
const voicedText = 'Use your voice. Feel a gentle buzz in your throat.'
const quietText = 'Keep your voice off. Your throat should stay still.'
function add(ipa:string,slug:string,name:string,example:string,spelling:string,manner:Manner,place:Place,voiced:boolean,confusions:string,tongue:string,lips:string,air:string,exercise:string,note:string,voice?:string){
  const pose=poseFor(ipa,place,manner,voiced)
  const stop=manner==='Plosives', vowel=manner==='Vowels'||manner==='Diphthongs'
  const first:Step={part:'tongue',text:tongue}
  const second:Step={part:'lips',text:lips}
  const leadLips=place==='bilabial'||place==='labiodental'||ipa==='w'
  sounds.push({
    ipa,slug,name,examples:example.split(' '),spelling,locale:'en-US',manner,place,voiced,pose,
    alternatives:['ɹ','ɝ','ɚ'].includes(ipa)?[{name:'Curled tip',pose:{...pose,...retroflex}}]:[],
    phases:['Prepare',stop?'Close':'Approach',glides[ipa]?'Glide':manner==='Affricates'?'Friction':'Hold','Release'],
    glideTo:glides[ipa],confusions:confusions.split(' '),
    steps:[...(leadLips?[second,first]:[first,second]),{part:'air',text:air},{part:'voice',text:voice??(voiced?voicedText:quietText)}],
    exercise,note,source:vowel?'Essentials of Linguistics §3.5, CMUdict':'Essentials of Linguistics §3.4, Seeing Speech, CMUdict',
    review:'Needs phonetic review'
  })
}
const stop='Plosives',fric='Fricatives',nasal='Nasals',aff='Affricates',approx='Approximants',vow='Vowels',dip='Diphthongs'
const loose='Keep your lips relaxed and slightly apart.'
const low='Rest the tongue tip behind your lower teeth.'
const steady='Let air flow freely through your mouth.'
const nose='Let air flow out through your nose. Try humming.'
const ridge='Touch the ridge just behind your upper teeth with your tongue tip.'
const back='Lift the back of your tongue to seal against the soft palate.'
const spread='Spread your lips gently, as if starting a smile.'
const seal='Close both lips, then release them together.'
const breath='Hold the air briefly, then release a small puff.'
const stopNote='A word-final stop may have little or no audible release.'
const buzz='Start your voice around the release. Keep the puff small.'
const dental='Rest the tip of your tongue lightly between your front teeth.'
const dentalLip='Relax your lips. Keep your teeth slightly apart.'
const airy='Let air flow steadily over your tongue and out between your teeth.'
const hiss='Bring the blade of your tongue close to the ridge behind your upper teeth.'
const groove='Guide a narrow stream of air down the middle of your tongue.'
const teeth='Rest your upper teeth lightly on your lower lip.'
const sh='Lift the blade of your tongue just behind the ridge, leaving a narrow gap.'
const pout='Round your lips a little and bring them forward.'
const round='Round your lips and bring them forward.'
const rNote='A bunched tongue or a gently curled tip can both make an American R. Avoid firm contact with the roof.'
add('p','p','P sound','pen open cap','p',stop,'bilabial',false,'b',low,seal,breath,'Pop a soft P in “pen”, then try “spin” with a smaller puff.',stopNote)
add('b','b','B sound','bat rabbit cab','b',stop,'bilabial',true,'p v',low,seal,'Build light pressure, then open without a strong puff.','Alternate “bat” and “pat” with a hand in front of your lips.',stopNote,buzz)
add('t','t','T sound','ten attack cat','t',stop,'alveolar',false,'d θ',ridge,loose,breath,'Say “ten”, then “stem”. Notice the smaller puff after S.','Many US speakers tap the tongue briefly for T in “water”.')
add('d','d','D sound','day idea red','d',stop,'alveolar',true,'t ð',ridge,loose,'Stop the air briefly, then lower the tip.','Move from “day” to “today” without pushing your jaw forward.','D can sound like a quick tap between vowels in American English.',buzz)
add('k','k','K sound','key pocket back','k',stop,'velar',false,'ɡ t',back,loose,breath,'Alternate “key” and “car”. Feel the contact move a little farther back.','The contact shifts forward before front vowels like the one in “key”.')
add('ɡ','g','Hard G','go again bag','g',stop,'velar',true,'k d',back,loose,'Hold the air for a moment, then drop the back of your tongue.','Say “go” and “ago” with a short, light release.',stopNote,buzz)
add('f','f','F sound','fan coffee leaf','f',fric,'labiodental',false,'v θ',low,teeth,'Let air brush through the gap at your lower lip.','Hold the F in “fan”, then slide into the vowel.','Use a light touch. Biting down will block the airflow.')
add('v','v','V sound','vest seven leave','v',fric,'labiodental',true,'w f',low,teeth,'Keep a steady stream of air against your lower lip.','Hold V for a moment, then say “vest” and “west”.','Notice the little vibration at your lip where teeth meet skin.')
add('θ','voiceless-th','Voiceless TH','think author teeth','th',fric,'dental',false,'s f t ð',dental,dentalLip,airy,'Stretch the TH, then add the rest of “think”. Try “I think so.”','The tongue can also sit just behind the upper teeth. A light touch leaves room for air.','Keep your voice off. You should feel no vibration in your throat.')
add('ð','voiced-th','Voiced TH','this mother breathe','th',fric,'dental',true,'d z θ',dental,dentalLip,airy,'Hold TH in “this”, then repeat “this and that”.','Compare “teeth” with “teethe”. The voice can start before the following vowel.')
add('s','s','S sound','sink messy bus','s',fric,'alveolar',false,'θ ʃ z',hiss,spread,groove,'Sustain a thin hiss, then say “sink” and “sip”.','The tip may point up or down. Keep the narrow channel clear.')
add('z','z','Z sound','zip easy buzz','z',fric,'alveolar',true,'s ʒ',hiss,spread,groove,'Switch between a hiss and a buzz. Finish with “zip”.','The end of a word may have less buzz than the beginning.')
add('ʃ','sh','SH sound','ship washing fish','sh',fric,'postalveolar',false,'s tʃ ʒ',sh,pout,'Keep a soft, wide stream of air moving.','Start with “shh”, then add “ip” to make “ship”.','A slightly longer space in front of the tongue makes a lower hiss than S.')
add('ʒ','zh','ZH sound','vision measure beige','s',fric,'postalveolar',true,'ʃ z dʒ',sh,pout,'Let a soft hiss and your voice flow together.','Stretch the middle of “vision”, then try “measure”.','Listen for the same sound in the middle of “pleasure”.')
add('h','h','H sound','hat ahead behind','h',fric,'glottal',false,'f', 'Prepare your tongue for the vowel that comes next.','Shape your lips for the next vowel.','Breathe out gently through your open throat.','Breathe onto your palm as you begin “hat”.','H changes shape with the following vowel. It rarely ends a word in English.')
add('tʃ','ch','CH sound','cheap teacher match','ch',aff,'postalveolar',false,'ʃ dʒ','Close the tongue blade against the roof just behind the ridge.',pout,'Stop the air, then release it into a short SH sound.','Start with “cheap”, then drop the brief closure to make “sheep”.','The closure and hiss form a single coordinated sound.')
add('dʒ','j','J sound','jam magic bridge','j',aff,'postalveolar',true,'tʃ ʒ','Press the blade of your tongue just behind the ridge, then ease it away.',pout,'Release the closure slowly into a short buzzing hiss.','Try “jam”, then “magic”. Keep the two parts close together.','The G in “magic” makes this sound too.')
add('m','m','M sound','moon lemon room','m',nasal,'bilabial',true,'n b',low,'Bring your lips together gently and keep them closed.',nose,'Hum with closed lips, then open slowly into “moon”.','Feel the vibration just under your nose.')
add('n','n','N sound','no funny sun','n',nasal,'alveolar',true,'ŋ m',ridge,loose,nose,'Hold the last sound in “sun”, then move into “no”.','The tongue keeps the mouth channel closed while your nose stays open.')
add('ŋ','ng','NG sound','sing singer long','ng',nasal,'velar',true,'n ɡ',back,loose,nose,'Stretch the end of “sing”. Stop the hum without adding a G.','This sound normally occurs after a vowel in English. Compare “singer” with “finger”.')
add('l','l','L sound','light yellow pool','l','Lateral approximants','alveolar',true,'ɹ n',ridge,loose,'Let air escape around one or both sides of your tongue.','Start with “light”, then hold the last sound in “pool”.','Many speakers raise the back of the tongue for a darker L at the end of a syllable.')
add('ɹ','english-r','English R','right carry car','r',approx,'postalveolar',true,'l w','Bunch the middle of your tongue up and back. Leave a small gap above it.',pout,'Keep air moving through the centre without friction.','Glide from the R into “right”. Switch between “right” and “light”.',rNote)
add('j','y','Y sound','yes beyond music','y',approx,'palatal',true,'dʒ i','Raise the front of your tongue near the hard palate.',spread,'Glide quickly into the next vowel with no hiss.','Start with EE and glide straight into “yes”.','In IPA, the letter j represents the first sound in “yes”.')
add('w','w','W sound','west away sweet','w',approx,'labial-velar',true,'v ɹ','Raise the back of your tongue close to the soft palate.',round,'Release the rounding as air glides into the vowel.','Make a small circle with your lips, then say “west”.','Keep your upper teeth clear of your lower lip.')
add('i','long-ee','Long EE','sheep green see','ee',vow,'front',true,'ɪ j','Raise the front of your tongue high, keeping the tip low.',spread,steady,'Hold the middle of “sheep”, then say “she sees me”.','The vowel quality matters as much as its length.')
add('ɪ','short-i','Short I','ship little sit','i',vow,'front',true,'i ɛ','Raise the front of your tongue, a little lower and farther back than EE.','Keep your lips relaxed, with a small opening.',steady,'Relax from “sheep” into “ship”. Let the vowel stay short.','Keep the tongue relaxed. Simply shortening EE may keep the same vowel quality.')
add('ɛ','short-e','Short E','bet ready red','e',vow,'front',true,'æ ɪ','Lift the front of your tongue about halfway, with the tip behind your lower teeth.',spread,steady,'Say “bet” and “bat”. Let the jaw rise slightly for “bet”.','Some dictionaries use /e/ for this sound.')
add('æ','short-a','Short A','bat apple cat','a',vow,'front',true,'ɛ ɑ','Keep your tongue forward and low. Let your jaw drop.','Open your lips with the corners slightly apart.',steady,'Start with “bet”. Open your jaw wider to say “bat”.','This vowel often changes before nasal sounds, as in “man”.')
add('ɑ','open-ah','Open AH','hot father spa','o',vow,'back',true,'ɔ æ','Lower the back of your tongue and open your jaw wide.','Let your lips stay open and unrounded.',steady,'Say “hot” slowly, then try “father”.','Many US accents use the same vowel in “cot” and “caught”.')
add('ɔ','aw','AW sound','law water thought','aw',vow,'back',true,'ɑ oʊ','Hold the back of your tongue low, a little higher than AH.','Round your lips gently with a wide opening.',steady,'Try holding the vowel in “law” without gliding.','For many American speakers this vowel merges with the one in “cot”.')
add('ʊ','short-oo','Short OO','full good book','u',vow,'back',true,'u ʌ','Lift the back of your tongue, leaving a relaxed gap above.','Use a soft, loose oval with your lips.',steady,'Move from “fool” to “full”. Release some of the lip rounding.','Listen for a relaxed vowel in “put” and “foot”.')
add('u','long-oo','Long OO','fool blue food','oo',vow,'back',true,'ʊ w','Lift your tongue high towards the back of your mouth.',round,steady,'Glide into the vowel in “blue”, then sustain “food”.','This vowel can start more centrally in many American accents.')
add('ʌ','short-u','Short U','cup lucky sun','u',vow,'central',true,'ɑ ə','Keep the middle of your tongue low and relaxed.','Let your lips open naturally.',steady,'Stress the first vowel of “lucky”, then say “cup”.','Many speakers use a similar tongue position to schwa in a stressed syllable.')
add('ə','schwa','Schwa','about sofa banana','a',vow,'central',true,'ʌ ɪ','Let the tongue rest in the middle of your mouth.','Leave your jaw and lips loose and slightly open.',steady,'Say “about”. Make the first vowel light and quick.','Schwa is a common unstressed vowel. Its exact quality varies with context.')
add('ɝ','stressed-er','Stressed ER','bird person turn','ir',vow,'rhotic',true,'ɚ ɹ','Bunch your tongue up in the middle. Keep the tip away from the roof.',pout,'Let your voice flow continuously through the centre.','Hold the vowel in “bird”, then try “turn”.',rNote)
add('ɚ','unstressed-er','Unstressed ER','teacher butter colour','er',vow,'rhotic',true,'ɝ ə','Raise the middle of your tongue gently into a relaxed R shape.',loose,steady,'Say “teacher”. Keep the final syllable light.',rNote)
add('eɪ','long-a','Long A','day paper rain','ay',dip,'front',true,'ɛ aɪ','Move the front of your tongue from mid height towards a higher I.','Narrow a slight smile as your jaw rises.',steady,'Say “day” slowly. Feel one smooth glide.','Some speakers make only a small change in height.')
add('aɪ','long-i','Long I','time island sky','i',dip,'central',true,'eɪ ɔɪ','Start low with your jaw open. Glide up and forward towards a short I.','Move from an open mouth to a gentle smile.',steady,'Say “time” in slow motion, then try “my sky”.','The starting position may be higher before voiceless consonants.')
add('ɔɪ','oi','OY sound','boy noisy choice','oy',dip,'back',true,'aɪ ɔ','Start with the back of your tongue low. Slide up towards the front.','Move from rounded lips to a slight smile.',steady,'Round the start of “boy” and relax the end.','Keep both parts within the same syllable.')
add('aʊ','ow','OW sound','mouth flower now','ou',dip,'central',true,'oʊ aɪ','Start low. Raise the back of your tongue as your jaw closes.','Start open, then round your lips.',steady,'Try “now”. Feel your lips round at the end.','The starting point varies considerably between regions.')
add('oʊ','long-o','Long O','go open home','o',dip,'back',true,'aʊ ɔ','Start with the back of your tongue at mid height, then lift it.','Start rounded and narrow the opening.',steady,'Say “go” and “home” slowly with one smooth movement.','The starting vowel may be more central for some speakers.')

export const inventory:ReadonlyArray<Sound>=sounds
export const byIPA = new Map(sounds.map(s=>[s.ipa,s]))
export const soundFor=(ipa:string)=>{const sound=byIPA.get(ipa);if(!sound)throw new Error('Unsupported sound '+ipa);return sound}
export const bySlug=(slug:string)=>sounds.find(s=>s.slug===slug)
export const groups:Manner[]=['Vowels','Diphthongs','Plosives','Fricatives','Affricates','Nasals','Approximants','Lateral approximants']
export const focusNames: Record<Focus,string>={tongue:'Tongue',lips:'Lips',air:'Airflow',voice:'Voice',jaw:'Jaw'}

// These studio demonstrations include a brief releasing vowel. A voiceless
// closure, for instance, would otherwise be heard mostly as silence.
export const hasCarrier=(ipa:string)=>['p','b','t','d','k','ɡ','tʃ','dʒ','h','w','j'].includes(ipa)
export const carrierNote='Listen for the first sound. A short “uh” helps you hear its release.'
