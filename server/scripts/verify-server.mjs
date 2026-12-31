import { createHash, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { buildServer } from '../dist/app.js'

const blobDir=mkdtempSync(join(tmpdir(),'zhiji-verify-'))
const { app } = await buildServer({ blobDir, logger: false, sqlitePath: ':memory:' })

try {
  // 1. Health & Meta
  const health = await app.inject({ method: 'GET', url: '/api/v1/health' })
  assert.equal(health.statusCode, 200)
  assert.equal(health.json().status, 'ok')

  // 2. Register Device A (Windows) & duplicate email rejection
  const regA = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    payload: {
      email: 'linmu@zhiji.app',
      password: 'strong-password-2026',
      displayName: '林木',
      deviceId: 'dev_win_01',
      deviceName: 'Windows 台式机',
      platform: 'windows'
    }
  })
  assert.equal(regA.statusCode, 201)
  const { accessToken: tokenA, refreshToken: rtA } = regA.json()
  assert.ok(tokenA && rtA)

  const dupReg = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    payload: {
      email: 'linmu@zhiji.app',
      password: 'strong-password-2026',
      displayName: '林木',
      deviceId: 'dev_other',
      deviceName: 'Other',
      platform: 'web'
    }
  })
  assert.equal(dupReg.statusCode, 409)

  // 3. Login Device B (iOS Mobile) + wrong password check
  const badLogin = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: {
      email: 'linmu@zhiji.app',
      password: 'wrong-password',
      deviceId: 'dev_ios_02',
      deviceName: 'iPhone 16 Pro',
      platform: 'ios'
    }
  })
  assert.equal(badLogin.statusCode, 401)

  const loginB = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: {
      email: 'linmu@zhiji.app',
      password: 'strong-password-2026',
      deviceId: 'dev_ios_02',
      deviceName: 'iPhone 16 Pro',
      platform: 'ios'
    }
  })
  assert.equal(loginB.statusCode, 200)
  const { accessToken: tokenB, refreshToken: rtB } = loginB.json()

  // 4. Device A pushes a note & review -> Device B pulls incremental changes
  const pushA = await app.inject({
    method: 'POST',
    url: '/api/v1/sync/push',
    headers: { authorization: `Bearer ${tokenA}` },
    payload: {
      spaceId: 'personal',
      ops: [
        {
          opId: 'op_1',
          entityType: 'note',
          entityId: 'note-1',
          op: 'upsert',
          baseVersion: 0,
          payload: { title: '电脑端初稿', content: '第一版内容' }
        },
        {
          opId: 'op_2',
          entityType: 'review',
          entityId: 'rev-1',
          op: 'upsert',
          baseVersion: 0,
          payload: { title: '周度复盘', score: 5 }
        }
      ]
    }
  })
  assert.equal(pushA.statusCode, 200)
  const pushARes = pushA.json()
  assert.equal(pushARes.accepted.length, 2)
  assert.equal(pushARes.conflicts.length, 0)

  const pullB = await app.inject({
    method: 'GET',
    url: '/api/v1/sync/pull?spaceId=personal&since=0&limit=50',
    headers: { authorization: `Bearer ${tokenB}` }
  })
  assert.equal(pullB.statusCode, 200)
  const pullBRes = pullB.json()
  assert.equal(pullBRes.changes.length, 2)
  assert.equal(pullBRes.hasMore, false)

  // 5. Optimistic-lock conflict detection (Device A updates v1->v2, Device B pushes stale baseVersion=1)
  const pushA2 = await app.inject({
    method: 'POST',
    url: '/api/v1/sync/push',
    headers: { authorization: `Bearer ${tokenA}` },
    payload: {
      spaceId: 'personal',
      ops: [
        {
          opId: 'op_3',
          entityType: 'note',
          entityId: 'note-1',
          op: 'upsert',
          baseVersion: 1,
          payload: { title: '电脑端修改版', content: '桌面补充内容' }
        }
      ]
    }
  })
  assert.equal(pushA2.json().accepted.length, 1)
  assert.equal(pushA2.json().accepted[0].newVersion, 2)

  const pushBConflict = await app.inject({
    method: 'POST',
    url: '/api/v1/sync/push',
    headers: { authorization: `Bearer ${tokenB}` },
    payload: {
      spaceId: 'personal',
      ops: [
        {
          opId: 'op_4',
          entityType: 'note',
          entityId: 'note-1',
          op: 'upsert',
          baseVersion: 1, // stale!
          payload: { title: '手机端离线版', content: '通勤补充内容' }
        }
      ]
    }
  })
  const conflictRes = pushBConflict.json()
  assert.equal(conflictRes.accepted.length, 0)
  assert.equal(conflictRes.conflicts.length, 1)
  assert.equal(conflictRes.conflicts[0].remoteVersion, 2)
  assert.equal(conflictRes.conflicts[0].remotePayload.title, '电脑端修改版')

  // 6. Soft-delete review & verify tombstone propagates via pull
  const softDel = await app.inject({
    method: 'POST',
    url: '/api/v1/sync/push',
    headers: { authorization: `Bearer ${tokenA}` },
    payload: {
      spaceId: 'personal',
      ops: [
        {
          opId: 'op_5',
          entityType: 'review',
          entityId: 'rev-1',
          op: 'soft_delete',
          baseVersion: 1,
          payload: { deletedBy: 'dev_win_01' }
        }
      ]
    }
  })
  assert.equal(softDel.json().accepted.length, 1)
  const pullDelta = await app.inject({
    method: 'GET',
    url: `/api/v1/sync/pull?spaceId=personal&since=${pullBRes.nextSeq}`,
    headers: { authorization: `Bearer ${tokenB}` }
  })
  assert.equal(pullDelta.json().changes.length, 2) // op_3 + op_5
  assert.equal(pullDelta.json().changes[1].op, 'soft_delete')

  // A paused timer has one recipient, even if an acknowledgement or the offer response is lost.
  const request=(token,url,payload)=>app.inject({
    method:payload?'POST':'GET',url,headers:{authorization:'Bearer '+token},payload
  })
  const path='/api/v1/timer-transfer'
  const id=randomUUID()
  const timer={activeTaskText:'核对访谈',activeTaskId:null,mode:'stopwatch',targetMinutes:10,sessionStartedAt:5000,
    running:false,paused:true,segmentStartedAt:null,pauseStartedAt:10000,accumulatedSec:5,segments:[{start:5000,end:10000}]}
  const offer={id,action:'offer',timer}
  const poll=async token=>(await request(token,'/api/v1/sync/pull?spaceId=local')).json().transfer
  assert.equal((await request(tokenA,path,{...offer,timer:{...timer,running:true}})).statusCode,400)
  assert.equal((await request(tokenA,path,offer)).statusCode,200)
  assert.equal((await request(tokenA,path,{...offer,id:randomUUID()})).statusCode,409)
  assert.equal((await poll(tokenB)).seconds,5)
  const other=(await app.inject({method:'POST',url:'/api/v1/auth/register',payload:{
    email:'other@example.test',password:'another-password',displayName:'其他账号',deviceId:'dev_other_03',deviceName:'其他电脑',platform:'web'
  }})).json().accessToken
  assert.ok(other)
  assert.equal(await poll(other),null)
  const claim={id,action:'claim'}
  assert.equal((await request(other,path,claim)).statusCode,409)
  const devices=[tokenA,tokenB]
  const attempts=await Promise.all(devices.map(t=>request(t,path,claim)))
  assert.deepEqual(attempts.map(r=>r.statusCode).sort(),[200,409])
  const won=attempts.findIndex(r=>r.statusCode===200)
  assert.deepEqual((await request(devices[won],path,claim)).json().timer,timer)
  const ack={id,action:'ack'}
  assert.equal((await request(devices[1-won],path,ack)).statusCode,409)
  for (let i=0;i<2;i++) assert.equal((await request(devices[won],path,ack)).statusCode,200)
  assert.equal((await request(tokenA,path,offer)).statusCode,200)
  assert.equal(await poll(tokenB),null)
  assert.equal((await request(tokenA,path,claim)).statusCode,409)

  // A partial upload must not be downloadable. Resume from the last completed chunk and verify bytes.
  const chunk=4*1024*1024
  const contents=Buffer.concat([Buffer.alloc(chunk,13),Buffer.from('声音记录')])
  const sha=createHash('sha256').update(contents).digest('hex')
  const root='/api/v1/originals'
  const get=root+'/'+sha
  const upload=(offset,data)=>request(tokenA,root,{sha,offset,size:contents.length,data:data.toString('base64'),name:'录音.wav',mime:'audio/wav'})
  assert.deepEqual((await upload(0,contents.subarray(0,chunk))).json(),{ready:false,size:chunk})
  assert.deepEqual((await request(tokenB,get)).json(),{ready:false,size:chunk})
  assert.equal((await request(tokenB,get+'?offset=0')).statusCode,404)
  assert.equal((await upload(chunk,Buffer.alloc(contents.length-chunk))).statusCode,422)
  assert.equal((await request(tokenA,get)).json().size,0)
  await upload(0,contents.subarray(0,chunk))
  assert.deepEqual((await upload(chunk,contents.subarray(chunk))).json(),{ready:true,size:contents.length})
  assert.equal((await request(other,get+'?offset=0')).statusCode,404)
  for (const offset of [0,chunk]) {
    const bytes=(await request(tokenB,get+'?offset='+offset)).rawPayload
    assert.ok(bytes.equals(contents.subarray(offset,offset+chunk)))
  }

  // 7. Refresh token rotation & remote device revocation
  const refA = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/refresh',
    payload: { deviceId: 'dev_win_01', refreshToken: rtA }
  })
  assert.equal(refA.statusCode, 200)
  assert.notEqual(refA.json().refreshToken, rtA)

  const revokeB = await app.inject({
    method: 'DELETE',
    url: '/api/v1/devices/dev_ios_02',
    headers: { authorization: `Bearer ${refA.json().accessToken}` }
  })
  assert.equal(revokeB.statusCode, 200)

  // Revoked device B is immediately rejected from refresh & sync
  const refB = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/refresh',
    payload: { deviceId: 'dev_ios_02', refreshToken: rtB }
  })
  assert.equal(refB.statusCode, 401)

  const syncB = await app.inject({
    method: 'GET',
    url: '/api/v1/sync/pull?spaceId=personal&since=0',
    headers: { authorization: `Bearer ${tokenB}` }
  })
  assert.equal(syncB.statusCode, 401)

  // 8. Attachment SHA-256 upload, dedup & authenticated download
  const sampleText = '知己附件原件测试内容 2026'
  const b64 = Buffer.from(sampleText, 'utf8').toString('base64')
  const up1 = await app.inject({
    method: 'POST',
    url: '/api/v1/attachments/upload',
    headers: { authorization: `Bearer ${refA.json().accessToken}` },
    payload: { fileName: '观测笔记.txt', mimeType: 'text/plain;charset=utf-8', dataBase64: b64 }
  })
  assert.equal(up1.statusCode, 201)
  assert.equal(up1.json().deduplicated, false)

  const up2 = await app.inject({
    method: 'POST',
    url: '/api/v1/attachments/upload',
    headers: { authorization: `Bearer ${refA.json().accessToken}` },
    payload: { fileName: '观测笔记副本.txt', mimeType: 'text/plain;charset=utf-8', dataBase64: b64 }
  })
  assert.equal(up2.statusCode, 200)
  assert.equal(up2.json().deduplicated, true)
  assert.equal(up2.json().id, up1.json().id)

  const dl = await app.inject({
    method: 'GET',
    url: `/api/v1/attachments/${up1.json().id}`,
    headers: { authorization: `Bearer ${refA.json().accessToken}` }
  })
  assert.equal(dl.statusCode, 200)
  assert.equal(dl.body, sampleText)

  console.log('ALL BACKEND SERVER INTEGRATION TESTS PASSED (10/10 suites)')
} finally {
  await app.close()
  rmSync(blobDir,{recursive:true,force:true})
}
