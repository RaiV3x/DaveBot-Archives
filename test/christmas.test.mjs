import test from 'node:test';
import assert from 'node:assert/strict';
import {isChristmas} from '../src/christmas.js';

test('December 20 through 28, China time, including New Year rollover',()=>{
  for(const year of [2026,2027]){
    const start=Date.UTC(year,11,19,16), end=Date.UTC(year,11,28,16);
    assert.deepEqual([start-1,start,end-1,end,Date.UTC(year,0,1)].map(isChristmas),[false,true,true,false,false]);
  }
});
