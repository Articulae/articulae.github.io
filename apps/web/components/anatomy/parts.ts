export const anatomy={
  nose:['Nasal cavity','A passage behind your nose. Air travels through here for M, N and NG.'],
  palate:['Hard palate','The bony roof of your mouth. The front of the tongue rises towards it for Y and EE.'],
  ridge:['Alveolar ridge','Feel the small bump just behind your top teeth with your tongue. This is where T, D and N usually touch.'],
  velum:['Soft palate','This flexible part of the roof lifts to close the passage to the nose. It lowers for nasal sounds. The small hanging end is the uvula.'],
  throat:['Pharynx','The space behind your tongue. Changing its shape changes how vowels sound.'],
  lips:['Lips','Bring them together to stop air for P and B, or round them for OO.'],
  teeth:['Front teeth','The incisors guide air for TH and touch the lower lip for F and V.'],
  tongue:['Tongue','The tip, blade, body and back can move separately. Their changing shape redirects air and shapes vowels.'],
  tip:['Tongue tip','The flexible front edge of your tongue. It moves from the ridge towards the teeth for TH.'],
  folds:['Vocal folds','Two small folds inside the larynx can vibrate as air passes them. This vibration gives voiced sounds their buzz.'],
  jaw:['Lower jaw','Opening the jaw creates room for the tongue. Notice how it drops from EE to AH.'],
  air:['Airflow','Blue paths show the direction of breath. A stop holds the air briefly before releasing it.']
} as const
export type Part=keyof typeof anatomy
