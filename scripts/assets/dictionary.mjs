// Run from the repository root with Node.js 22+ to refresh the pinned lexicon.
import { writeFile } from 'node:fs/promises'
const origin = 'https://raw.githubusercontent.com/cmusphinx/cmudict/74790861f652b15e4ac49015a90074ad62a27690/'
const dest = 'apps/web/public/'
const load = async (name) => {
  const res = await fetch(origin + name)
  if (!res.ok) throw new Error(name)
  return res.text()
}
const dict = Object.create(null)
for(const row of (await load('cmudict.dict')).split('\n')){
  const entry = /^([a-z]+(?:'[a-z]+)*)(?:\(\d+\))? (.+)/.exec(row)
  if (!entry) continue
  const [,word,phones] = entry
  ;(dict[word] ??= []).push(phones.split(' #')[0].trim())
}
const records = Object.fromEntries(Object.entries(dict).map(([w,alts])=>[w,alts.join('|')]))
await writeFile(dest+'licenses/CMUdict.txt',await load('LICENSE'))
await writeFile(dest+'cmu.json', JSON.stringify(records))
console.log(Object.keys(records).length,'entries')
