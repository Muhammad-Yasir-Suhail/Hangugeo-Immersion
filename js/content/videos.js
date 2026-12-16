// Korean video library, played through YouTube's embedded player. Nothing is downloaded or re-hosted.
// Instead of a fixed list of video IDs, every genre is a set of YouTube searches that the library reads
// live (see genreFeed in yt.js), so it always shows current, available videos. Learners can add their
// own favourite videos and channels from the library ("Add a video").
// [genre id, English name, emoji]
export const GENRES = [['drama', 'Dramas', '🎭'], ['cartoon', 'Cartoons & animation', '🐧'], ['variety', 'Variety shows (예능)', '📺'], ['travel', 'Travel & vlogs', '🧳'], ['music', 'K-pop & songs', '🎵'], ['learner', 'For learners', '🌱']];
export const LEVELS = [['easy', 'Easy', 1], ['medium', 'Medium', 2], ['hard', 'Hard', 3]];

// Hand-picked videos: [youtube id, genre, level, minutes, channel, title, English description, captions]
// Empty by default — the library is built from the live searches below plus the videos you add.
const V = [];
export const VIDEOS = V.map(([id, genre, level, min, channel, title, en, cc]) => ({ id, genre, level, min, channel, title, en, cc }));

// Official channels you trust: [channel id, name, genre, level]. Added from the app ("Follow channel")
// are kept in your own data; this built-in list starts empty so no unverified IDs are shipped.
export const CHANNELS = [].map(([id, name, genre, level]) => ({ id, name, genre, level }));

// Live searches per genre and level (titles with Hangul only).
export const GENRE_QUERIES = {
  drama: { easy: ['웹드라마 짧은 한국어', '어린이 드라마 한국어'], medium: ['드라마 1화 공식', '웹드라마 1화', '로맨스 드라마 1화'], hard: ['사극 1화 공식', '스릴러 드라마 1화', '드라마 풀버전 공식'] },
  cartoon: { easy: ['뽀로로 1화', '핑크퐁 동요', '타요 1화'], medium: ['한국 애니메이션 1화', '안녕 자두야 1화', '신비아파트 1화'], hard: ['한국 애니메이션 영화', '웹툰 애니메이션'] },
  variety: { easy: ['길거리 인터뷰 한국어'], medium: ['예능 하이라이트 공식', '런닝맨 레전드', '유퀴즈 하이라이트'], hard: ['토크쇼 풀버전', '알쓸신잡', '100분 토론'] },
  travel: { easy: ['쉬운 한국어 브이로그'], medium: ['일상 브이로그', '서울 브이로그', '한국 여행 브이로그'], hard: ['다큐멘터리 한국', 'EBS 다큐프라임'] },
  music: { easy: ['동요 한국어', '발라드 가사'], medium: ['K-pop MV 공식', '가사 영상 한국어', '아이유 MV'], hard: ['힙합 MV 한국', '국악 퓨전'] },
  learner: { easy: ['easy korean comprehensible input beginner', '쉬운 한국어 듣기 초급', 'korean story for beginners'], medium: ['Talk To Me In Korean', 'korean listening practice intermediate', '한국어 듣기 중급'], hard: ['한국어 듣기 고급', '세바시 강연'] },
};
export const thumb = id => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
