# 나의 에이전트

## 1. 화면 올리기 (GitHub Pages)
1. 저장소에 이 폴더의 내용을 올립니다. index.html은 맨 바깥에 둡니다.
2. Settings > Pages > Deploy from a branch > main, /(root) > Save
3. 1~2분 뒤 `https://계정이름.github.io/저장소이름/` 으로 접속

## 2. 로그인 / 회원가입 (Supabase Auth)
- 이메일 + 비밀번호(6자 이상)로 가입·로그인합니다.
- 빠른 테스트: Supabase > Authentication > Sign In / Providers > Email 에서 "Confirm email"을 끄면 가입 즉시 로그인됩니다. 켜 두면 메일 인증 후 로그인해야 합니다.
- index.html 안의 주소와 publishable 키는 공개되어도 되는 값입니다. (비밀 키는 절대 넣지 않기)

## 3. 서버 (Supabase)
1. Edge Functions에 agent 함수 배포: supabase/functions/agent/index.ts (Verify JWT는 끔, 로그인 확인은 코드 안에서 함)
2. Secrets에 GEMINI_API_KEY 입력 (코드나 GitHub에 적지 않기). APP_KEY는 이제 필요 없음
3. messages 테이블은 supabase/schema.sql 참고

## 4. 아이폰 단축어 "비서실행"
1. 단축어 입력에서 사전 가져오기
2. action, value, time 값 꺼내기
3. action별 "만약"으로 연결: alarm, timer, flashlight_on, flashlight_off, music, app, calendar, reminder

아직 아이폰 실제 테스트는 하지 않았습니다.
