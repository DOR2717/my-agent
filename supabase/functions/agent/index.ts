import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite";

const SYSTEM = `너는 나만 쓰는 개인 비서야. 한국어로 짧게 대답해. 반드시 JSON만 출력해:
{"action":"","value":"","time":"","reply":"","title":"","items":[{"name":"","detail":""}]}
action: chat, alarm(time=HH:MM), timer(value=분), flashlight_on, flashlight_off, music(value=분위기), app(value=앱 이름), map(value=목적지), calendar(value=제목, time=YYYY-MM-DD HH:MM), reminder(value=내용), sms(value=전화번호), call(value=전화번호), list
축제, 행사, 추천 모음처럼 목록을 원하면 action=list, title과 items(최대 5개)를 채워.
행사 날짜는 확실하지 않으면 쓰지 마. 전화번호나 시각을 모르면 chat으로 되물어.`;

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
    const text = String(body?.text ?? "").slice(0, 500);
    if (!text.trim()) return json({ action: "chat", reply: "말씀을 입력해 주세요." });

    const { data: history } = await db.from("messages")
      .select("role, content").eq("user_id", user.id)
      .order("id", { ascending: false }).limit(6);

    const contents = (history ?? []).reverse().map((m) => ({
      role: m.role, parts: [{ text: m.content }],
    }));
    contents.push({ role: "user", parts: [{ text }] });

    const res = await fetch(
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
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    );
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
    return json({ action: "chat", reply: "오류가 났어요. 로그를 확인해 주세요." });
  }
});
