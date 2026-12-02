import {describe,it,expect} from 'vitest';
import {judge,nextReview,candidates} from './logic';
describe('answer rules',()=>{it('accepts case and punctuation differences',()=>{expect(judge('Accomplish!', ['accomplish']).correct).toBe(true);expect(judge('A well formed sentence.', ['a well formed sentence']).correct).toBe(true)});it('does not reveal or accept an incorrect answer',()=>{expect(judge('teh word',['the word']).correct).toBe(false);expect(judge('word the',['the word']).errorType).toBe('word_order')});});
describe('review',()=>{it('grows intervals after independent success and resets after error',()=>{const first=nextReview(null,true,false);const second=nextReview(first,true,false);expect(second.intervalDays).toBeGreaterThan(first.intervalDays);expect(nextReview(second,false,false).repetitions).toBe(0)});});
describe('import',()=>{it('previews bilingual lines for confirmation',()=>{expect(candidates('accomplish — 完成\nacademic writing: 学术写作')).toHaveLength(2)});});
