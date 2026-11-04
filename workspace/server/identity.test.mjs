import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIdentityVerifier } from './identity.mjs';

test('identity requires a remotely verified bearer session', async () => {
  assert.throws(() => createIdentityVerifier(), /not configured/);
  const verify = createIdentityVerifier({client:{auth:{getUser:async (token) => token === 'valid' ? {data:{user:{id:'user-1',email:'member@example.test',email_confirmed_at:'2026-11-04'}},error:null} : {data:{user:null},error:{message:'invalid'}}}}});
  await assert.rejects(verify(undefined), /Authentication required/);
  await assert.rejects(verify('Bearer forged'), /Invalid session/);
  assert.deepEqual(await verify('Bearer valid'), {userId:'user-1',email:'member@example.test'});
  const offline = createIdentityVerifier({client:{auth:{getUser:async()=>{throw new Error('network')}}}});
  await assert.rejects(offline('Bearer valid'), /verification unavailable/);
});

test('unconfirmed email cannot be used for membership binding',async()=>{
 const verify=createIdentityVerifier({client:{auth:{getUser:async()=>({data:{user:{id:'u',email:'owner@example.test',user_metadata:{role:'owner'}}},error:null})}}});
 await assert.rejects(verify('Bearer token'),/Email verification required/);
});
