-- 스토어 + 문의 상담 (가상 데이터)
create table if not exists store_products(id serial primary key,category text not null,name text not null,price int not null,stock int not null default 0,descr text,emoji text,active boolean default true);
create table if not exists store_faq(id serial primary key,topic text not null,question text not null,answer text not null);
create table if not exists store_orders(id bigserial primary key,user_id uuid not null,items jsonb not null,total int not null,status text default '접수',created_at timestamptz default now());
create table if not exists inquiries(id bigserial primary key,user_id uuid not null,question text not null,answer text,status text default '자동답변',created_at timestamptz default now());
alter table store_products enable row level security;alter table store_faq enable row level security;alter table store_orders enable row level security;alter table inquiries enable row level security;
create policy "p read" on store_products for select to authenticated using (true);
create policy "f read" on store_faq for select to authenticated using (true);
create policy "o own" on store_orders for select to authenticated using (auth.uid()=user_id);
create policy "o ins" on store_orders for insert to authenticated with check (auth.uid()=user_id);
create policy "i own" on inquiries for select to authenticated using (auth.uid()=user_id);
grant select on store_products,store_faq to authenticated;
grant select,insert on store_orders,inquiries to authenticated;
grant usage,select on all sequences in schema public to authenticated;
insert into store_products(category,name,price,stock,descr,emoji) values
('케이블·충전','USB-C 고속충전 케이블 1m',9900,120,'60W 고속충전, 나일론 편직, 6개월 무상 교환','🔌'),
('케이블·충전','25W 초소형 충전기',17900,80,'아이폰·갤럭시 호환, 접이식 플러그','⚡'),
('케이블·충전','맥세이프 무선충전 패드',29900,45,'아이폰 12 이상 자석 부착, 15W','🧲'),
('케이스','아이폰 투명 젤리 케이스',12900,200,'변색 방지, 카메라 보호 턱, 기종 선택 가능','📱'),
('케이스','가죽 카드 지갑 케이스',24900,60,'카드 3장 수납, 천연 소가죽','💳'),
('오디오','무선 이어폰 AirLite',39900,35,'노이즈 캔슬링, 배터리 28시간, IPX4 생활방수','🎧'),
('오디오','미니 블루투스 스피커',34900,0,'IPX6 방수, 12시간 재생 (현재 품절, 입고 예정 2주)','🔊'),
('액세서리','스마트 트래커 태그',19900,90,'분실물 위치 찾기, 배터리 1년','📍'),
('액세서리','스마트폰 거치대 (차량용)',15900,70,'송풍구 장착, 한 손 조작','🚗'),
('액세서리','화면 보호 강화유리 2매',8900,300,'9H 강도, 부착 가이드 포함','🛡️');
insert into store_faq(topic,question,answer) values
('배송','배송은 얼마나 걸리나요?','평일 오후 2시 이전 결제 건은 당일 출고, 보통 1~2일 안에 도착해요. 제주·도서산간은 1~2일 더 걸릴 수 있어요.'),
('배송','배송비는 얼마인가요?','3만 원 이상 구매 시 무료, 미만은 3,000원이에요. 제주·도서산간은 3,000원이 추가돼요.'),
('교환·환불','환불은 어떻게 하나요?','상품 수령 후 7일 이내, 미사용·포장 상태 그대로면 환불 가능해요. 단순 변심은 왕복 배송비 6,000원이 들고, 불량은 무료예요.'),
('교환·환불','불량품이 왔어요','사진과 함께 문의를 남겨 주시면 무상 교환 또는 환불해 드려요. 케이블은 6개월 무상 교환이에요.'),
('결제','어떤 결제 수단이 되나요?','카드, 계좌이체, 카카오페이, 네이버페이를 지원해요. 무통장입금은 3일 안에 입금해 주세요.'),
('결제','영수증·세금계산서가 필요해요','결제 완료 후 마이페이지에서 영수증을 출력할 수 있고, 세금계산서는 사업자등록증과 함께 문의 주세요.'),
('운영','운영시간과 고객센터는요?','평일 10:00~18:00(점심 12:30~13:30), 주말·공휴일은 휴무예요. 이 상담창은 24시간 열려 있어요.'),
('운영','오프라인 매장이 있나요?','현재는 온라인 전용 스토어예요. 방문 수령은 지원하지 않아요.'),
('AS','AS 기간은 얼마인가요?','전자제품은 구매일로부터 1년, 케이블·액세서리는 6개월 무상 AS예요. 고객 부주의 파손은 유상이에요.'),
('주문','주문 취소·배송지 변경은요?','출고 전에는 문의로 바로 취소·변경 가능해요. 출고 후에는 반품 절차로 진행돼요.'),
('재고','품절 상품은 언제 들어오나요?','상품 설명에 입고 예정일이 적혀 있어요. 재입고 알림은 문의에 상품명을 남겨 주세요.');
