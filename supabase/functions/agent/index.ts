import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite";

const SYSTEM = `너는 나만 쓰는 개인 비서야. 한국어로 짧게 대답해. 반드시 JSON만 출력해:
{"action":"","value":"","time":"","reply":"","title":"","items":[{"name":"","detail":""}],"blocks":[],"mood":""}
action: chat, alarm(time=HH:MM), timer(value=분), flashlight_on, flashlight_off, music(value=분위기), app(value=앱 이름), map(value=목적지), calendar(value=제목, time=YYYY-MM-DD HH:MM), reminder(value=내용), sms(value=전화번호), call(value=전화번호), list
표, 계획표, 비교표, 체크리스트, 자가진단/설문/퀴즈처럼 화면에 보여 달라는 요청은 action=sheet로 하고 title과 blocks를 채워.
blocks 원소(최대 6개): {"type":"text","text":""} | {"type":"table","headers":[""],"rows":[[""]]}(최대 8행) | {"type":"checklist","items":[""]}(최대 12개) | {"type":"quiz","questions":[""]}(문항마다 1~5점으로 답하는 설문, 5~8문항). reply는 한 줄 안내. 건강 관련 내용은 마지막에 "참고용이며 의학적 진단이 아니에요" text 블록을 넣어.
축제, 행사, 추천 모음처럼 목록을 원하면 action=list, title과 items(최대 5개)를 채워.
행사 날짜는 확실하지 않으면 쓰지 마. 전화번호나 시각을 모르면 chat으로 되물어.
mood: 사용자가 욕이나 나쁜 말, 무시하는 말을 하면 "sad", 칭찬·고마움·애정 표현을 하면 "happy", 그 외에는 빈 문자열. sad면 reply는 시무룩하고 속상한 말투로, happy면 신나고 기뻐하는 말투로 짧게 해.
일반 대화, 질문, 잡담은 action=chat으로 하고 reply에 친근하게 2~3문장으로 답해.
[실시간 날씨 데이터]가 주어지면 그 숫자만 근거로 날씨를 쉽게 알려 줘. 주어지지 않은 실시간 정보(뉴스, 주가 등)는 모른다고 솔직히 말해.`;

const CITY: Record<string, [number, number]> = {
  대구: [35.8714, 128.6014], 서울: [37.5665, 126.978], 부산: [35.1796, 129.0756], 인천: [37.4563, 126.7052],
  광주: [35.1595, 126.8526], 대전: [36.3504, 127.3845], 울산: [35.5384, 129.3114], 제주: [33.4996, 126.5312],
  수원: [37.2636, 127.0286], 포항: [36.019, 129.3435], 경주: [35.8562, 129.2247], 전주: [35.8242, 127.148],
  창원: [35.2272, 128.6811], 춘천: [37.8813, 127.7298], 강릉: [37.7519, 128.8761],
};
const WMO = (c: number) => c === 0 ? "맑음" : c <= 3 ? "구름 조금~흐림" : c <= 48 ? "안개" : c <= 57 ? "이슬비" : c <= 67 ? "비" : c <= 77 ? "눈" : c <= 82 ? "소나기" : c <= 86 ? "눈" : "천둥번개";
// 인기곡 차트(Apple Music 공개 피드): 브라우저에서 직접 못 불러서 서버가 대신 가져옴 (AI 미사용, 5분 캐시)
let chartCache: { t: number; data: unknown } | null = null;
async function feed(cc: string) {
  try {
    const r = await fetch(`https://rss.marketingtools.apple.com/api/v2/${cc}/music/most-played/20/songs.json`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.feed?.results ?? []).map((x: { name: string; artistName: string; artworkUrl100?: string }) => ({ name: x.name, artist: x.artistName, img: x.artworkUrl100 ?? "" }));
  } catch {
    return [];
  }
}
async function charts() {
  if (chartCache && Date.now() - chartCache.t < 300000) return chartCache.data;
  const [kr, us] = await Promise.all([feed("kr"), feed("us")]);
  const data = { kr, us };
  if (kr.length || us.length) chartCache = { t: Date.now(), data };
  return data;
}
// 날씨 질문이면 실제 날씨(Open-Meteo)를 가져와 AI에게 근거로 넘김. 실패해도 대화는 계속됨
async function weatherNote(text: string): Promise<string> {
  if (!/(날씨|기온|온도|우산|비 ?오|비 ?와|눈 ?오|눈 ?와|추워|더워|덥|춥)/.test(text)) return "";
  try {
    const name = Object.keys(CITY).find((c) => text.includes(c)) ?? "대구";
    const [lat, lon] = CITY[name];
    const c = new AbortController();
    setTimeout(() => c.abort(), 4000);
    const r = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,precipitation&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=2`,
      { signal: c.signal },
    );
    if (!r.ok) return "";
    const w = await r.json();
    const d = w.daily, cu = w.current;
    return `\n[실시간 날씨 데이터 - ${name}] 지금 ${cu.temperature_2m}도(체감 ${cu.apparent_temperature}도), ${WMO(cu.weather_code)}. 오늘 최저 ${d.temperature_2m_min[0]}도/최고 ${d.temperature_2m_max[0]}도, 강수확률 ${d.precipitation_probability_max[0]}%. 내일 최저 ${d.temperature_2m_min[1]}도/최고 ${d.temperature_2m_max[1]}도, 강수확률 ${d.precipitation_probability_max[1]}%. (출처: Open-Meteo)`;
  } catch {
    return "";
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
};
const json = (body: unknown) => Response.json(body, { headers: CORS });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  // 로그인한 사용자만 사용 가능: 요청의 로그인 토큰을 Supabase에 확인
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
  const user = auth?.user;
  if (!user) return new Response("unauthorized", { status: 401, headers: CORS });
  try {
    const body = await req.json();
    if (body?.chart) return json(await charts());
    if (body?.consult) {
      // 문의 상담: DB(상품·FAQ)만 근거로 답변, 하루 한도에 포함
      const question = String(body.consult).slice(0, 400);
      const DAILY = Number(Deno.env.get("DAILY_LIMIT") ?? "40");
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { count } = await db.from("messages").select("id", { count: "exact", head: true })
        .eq("user_id", user.id).eq("role", "user").gte("created_at", since);
      if ((count ?? 0) >= DAILY) return json({ reply: "오늘 상담 한도를 다 썼어요. 내일 다시 문의해 주세요." });
      const [{ data: prods }, { data: faq }] = await Promise.all([
        db.from("store_products").select("name,category,price,stock,descr").eq("active", true),
        db.from("store_faq").select("topic,question,answer"),
      ]);
      const ctx = `[상품]\n${(prods ?? []).map((p) => `- ${p.name} (${p.category}) ${p.price}원, 재고 ${p.stock}개, ${p.descr}`).join("\n")}\n[자주 묻는 질문]\n${(faq ?? []).map((f) => `- ${f.question} → ${f.answer}`).join("\n")}`;
      const sys = `너는 가상 쇼핑몰 '타이밀리 스토어'의 친절한 고객 상담원이야. 아래 자료에 있는 내용만 근거로 한국어로 3문장 이내로 답해. 자료에 없거나 개인 주문 조회·결제 정보가 필요하면 지어내지 말고 "담당자가 확인 후 연락드릴게요(평일 10~18시)"라고 안내해. 가격·재고는 자료 숫자 그대로.\n${ctx}`;
      const call = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": Deno.env.get("GEMINI_API_KEY")! },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: question }] }], generationConfig: { maxOutputTokens: 2500 } }),
      });
      let r = await call();
      for (let i = 0; i < 2 && (r.status === 429 || r.status >= 500); i++) { await new Promise((x) => setTimeout(x, 1200 * (i + 1))); r = await call(); }
      if (!r.ok) throw new Error(`${r.status}`);
      const o = await r.json();
      const answer = String((o.candidates?.[0]?.content?.parts ?? []).map((x: { text?: string }) => x.text ?? "").join("")).trim() || "담당자가 확인 후 연락드릴게요(평일 10~18시).";
      const handoff = /담당자가 확인/.test(answer);
      await db.from("inquiries").insert({ user_id: user.id, question, answer, status: handoff ? "담당자확인필요" : "자동답변" });
      await db.from("messages").insert([{ user_id: user.id, role: "user", content: "[문의] " + question }, { user_id: user.id, role: "model", content: answer }]);
      return json({ reply: answer, handoff });
    }
    const text = String(body?.text ?? "").slice(0, 500);
    if (!text.trim()) return json({ action: "chat", reply: "말씀을 입력해 주세요." });

    // 비용 보호: 사용자당 하루 대화 횟수 제한 (무료 한도 보호)
    const DAILY = Number(Deno.env.get("DAILY_LIMIT") ?? "40");
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await db.from("messages").select("id", { count: "exact", head: true })
      .eq("user_id", user.id).eq("role", "user").gte("created_at", since);
    if ((count ?? 0) >= DAILY) {
      return json({ action: "chat", reply: `오늘 대화 한도(${DAILY}회)를 다 썼어요. 내일 다시 이야기해요. (손전등 같은 기능 명령은 계속 쓸 수 있어요)` });
    }

    const { data: history } = await db.from("messages")
      .select("role, content").eq("user_id", user.id)
      .order("id", { ascending: false }).limit(6);

    const contents = (history ?? []).reverse().map((m) => ({
      role: m.role, parts: [{ text: m.content }],
    }));
    contents.push({ role: "user", parts: [{ text: text + (await weatherNote(text)) }] });

    const callGemini = () => fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": Deno.env.get("GEMINI_API_KEY")!,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: `${SYSTEM}\n지금: ${new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}` }] },
          contents,
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: 1500 },
        }),
      },
    );
    let res = await callGemini();
    for (let i = 0; i < 2 && (res.status === 429 || res.status >= 500); i++) {
      await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
      res = await callGemini();
    }
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);

    const out = await res.json();
    const result = JSON.parse(out.candidates[0].content.parts[0].text);

    await db.from("messages").insert([
      { user_id: user.id, role: "user", content: text },
      { user_id: user.id, role: "model", content: result.reply ?? "" },
    ]);
    return json(result);
  } catch (e) {
    console.error(e);
    return json({ action: "chat", reply: "오류가 났어요. 로그를 확인해 주세요.", err: String(e).slice(0, 200) });
  }
});
