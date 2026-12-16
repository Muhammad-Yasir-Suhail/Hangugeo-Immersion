// The course path. Three kinds of lessons:
//  • talk  — short phrase lessons ("Start talking"): learn → say it → use it in a conversation
//  • scene — the 14 real-life situations (content in scenes.js), same lesson flow
//  • pics  — picture vocabulary from photos of Korea: picture choice → say it → swipe review
// Photos are English-Wikipedia article titles; js/photos.js fetches each article's free-licence lead photo.
// Phrase fields: j = Korean, r = romanization (optional, made automatically when missing), e = English, u = Urdu,
// s = part the learner already knows (shown dark on the "Say it" screen; the rest is what they say), p = photo.
import { SCENES } from './scenes.js';
import { romanize } from '../hangul.js';

const TALK = [
  { id: 'hello', title: 'Say hello and thank you', jp: '안녕하세요', photo: 'Gyeongbokgung',
    intro: 'The words you will use every single day.',
    phrases: [
      { j: '안녕하세요!', e: 'Hello!', u: 'ہیلو، آداب۔' },
      { j: '안녕!', e: 'Hi! (to friends and children)', u: 'ہائے! (دوستوں سے)' },
      { j: '감사합니다!', e: 'Thank you! (formal)', u: 'آپ کا بہت شکریہ!' },
      { j: '고마워요.', e: 'Thanks. (polite, friendly)', u: 'شکریہ۔' },
      { j: '괜찮아요.', e: "It's OK. / You're welcome.", u: 'کوئی بات نہیں۔' },
      { j: '안녕히 가세요!', e: 'Goodbye! (to someone leaving)', u: 'خدا حافظ! (جانے والے سے)', s: '안녕히' },
      { j: '안녕히 계세요!', e: 'Goodbye! (when you leave)', u: 'خدا حافظ! (جب آپ جا رہے ہوں)', s: '안녕히' },
    ],
    tip: { text: 'There are two goodbyes. Say 가세요 ("go well") to the person leaving and 계세요 ("stay well") to the person staying:', ex: '안녕히 계세요!', en: 'Goodbye! (you are the one leaving)' },
    tasks: [['Say hello politely', '안녕하세요'], ['Thank them', '감사합니다']],
    dialogue: [
      ['A', '안녕하세요!', 'Hello!'],
      ['B', '안녕하세요!', 'Hello!', 'Say hello back'],
      ['A', '이거 선물이에요.', 'This is a present.'],
      ['B', '감사합니다!', 'Thank you!', 'Thank them'],
      ['A', '아니에요. 안녕히 계세요!', 'Not at all. Goodbye!'],
      ['B', '안녕히 가세요!', 'Goodbye!', 'Say goodbye (they are leaving)'],
    ], partner: 'Neighbour' },
  { id: 'introduce', title: 'Introduce yourself', jp: '자기소개', photo: 'Bukchon Hanok Village',
    intro: 'Your name, where you are from, and what you do.',
    phrases: [
      { j: '처음 뵙겠습니다.', e: 'Nice to meet you. (first meeting, formal)', u: 'آپ سے پہلی بار مل کر خوشی ہوئی۔' },
      { j: '저는 알리예요.', e: "I'm Ali.", u: 'میں علی ہوں۔', s: '저는' },
      { j: '파키스탄 사람이에요.', e: "I'm Pakistani.", u: 'میں پاکستانی ہوں۔', s: '파키스탄' },
      { j: '저는 학생이에요.', e: "I'm a student.", u: 'میں طالب علم ہوں۔', s: '저는' },
      { j: '이름이 뭐예요?', e: "What's your name?", u: 'آپ کا نام کیا ہے؟', s: '이름이' },
      { j: '만나서 반가워요.', e: 'Nice to meet you.', u: 'آپ سے مل کر خوشی ہوئی۔', s: '만나서' },
      { j: '잘 부탁드립니다.', e: 'I look forward to getting to know you.', u: 'امید ہے آپ کا تعاون رہے گا۔' },
    ],
    tip: { text: 'After a name ending in a vowel say 예요; after a consonant say 이에요:', ex: '저는 민준이에요.', en: "I'm Minjun." },
    tasks: [['Say your name', '저는'], ['Say where you are from', '사람이에요']],
    dialogue: [
      ['A', '안녕하세요. 저는 김지은이에요.', "Hello. I'm Kim Jieun."],
      ['B', '안녕하세요. 저는 알리예요.', "Hello. I'm Ali.", 'Say your name'],
      ['A', '어느 나라 사람이에요?', 'Which country are you from?'],
      ['B', '파키스탄 사람이에요.', "I'm Pakistani.", 'Say where you are from'],
      ['A', '만나서 반가워요!', 'Nice to meet you!'],
      ['B', '저도 반가워요.', 'Nice to meet you too.', 'Say it back'],
    ], partner: 'Classmate' },
  { id: 'understand', title: "When you don't understand", jp: '잘 모르겠어요', photo: 'Insadong',
    intro: 'Ask people to slow down, repeat, or explain a word.',
    phrases: [
      { j: '알겠어요.', e: 'I understand. / Got it.', u: 'میں سمجھ گیا۔' },
      { j: '잘 모르겠어요.', e: "I'm not sure. / I don't understand.", u: 'مجھے سمجھ نہیں آیا۔' },
      { j: '다시 한번 말해 주세요.', e: 'Please say it once more.', u: 'براہ کرم دوبارہ کہیں۔', s: '다시' },
      { j: '천천히 말해 주세요.', e: 'Please speak slowly.', u: 'براہ کرم آہستہ بولیں۔', s: '천천히' },
      { j: '이거 한국어로 뭐예요?', e: 'What is this in Korean?', u: 'اسے کوریائی میں کیا کہتے ہیں؟', s: '이거' },
      { j: '영어 할 줄 아세요?', e: 'Do you speak English?', u: 'کیا آپ انگریزی بولتے ہیں؟' },
    ],
    tip: { text: 'To ask what a word means, put it before 이/가 무슨 뜻이에요:', ex: '"싸다"가 무슨 뜻이에요?', en: 'What does "ssada" mean?' },
    tasks: [['Ask them to say it again', '다시'], ['Say that you understood', '알겠어요']],
    dialogue: [
      ['A', '여기에 성함을 써 주세요.', 'Please write your name here.'],
      ['B', '죄송해요, 다시 한번 말해 주세요.', 'Sorry, please say it once more.', 'Ask them to say it again'],
      ['A', '여기에 이름을 쓰세요.', 'Write your name here.'],
      ['B', '아, 알겠어요.', 'Ah, I understand.', 'Say you understand'],
    ], partner: 'Receptionist', mine: { pattern: '무슨 뜻이에요', en: 'Use …이/가 무슨 뜻이에요? to ask what a word means.' } },
  { id: 'numbers', title: 'Numbers and money', jp: '얼마예요?', photo: 'South Korean won',
    intro: 'Count, ask prices and pay at a market stall.',
    phrases: [
      { j: '하나, 둘, 셋, 넷, 다섯.', e: 'One, two, three, four, five. (native numbers)', u: 'ایک، دو، تین، چار، پانچ۔' },
      { j: '일, 이, 삼, 사, 오.', e: 'One, two, three, four, five. (Sino-Korean numbers)', u: 'ایک، دو، تین، چار، پانچ۔' },
      { j: '이거 얼마예요?', e: 'How much is this?', u: 'یہ کتنے کا ہے؟', s: '이거' },
      { j: '만 원이에요.', e: "It's ten thousand won.", u: 'دس ہزار وون۔' },
      { j: '너무 비싸요!', e: "That's too expensive!", u: 'بہت مہنگا ہے!' },
      { j: '두 개 주세요.', e: 'Two, please.', u: 'مجھے دو دیجیے۔', s: '두 개' },
      { j: '좀 깎아 주세요.', e: 'Please give me a discount.', u: 'تھوڑی رعایت کر دیں۔', s: '좀' },
    ],
    tip: { text: 'Counting things uses native numbers (하나 → 한 개, 둘 → 두 개); prices use Sino-Korean numbers (오천 원):', ex: '사과 세 개에 오천 원이에요.', en: 'Three apples for five thousand won.' },
    tasks: [['Ask how much it is', '얼마예요'], ['Say how many you want', '주세요']],
    dialogue: [
      ['A', '어서 오세요! 뭐 드릴까요?', 'Welcome! What can I get you?'],
      ['B', '이거 얼마예요?', 'How much is this?', 'Ask the price'],
      ['A', '한 개에 이천 원이에요.', "It's two thousand won each."],
      ['B', '두 개 주세요.', 'Two, please.', 'Say you want two'],
      ['A', '네, 사천 원이에요.', "OK, that's four thousand won."],
    ], partner: 'Fruit seller' },
  { id: 'family', title: 'Talking about family', jp: '우리 가족', photo: 'Seollal',
    intro: 'Say who is in your family and ask about theirs.',
    phrases: [
      { j: '가족이 몇 명이에요?', e: 'How many people are in your family?', u: 'آپ کے گھر میں کتنے افراد ہیں؟' },
      { j: '우리 가족은 다섯 명이에요.', e: 'There are five people in my family.', u: 'ہمارے گھر میں پانچ افراد ہیں۔', s: '우리 가족은' },
      { j: '아버지, 어머니, 형, 여동생, 그리고 저예요.', e: 'Father, mother, older brother, younger sister and me.', u: 'ابو، امی، بڑا بھائی، چھوٹی بہن اور میں۔' },
      { j: '누나가 한 명 있어요.', e: 'I have an older sister. (said by a man)', u: 'میری ایک بڑی بہن ہے۔', s: '누나가' },
      { j: '결혼했어요?', e: 'Are you married?', u: 'کیا آپ شادی شدہ ہیں؟' },
      { j: '아이가 두 명 있어요.', e: 'I have two children.', u: 'میرے دو بچے ہیں۔', s: '아이가' },
    ],
    tip: { text: 'Older siblings depend on who is speaking: a man says 형 (brother) and 누나 (sister); a woman says 오빠 and 언니. Koreans say 우리 ("our") for family:', ex: '우리 엄마는 선생님이에요.', en: 'My mum is a teacher.' },
    tasks: [['Say how many people are in your family', '명이에요'], ['Say who you have', '있어요']],
    dialogue: [
      ['A', '가족이 몇 명이에요?', 'How many people are in your family?'],
      ['B', '다섯 명이에요.', 'Five.', 'Say how many'],
      ['A', '형제가 있어요?', 'Do you have brothers and sisters?'],
      ['B', '네, 형하고 여동생이 있어요.', 'Yes, I have an older brother and a younger sister.', 'Say who you have'],
      ['A', '와, 좋겠어요!', 'Wow, that must be nice!'],
    ], partner: 'Classmate' },
  { id: 'table', title: 'At the table', jp: '잘 먹겠습니다', photo: 'Banchan',
    intro: 'Before, during and after a meal with friends.',
    phrases: [
      { j: '배고파요.', e: "I'm hungry.", u: 'مجھے بھوک لگی ہے۔' },
      { j: '잘 먹겠습니다!', e: 'Thank you for the food! (before eating)', u: 'کھانے کا شکریہ! (کھانے سے پہلے)' },
      { j: '정말 맛있어요!', e: "It's really delicious!", u: 'بہت مزیدار ہے!', s: '정말' },
      { j: '배불러요.', e: "I'm full.", u: 'میرا پیٹ بھر گیا۔' },
      { j: '매운 거 못 먹어요.', e: "I can't eat spicy food.", u: 'میں تیز مرچ والا نہیں کھا سکتا۔', s: '매운 거' },
      { j: '잘 먹었습니다!', e: 'Thank you for the meal! (after eating)', u: 'کھانے کا شکریہ! (کھانے کے بعد)' },
    ],
    tip: { text: 'Wait for the oldest person to start eating, and say 잘 먹겠습니다 before your first bite:', ex: '할머니, 잘 먹겠습니다!', en: 'Grandma, thank you for the food!' },
    tasks: [['Say it is delicious', '맛있어요'], ["Say you're full", '배불러요'], ['Thank them for the meal', '잘 먹었습니다']],
    dialogue: [
      ['A', '많이 드세요!', 'Eat a lot!'],
      ['B', '잘 먹겠습니다! 와, 정말 맛있어요!', "Thank you! Wow, it's really delicious!", 'Say it is delicious'],
      ['A', '더 드세요.', 'Have some more.'],
      ['B', '배불러요. 잘 먹었습니다!', "I'm full. Thank you for the meal!", "Say you're full and thank them"],
    ], partner: "Friend's mother" },
];

// Picture vocabulary: [Korean, romanization, romanization, English, Urdu, photo]
const P = (w, e, u, ph) => { const r = romanize(w); return [w, r, r, e, u, ph]; };
const PICS = [
  { id: 'food', title: "Food you'll want to order", jp: '음식', photo: 'Bibimbap', words: [
    P('비빔밥', 'mixed rice bowl', 'سبزیوں والے ملے جلے چاول', 'Bibimbap'),
    P('김치', 'kimchi', 'کمچی (خمیری سبزی)', 'Kimchi'),
    P('불고기', 'marinated grilled beef', 'بھنا ہوا مصالحے دار گوشت', 'Bulgogi'),
    P('떡볶이', 'spicy rice cakes', 'مرچ والے چاول کے کیک', 'Tteok-bokki'),
    P('김밥', 'seaweed rice roll', 'سمندری گھاس میں لپٹے چاول', 'Gimbap'),
    P('냉면', 'cold noodles', 'ٹھنڈے نوڈلز', 'Naengmyeon'),
    P('잡채', 'glass noodles', 'شیشے جیسے نوڈلز', 'Japchae'),
    P('삼계탕', 'chicken ginseng soup', 'جن سینگ والا مرغی کا سوپ', 'Samgye-tang'),
    P('호떡', 'sweet pancake', 'میٹھا پین کیک', 'Hotteok'),
    P('빙수', 'shaved ice dessert', 'برف کا میٹھا', 'Bingsu') ] },
  { id: 'town', title: 'Around town', jp: '도시', photo: 'Myeong-dong', words: [
    P('시장', 'market', 'بازار', 'Gwangjang Market'),
    P('궁', 'palace', 'محل', 'Gyeongbokgung'),
    P('절', 'Buddhist temple', 'بدھ مندر', 'Bulguksa'),
    P('편의점', 'convenience store', 'جنرل اسٹور', 'Convenience store'),
    P('카페', 'café', 'کیفے', 'Coffeehouse'),
    P('노래방', 'karaoke room', 'کاراؤکے کمرہ', 'Noraebang'),
    P('찜질방', 'bathhouse', 'حمام', 'Jjimjilbang'),
    P('타워', 'tower', 'مینار', 'N Seoul Tower'),
    P('은행', 'bank', 'بینک', 'Bank'),
    P('병원', 'hospital', 'ہسپتال', 'Hospital') ] },
  { id: 'transport', title: 'Getting around', jp: '교통', photo: 'Korea Train Express', words: [
    P('지하철', 'subway', 'میٹرو', 'Seoul Metropolitan Subway'),
    P('기차', 'train', 'ٹرین', 'Korea Train Express'),
    P('버스', 'bus', 'بس', 'Bus'),
    P('택시', 'taxi', 'ٹیکسی', 'Taxi'),
    P('자전거', 'bicycle', 'سائیکل', 'Bicycle'),
    P('공항', 'airport', 'ہوائی اڈہ', 'Incheon International Airport'),
    P('배', 'boat', 'کشتی', 'Ferry'),
    P('다리', 'bridge', 'پل', 'Banpo Bridge') ] },
  { id: 'house', title: 'In a Korean home', jp: '집', photo: 'Hanok', words: [
    P('한옥', 'traditional house', 'روایتی کوریائی گھر', 'Hanok'),
    P('젓가락', 'chopsticks', 'کھانے کی تیلیاں', 'Chopsticks'),
    P('숟가락', 'spoon', 'چمچ', 'Spoon'),
    P('그릇', 'bowl', 'پیالہ', 'Bowl'),
    P('밥솥', 'rice cooker', 'چاول پکانے کی مشین', 'Rice cooker'),
    P('온돌', 'floor heating', 'فرش کی حرارت', 'Ondol'),
    P('한복', 'traditional clothes', 'روایتی لباس', 'Hanbok'),
    P('부채', 'fan', 'پنکھا', 'Hand fan') ] },
  { id: 'nature', title: 'Nature and animals', jp: '자연', photo: 'Jeju Island', words: [
    P('산', 'mountain', 'پہاڑ', 'Bukhansan'),
    P('바다', 'sea', 'سمندر', 'Haeundae Beach'),
    P('섬', 'island', 'جزیرہ', 'Jeju Island'),
    P('강', 'river', 'دریا', 'Han River (Korea)'),
    P('벚꽃', 'cherry blossom', 'چیری کے پھول', 'Cherry blossom'),
    P('단풍', 'autumn leaves', 'خزاں کے پتے', 'Autumn leaf color'),
    P('호랑이', 'tiger', 'شیر (ٹائیگر)', 'Siberian tiger'),
    P('까치', 'magpie', 'میگپائی پرندہ', 'Oriental magpie'),
    P('고양이', 'cat', 'بلی', 'Cat'),
    P('강아지', 'puppy', 'کتے کا بچہ', 'Puppy') ] },
  { id: 'culture', title: 'Festivals and culture', jp: '문화', photo: 'Chuseok', words: [
    P('설날', 'Lunar New Year', 'قمری نیا سال', 'Seollal'),
    P('추석', 'harvest festival', 'فصل کا تہوار', 'Chuseok'),
    P('송편', 'half-moon rice cake', 'آدھے چاند جیسا میٹھا', 'Songpyeon'),
    P('태권도', 'taekwondo', 'تائیکوانڈو', 'Taekwondo'),
    P('한글', 'the Korean alphabet', 'کوریائی حروفِ تہجی', 'Hangul'),
    P('윷놀이', 'yut board game', 'یوت کا کھیل', 'Yunnori'),
    P('부채춤', 'fan dance', 'پنکھا رقص', 'Buchaechum'),
    P('사물놀이', 'percussion music', 'ڈھول کی موسیقی', 'Samul nori'),
    P('김장', 'kimchi making', 'کمچی بنانا', 'Gimjang'),
    P('탈춤', 'mask dance', 'نقاب رقص', 'Talchum') ] },
];

// scene photos (shown on the situation tiles and lesson headers)
export const SCENE_PHOTO = { greetings: 'Gyeongbokgung', intro: 'Bukchon Hanok Village', cafe: 'Coffeehouse', restaurant: 'Korean barbecue', market: 'Gwangjang Market', shopping: 'Myeong-dong',
  directions: 'Gwanghwamun Square', train: 'Korea Train Express', hotel: 'Hotel', doctor: 'Hospital', plans: 'Lotte World', work: 'Gangnam District',
  phone: 'Mobile phone', smalltalk: 'Cheonggyecheon' };
export const SCENE_TAGS = { greetings: 'daily', intro: 'daily', cafe: 'food', restaurant: 'food', market: 'shopping', shopping: 'shopping', directions: 'travel',
  train: 'travel', hotel: 'travel', doctor: 'daily', plans: 'daily', work: 'work', phone: 'work', smalltalk: 'daily' };

const sceneLesson = s => ({ id: s.id, kind: 'scene', title: s.title, jp: s.jp, photo: SCENE_PHOTO[s.id], intro: s.intro, level: s.level, emoji: s.emoji,
  phrases: s.phrases.map(([j, e, u]) => ({ j, e, u })),
  dialogue: s.dialogue.map(([w, j, e]) => [w, j, e, w === 'B' ? e : '']),
  tasks: [], partner: s.partner, role: s.role });
const picLesson = p => ({ id: 'pic-' + p.id, kind: 'pics', title: p.title, jp: p.jp, photo: p.photo, intro: `${p.words.length} words with photos from Korea.`,
  phrases: p.words.map(([j, k, r, e, u, ph]) => ({ j, k, r, e, u, p: ph })) });

export const SECTIONS = [
  { id: 's1', title: 'Start talking', sub: 'Your first conversations', lessons: TALK.map(l => ({ ...l, kind: 'talk' })) },
  { id: 's2', title: 'Words around you', sub: 'Picture vocabulary from Korea', lessons: PICS.map(picLesson) },
  { id: 's3', title: 'Out and about', sub: 'Real-life situations', lessons: SCENES.map(sceneLesson) },
];
export const ALL_LESSONS = SECTIONS.flatMap(s => s.lessons.map(l => ({ ...l, section: s.id })));
export const lessonById = id => ALL_LESSONS.find(l => l.id === id);
export const PICTURE_WORDS = PICS.flatMap(p => p.words.map(([j, k, r, e, u, ph]) => ({ j, k, r, e, u, p: ph, set: p.id })));
