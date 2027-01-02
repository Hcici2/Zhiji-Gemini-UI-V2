import assert from 'node:assert/strict'
import { fieldBase, reconcile } from '../src/services/sync/fieldMerge.ts'

const row={id:'n',title:'访谈',body:'原文',excerpt:'原文',category:'采集',archiveDate:'2027-01-01',
  updatedAt:'2027-01-01 10:00',createdAt:'2027-01-01 10:00',attachmentIds:['sound'],linkedNoteIds:[],
  versions:[],tags:[],pinned:false}
const prior=fieldBase('note',row)
const change=(a,b)=>reconcile('note',prior,{...row,...a},{...row,...b})
const match=change({title:'采访',versions:[{id:'1',savedAt:row.updatedAt}]},
  {body:'对话摘录',excerpt:'对话摘录',versions:[{id:'2',savedAt:row.updatedAt}]})
assert.equal(match.title,'采访')
assert.equal(match.body,'对话摘录')
assert.equal(match.wordCount,6)
assert.equal(match.excerpt,'对话摘录')
assert.equal(match.versions.length,2)
assert(!JSON.stringify(prior).includes('访谈'))
assert.equal(change({body:'甲'},{body:'乙'}),undefined)
assert.equal(change({title:'甲',custom:'未知'},{pinned:true}),undefined)
assert.equal(change({attachmentIds:[]},{marks:[{fileId:'sound'}]}),undefined)
assert.equal(change({attachmentIds:[]},{attachmentIds:['sound','b']}),undefined)
assert.deepEqual(change({attachmentIds:['sound','a']},{attachmentIds:['sound','b']}).attachmentIds,['sound','b','a'])
assert.equal(reconcile('note',undefined,row,{...row,pinned:true}),undefined)
assert.equal(reconcile('note',prior,row,null),undefined)
assert.equal(reconcile('note',prior,null,row),undefined)
const file={id:'f',linkedNoteIds:['n'],checksum:'original'}
const links=(a,b)=>reconcile('attachment',fieldBase('attachment',file),{...file,...a},{...file,...b})
assert.deepEqual(links({linkedNoteIds:['n','a']},{linkedNoteIds:['n','b']}).linkedNoteIds,['n','b','a'])
assert.equal(links({linkedNoteIds:[]},{linkedNoteIds:['n','b']}),undefined)
assert.equal(links({checksum:'different'},{linkedNoteIds:['n','b']}),undefined)

const project={noteIds:['note'],records:{note:{at:1,kind:'资料'}},todoIds:[]}
const base=fieldBase('note',{...row,project})
const merge=(a,b)=>reconcile('note',base,{...row,project:{...project,...a}},{...row,project:{...project,...b}})
const add=id=>({noteIds:[id,'note'],records:{...project.records,[id]:{at:2,kind:'想法'}}})
const merged=merge(add('a'),add('b')).project
assert.deepEqual(merged.noteIds,['a','b','note'])
assert.deepEqual(Object.keys(merged.records).sort(),['a','b','note'])
assert.deepEqual(merge({todoIds:['aa'],planLinks:{aa:4}},{todoIds:['bb'],planLinks:{bb:9}}).project.planLinks,{aa:4,bb:9})
assert.equal(merge({closures:[{at:4,summary:'已结束'}]},add('c')),undefined)
assert.equal(merge({folders:[{id:'d',name:'资料夹'}]},add('c')),undefined)
assert.equal(merge({noteIds:[],records:{}},add('d')),undefined)
assert.equal(merge({...add('a'),records:{...add('a').records,note:{at:8,kind:'决定'}}},add('b')),undefined)
assert.equal(merge({next:{text:'甲'}},{next:{text:'乙'}}),undefined)
assert.equal(merge({next:{text:'甲'}},add('b')).project.next.text,'甲')
console.log('Offline note, project, membership, file links and conflict guards OK')
