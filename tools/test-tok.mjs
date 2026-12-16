// Quick check of the word splitter on sample sentences: node tools/test-tok.mjs
import { readFileSync } from 'node:fs';
import { makeTokenizer, tokenReadings } from '../js/ko-tok.js';
const { w, p } = JSON.parse(readFileSync(new URL('../data/lexicon.json', import.meta.url), 'utf8'));
const tk = makeTokenizer(w, p);
const S = process.argv.slice(2).length ? process.argv.slice(2) : ['저는 학생이에요.', '어제 친구하고 같이 영화를 봤어요.', '한국어를 배우고 싶어요!', '날씨가 너무 추워서 집에 있었어요.', '이 음식은 정말 맛있네요.', '모르는 사람한테 길을 물어봤어요.', '지금 어디에 가세요?', '음악을 들으면서 공부했어요.', '그런 말은 하지 마세요.', '내일 시간이 있으면 같이 갈까요?', '선생님께서 말씀하셨습니다.', '회사에서 일하는 게 힘들어요.', '서울에 살아요.', '저는 한국 음식을 좋아해요.', '이거 얼마예요?', '물 좀 주세요.', '배가 고파요.', '여기서 사진을 찍어도 돼요?', '어머니가 만든 김치가 제일 맛있어요.', '그 사람은 의사였어요.'];
for (const s of S) console.log(tokenReadings(tk.tokenize(s)).filter(t => t.pos !== 'punct').map(t => `${t.surface_form}${t.basic_form !== t.surface_form ? '(' + t.basic_form + ')' : ''}:${String(t.gloss).slice(0, 16)}`).join(' | '));
