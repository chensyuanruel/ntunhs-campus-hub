'use client';

import { useState, useEffect } from 'react';

type BuildingInfo = {
  num: number;
  code: string;
  name: string;
  label: string;
  pinX: number;
  pinY: number;
  isTeaching?: boolean;
  desc: string;
  shape:
    | { kind: 'rect'; x: number; y: number; w: number; h: number; rotate?: number; rx?: number }
    | { kind: 'path'; d: string };
};

// 北護校本部 1~19 號建築輪廓與配置
const CAMPUS_BUILDINGS: BuildingInfo[] = [
  {
    num: 1,
    code: 'B',
    name: '親仁樓',
    label: '1 (B)',
    pinX: 78,
    pinY: 26.5,
    isTeaching: true,
    desc: '位於振興街側近正門的 L 型教學大樓，為護理及健康照護系所主要教室。',
    shape: {
      kind: 'path',
      d: 'M 70.5 27.5 L 81.5 23.3 L 85.2 31.3 L 81.8 32.9 L 79.4 27.9 L 72.1 30.8 Z',
    },
  },
  {
    num: 2,
    code: 'P1',
    name: '汽車停車場',
    label: '2',
    pinX: 86.2,
    pinY: 33.3,
    isTeaching: false,
    desc: '振興街側教職員與來賓汽車停放區。',
    shape: { kind: 'rect', x: 84.5, y: 32.1, w: 3.6, h: 2.2 },
  },
  {
    num: 3,
    code: 'P2',
    name: '機車停車場',
    label: '3',
    pinX: 88.2,
    pinY: 43,
    isTeaching: false,
    desc: '振興街與正門入口側學生機車停車場。',
    shape: {
      kind: 'path',
      d: 'M 85 40.7 L 90.2 38.9 L 91.8 43.7 L 86.6 45.5 Z M 84.2 48.7 L 91.5 46.1 L 92.2 47.7 L 84.9 50.3 Z',
    },
  },
  {
    num: 4,
    code: 'A',
    name: '行政大樓',
    label: '4',
    pinX: 71.5,
    pinY: 40.5,
    isTeaching: true,
    desc: '教務處、學務處、總務處與行政辦公中心。',
    shape: { kind: 'rect', x: 68.5, y: 36.3, w: 6.4, h: 7.5, rotate: -20, rx: 0.8 },
  },
  {
    num: 5,
    code: 'G',
    name: '教學大樓',
    label: '5 (G)',
    pinX: 63.5,
    pinY: 33.5,
    isTeaching: true,
    desc: '校本部共同科目、通識課程與大型階梯教室大樓。',
    shape: { kind: 'rect', x: 57.5, y: 31.3, w: 12.2, h: 4.5, rotate: -20, rx: 0.7 },
  },
  {
    num: 6,
    code: 'S',
    name: '科技大樓',
    label: '6 (S)',
    pinX: 69.5,
    pinY: 51.5,
    isTeaching: true,
    desc: '資訊管理系、健康事業管理系與電腦實驗室所在地。',
    shape: { kind: 'rect', x: 62.5, y: 49.5, w: 14.2, h: 4.2, rotate: -20, rx: 0.7 },
  },
  {
    num: 7,
    code: 'L',
    name: '圖書館',
    label: '7 (L)',
    pinX: 60.5,
    pinY: 46,
    isTeaching: true,
    desc: '校本部圖書資訊中心、自習閱覽室與館藏檢索區。',
    shape: {
      kind: 'path',
      d: 'M 62.2 40.3 L 65.4 49.3 L 60.5 51 A 5.2 5.2 0 0 1 57.4 42 Z',
    },
  },
  {
    num: 8,
    code: 'F',
    name: '學思樓',
    label: '8 (F)',
    pinX: 50.2,
    pinY: 29,
    isTeaching: true,
    desc: '靠近後門入口與田徑場北側，設有多間專業與多媒體教室。',
    shape: { kind: 'rect', x: 45.2, y: 26.1, w: 10.2, h: 6.2, rotate: 9, rx: 0.8 },
  },
  {
    num: 9,
    code: 'FIELD',
    name: '田徑場',
    label: '9',
    pinX: 49.5,
    pinY: 47,
    isTeaching: false,
    desc: '戶外標準田徑跑道與中央綠茵運動場。',
    shape: {
      kind: 'path',
      d: 'M 46.4 36.3 A 4.2 4.2 0 0 1 54.6 37 L 53.2 56 A 4.2 4.2 0 0 1 45 55.3 Z',
    },
  },
  {
    num: 10,
    code: 'COURT',
    name: '籃球場',
    label: '10',
    pinX: 56.8,
    pinY: 56,
    isTeaching: false,
    desc: '戶外籃球與排球場地。',
    shape: { kind: 'rect', x: 54.2, y: 53, w: 5.2, h: 6, rotate: 5, rx: 0.7 },
  },
  {
    num: 11,
    code: 'GYM',
    name: '體育館',
    label: '11',
    pinX: 38.5,
    pinY: 30.5,
    isTeaching: false,
    desc: '室內綜合體育館、羽球場與體育室。',
    shape: {
      kind: 'path',
      d: 'M 35.4 30.7 A 3.6 3.2 0 0 1 42.4 31.3 L 42.1 34.1 L 35.1 33.5 Z',
    },
  },
  {
    num: 12,
    code: 'ML',
    name: '明倫館',
    label: '12',
    pinX: 38.2,
    pinY: 38.3,
    isTeaching: false,
    desc: '大型集會禮堂與藝文展演活動場地。',
    shape: { kind: 'rect', x: 34.7, y: 35.9, w: 7, h: 4.8, rotate: 6, rx: 0.6 },
  },
  {
    num: 13,
    code: 'D1',
    name: '學生宿舍-蕙質樓',
    label: '13',
    pinX: 37.5,
    pinY: 45,
    isTeaching: false,
    desc: '校內學生住宿區（蕙質樓）。',
    shape: { kind: 'rect', x: 33.8, y: 43.5, w: 7.5, h: 3.1, rotate: 6, rx: 0.5 },
  },
  {
    num: 14,
    code: 'D2',
    name: '學生宿舍-蘭心樓',
    label: '14',
    pinX: 36.8,
    pinY: 53.7,
    isTeaching: false,
    desc: '校內學生住宿區（蘭心樓）。',
    shape: { kind: 'rect', x: 33.1, y: 52.1, w: 7.5, h: 3.2, rotate: 6, rx: 0.5 },
  },
  {
    num: 15,
    code: 'D3',
    name: '學生宿舍-爾雅樓',
    label: '15',
    pinX: 31.2,
    pinY: 34.7,
    isTeaching: false,
    desc: '校內學生住宿區（爾雅樓）。',
    shape: { kind: 'rect', x: 28.4, y: 32.9, w: 5.6, h: 3.5, rotate: 6, rx: 0.5 },
  },
  {
    num: 16,
    code: 'POOL',
    name: '游泳池',
    label: '16',
    pinX: 27.8,
    pinY: 43,
    isTeaching: false,
    desc: '校內溫水游泳池與水上運動設施。',
    shape: { kind: 'rect', x: 24.4, y: 39, w: 6.8, h: 7.8, rotate: 6, rx: 0.7 },
  },
  {
    num: 17,
    code: 'I',
    name: '樂育樓',
    label: '17 (I)',
    pinX: 27.5,
    pinY: 52.7,
    isTeaching: true,
    desc: '靠近石牌路二段130巷側，設有專業教室與實驗室。',
    shape: { kind: 'rect', x: 24.4, y: 49.7, w: 6.2, h: 6, rotate: 6, rx: 0.7 },
  },
  {
    num: 18,
    code: 'CAFE',
    name: '餐廳',
    label: '18',
    pinX: 35.2,
    pinY: 49.1,
    isTeaching: false,
    desc: '校內學生餐廳與便利餐飲區。',
    shape: { kind: 'rect', x: 33.3, y: 47.5, w: 3.8, h: 3.1, rotate: 6, rx: 0.4 },
  },
  {
    num: 19,
    code: 'GARDEN',
    name: '癒花園',
    label: '19',
    pinX: 68.5,
    pinY: 58,
    isTeaching: false,
    desc: '正門入口旁景觀休憩綠帶園區。',
    shape: {
      kind: 'path',
      d: 'M 60.5 59.7 L 77.2 53.3 L 78.3 56.1 L 63.2 62 Z',
    },
  },
];

function parseRoomLocation(roomRaw: string, campusRaw: string) {
  const room = (roomRaw || '').trim().toUpperCase();
  const campus = (campusRaw || '').trim();
  const isChengDistrict = campus.includes('城區');

  const match = room.match(/^([A-Z])\s*(\d)(\d{2})?/);
  if (match && !isChengDistrict) {
    const letter = match[1];
    const floor = Number(match[2]);
    const building = CAMPUS_BUILDINGS.find((b) => b.code === letter);
    if (building) {
      return {
        matched: true,
        isChengDistrict: false,
        building,
        floor,
        roomCode: room,
        summary: `${building.num} 號・${building.name}（${building.code} 棟） ${floor} 樓 · ${room} 教室`,
      };
    }
  }

  return {
    matched: false,
    isChengDistrict,
    building: CAMPUS_BUILDINGS.find((b) => b.code === 'F')!,
    floor: null as number | null,
    roomCode: room || '未指定教室',
    summary: isChengDistrict
      ? `城區部校區 · ${room || '未指定教室'}`
      : `${campus || '校本部'} · ${room || '未指定教室'}`,
  };
}

export function CourseRoomTrigger({
  courseName,
  campus,
  room,
  timeLabel,
}: {
  courseName: string;
  departmentName?: string;
  teachers?: string;
  campus: string;
  room: string;
  timeLabel: string;
}) {
  const [modalMode, setModalMode] = useState<'none' | 'map' | 'books'>('none');
  const parsed = parseRoomLocation(room, campus);
  const [activeBuildingNum, setActiveBuildingNum] = useState(parsed.building.num);
  const [zoom, setZoom] = useState(1);
  const [showCallout, setShowCallout] = useState(true);

  useEffect(() => {
    if (modalMode === 'none') return;
    if (modalMode === 'map') {
      setActiveBuildingNum(parsed.building.num);
      setZoom(1);
      setShowCallout(true);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalMode('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalMode, parsed.building.num]);

  const activeBuilding =
    CAMPUS_BUILDINGS.find((b) => b.num === activeBuildingNum) ?? parsed.building;
  const libraryUrl = `https://library.ntunhs.edu.tw/`;

  return (
    <>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.7rem',
          margin: '0.55rem 0',
        }}
      >
        <span style={{ fontSize: '1.12rem', color: '#0f172a' }}>
          {timeLabel} · {campus}／
        </span>

        {/* 按鍵 1：教室位置與校園平面圖 */}
        <button
          type="button"
          onClick={() => setModalMode('map')}
          title="點擊查看教室大樓位置與校園平面圖"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.42rem',
            padding: '0.42rem 0.92rem',
            borderRadius: '0.55rem',
            backgroundColor: '#ecfdf5',
            border: '1.5px solid #10b981',
            color: '#065f46',
            fontWeight: 700,
            fontSize: '1.08rem',
            cursor: 'pointer',
          }}
        >
          <span>📍 {room || '查看教室'}</span>
          <span style={{ fontSize: '0.94rem', fontWeight: 600, color: '#047857' }}>
            （校園地圖）
          </span>
        </button>

        {/* 按鍵 2：圖書館館藏查詢 */}
        <button
          type="button"
          onClick={() => setModalMode('books')}
          title="點擊開啟北護圖書館館藏查詢入口"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.42rem',
            padding: '0.42rem 0.92rem',
            borderRadius: '0.55rem',
            backgroundColor: '#eff6ff',
            border: '1.5px solid #3b82f6',
            color: '#1e40af',
            fontWeight: 700,
            fontSize: '1.08rem',
            cursor: 'pointer',
          }}
        >
          <span>📖 館藏查詢</span>
        </button>
      </div>

      {/* 彈窗 1：北護校本部互動平面圖 */}
      {modalMode === 'map' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-map-only-title"
          onClick={() => setModalMode('none')}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            overflowY: 'auto',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '1060px',
              maxHeight: '94vh',
              overflowY: 'auto',
              backgroundColor: '#ffffff',
              borderRadius: '1.1rem',
              boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.32)',
              border: '1px solid #e2e8f0',
              padding: '1.65rem 1.9rem',
            }}
          >
            {/* 頂部標題列 */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '1rem',
                paddingBottom: '1rem',
                borderBottom: '1px solid #e2e8f0',
                marginBottom: '1.2rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      width: '5px',
                      height: '1.5rem',
                      backgroundColor: '#1d6f68',
                      borderRadius: '3px',
                    }}
                  />
                  <h2 id="course-map-only-title" style={{ margin: 0, fontSize: '1.58rem', fontWeight: 800, color: '#0f172a' }}>
                    校園地圖｜{parsed.summary}
                  </h2>
                </div>
                <p style={{ margin: '0.35rem 0 0 0.9rem', fontSize: '1.05rem', color: '#64748b' }}>
                  國立臺北護理健康大學校本部（點擊地圖大樓或下方建築按鈕可切換檢視）
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalMode('none')}
                aria-label="關閉視窗"
                style={{
                  padding: '0.45rem 0.88rem',
                  borderRadius: '0.55rem',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc',
                  fontSize: '1.08rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  color: '#475569',
                }}
              >
                ✕ 關閉
              </button>
            </div>

            {/* 主地圖視窗容器 */}
            <div
              style={{
                position: 'relative',
                borderRadius: '0.95rem',
                overflow: 'hidden',
                border: '1px solid #d8e1dc',
                backgroundColor: '#edf1ee',
                height: '560px',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {/* 左上角指北針 N（點擊可重置縮放） */}
              <button
                type="button"
                onClick={() => setZoom(1)}
                title="點擊重置地圖縮放比例"
                style={{
                  position: 'absolute',
                  top: '1rem',
                  left: '1rem',
                  zIndex: 10,
                  width: '2.5rem',
                  height: '3rem',
                  borderRadius: '0.55rem',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                  color: '#334155',
                  lineHeight: 1.15,
                  cursor: 'pointer',
                }}
              >
                <span>N</span>
                <span style={{ color: '#1d6f68', fontSize: '1rem' }}>▲</span>
              </button>

              {/* 右上角 + / - 縮放控制 */}
              <div
                style={{
                  position: 'absolute',
                  top: '1rem',
                  right: '1rem',
                  zIndex: 10,
                  borderRadius: '0.6rem',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
                  border: '1px solid #e2e8f0',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}
                  aria-label="放大地圖"
                  style={{
                    width: '2.6rem',
                    height: '2.6rem',
                    border: 'none',
                    borderBottom: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    fontSize: '1.35rem',
                    fontWeight: 700,
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                  aria-label="縮小地圖"
                  style={{
                    width: '2.6rem',
                    height: '2.6rem',
                    border: 'none',
                    backgroundColor: '#ffffff',
                    fontSize: '1.35rem',
                    fontWeight: 700,
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  −
                </button>
              </div>

              {/* 簡潔純白浮動教室資訊卡 */}
              {showCallout && (
                <div
                  style={{
                    position: 'absolute',
                    top: '1rem',
                    left: '4.2rem',
                    zIndex: 10,
                    backgroundColor: '#ffffff',
                    borderRadius: '0.85rem',
                    padding: '0.8rem 1.15rem',
                    boxShadow: '0 10px 28px rgba(15, 23, 42, 0.12)',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.9rem',
                    maxWidth: '380px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '1.2rem', color: '#1e293b' }}>
                      {activeBuilding.num === parsed.building.num && parsed.matched
                        ? `${parsed.roomCode} 教室`
                        : `${activeBuilding.num} 號・${activeBuilding.name}`}
                    </div>
                    <div style={{ fontSize: '0.98rem', color: '#64748b', marginTop: '0.18rem', lineHeight: 1.38 }}>
                      {activeBuilding.num === parsed.building.num && parsed.matched
                        ? `${activeBuilding.code} 棟${activeBuilding.name}（${parsed.floor} 樓）`
                        : activeBuilding.desc}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCallout(false)}
                    aria-label="收合資訊卡"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#94a3b8',
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: '0.2rem',
                      alignSelf: 'flex-start',
                    }}
                  >
                    ✕
                  </button>
                </div>
              )}

              <div
                style={{
                  flex: 1,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg
                  viewBox="0 0 100 76"
                  preserveAspectRatio="xMidYMid meet"
                  style={{
                    width: '100%',
                    height: '100%',
                    transform: `scale(${zoom})`,
                    transformOrigin: 'center center',
                    transition: 'transform 0.2s ease',
                  }}
                >
                  {/* 淡灰綠地圖底色 */}
                  <rect x="0" y="0" width="100" height="76" fill="#edf1ee" />

                  {/* 校本部多邊形草坪區塊 */}
                  <path
                    d="M 22.8 34.7 L 35.8 25.1 L 44.2 23.3 L 57.5 26.7 L 78.2 19 Q 84.5 19 89.2 26.7 L 95.8 42.7 L 94.8 48 L 82.8 52.7 L 79.8 58 L 62.5 64.3 L 21.8 56.7 Z"
                    fill="#dce5de"
                    stroke="#cad6ce"
                    strokeWidth="0.55"
                  />

                  {/* 裝飾性淡綠樹叢圓點 */}
                  {[
                    [26, 29], [31, 27], [47, 25], [64, 24], [73, 21],
                    [25, 59.5], [41, 59], [52, 62], [87, 37], [92, 43],
                  ].map(([cx, cy], i) => (
                    <circle key={i} cx={cx} cy={cy} r="0.95" fill="#bfd0c3" />
                  ))}

                  {/* 外圍完整閉合白色主幹道 + 中央虛線 */}
                  <path
                    d="M 21.5 34 L 35.5 23.8 L 44.2 22 L 57.5 25.5 L 78.5 17.5 Q 85.2 17.5 90.2 25.8 L 97 43 L 96.2 49 L 81.2 54.8 L 79.5 59.5 L 62.5 65.8 L 20.5 58 L 21.2 33.5 Z"
                    stroke="#ffffff"
                    strokeWidth="2.6"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 21.5 34 L 35.5 23.8 L 44.2 22 L 57.5 25.5 L 78.5 17.5 Q 85.2 17.5 90.2 25.8 L 97 43 L 96.2 49 L 81.2 54.8 L 79.5 59.5 L 62.5 65.8 L 20.5 58 L 21.2 33.5 Z"
                    stroke="#cbd5e1"
                    strokeWidth="0.3"
                    strokeDasharray="1.4 1.4"
                    fill="none"
                  />

                  {/* 校內白色行人步道 */}
                  <path
                    d="M 43.5 23.7 L 41.2 59.7 M 31.2 51.3 L 54.5 54 M 55.5 27 L 53.5 62 M 56 39 L 84.5 29 M 75.5 32 L 81.2 52.3 M 55.2 61 L 82.8 52.3"
                    stroke="#ffffff"
                    strokeWidth="1.35"
                    fill="none"
                    strokeLinecap="round"
                  />

                  {/* 左側街廓與麥當勞（純圓點標示） */}
                  <path
                    d="M 12.5 36 L 17.8 36 L 16.5 48.5 L 11.2 48.5 Z"
                    fill="#dce5de"
                    stroke="#cad6ce"
                    strokeWidth="0.4"
                  />
                  <circle cx="15.2" cy="38.2" r="0.95" fill="#1d6f68" stroke="#ffffff" strokeWidth="0.35" />
                  <text x="14.6" y="41.4" fontSize="1.75" fontWeight="700" fill="#475569" textAnchor="middle">
                    麥當勞
                  </text>

                  {/* 道路與地標名稱 */}
                  <text x="28.2" y="27.2" fontSize="2.15" fontWeight="700" fill="#475569" textAnchor="middle" transform="rotate(-35 28.2 27.2)">
                    石牌路二段
                  </text>
                  <text x="68.5" y="20.2" fontSize="2.15" fontWeight="700" fill="#475569" textAnchor="middle" transform="rotate(-20 68.5 20.2)">
                    石牌路二段
                  </text>
                  <text x="91.8" y="24.5" fontSize="2.1" fontWeight="700" fill="#475569" textAnchor="middle" transform="rotate(55 91.8 24.5)">
                    振興街
                  </text>
                  <text x="72.5" y="64.5" fontSize="2.15" fontWeight="700" fill="#475569" textAnchor="middle" transform="rotate(-20 72.5 64.5)">
                    明德路
                  </text>
                  <text x="45.5" y="64.8" fontSize="2.15" fontWeight="700" fill="#475569" textAnchor="middle" transform="rotate(10 45.5 64.8)">
                    明德路337巷
                  </text>
                  <text x="19.2" y="45" fontSize="1.95" fontWeight="700" fill="#475569" textAnchor="middle" transform="rotate(90 19.2 45)">
                    石牌路二段130巷（往石牌站）
                  </text>

                  {/* 北側臺北榮總 & 右下振興醫院地標 */}
                  <text x="53.5" y="16.5" fontSize="2.1" fontWeight="700" fill="#475569" textAnchor="middle">
                    臺北榮民總醫院
                  </text>
                  <text x="86.5" y="62.5" fontSize="2.05" fontWeight="700" fill="#475569" textAnchor="middle">
                    振興醫院
                  </text>

                  {/* 後門入口與正門入口節點 */}
                  <circle cx="43.8" cy="22.8" r="0.95" fill="#1d6f68" stroke="#ffffff" strokeWidth="0.35" />
                  <text x="38.2" y="20.2" fontSize="1.85" fontWeight="700" fill="#1d6f68" textAnchor="middle">
                    後門入口
                  </text>

                  <circle cx="81.2" cy="54.2" r="0.95" fill="#1d6f68" stroke="#ffffff" strokeWidth="0.35" />
                  <text x="87.2" y="56.5" fontSize="1.85" fontWeight="700" fill="#1d6f68" textAnchor="middle">
                    正門入口
                  </text>

                  {/* 1～19 號所有校園建築物（僅在目的地／目前選中的大樓標示水滴形定位圖釘） */}
                  {CAMPUS_BUILDINGS.map((b) => {
                    const isSelected = b.num === activeBuilding.num;
                    const fillColor = isSelected
                      ? '#bfe0dc'
                      : b.num === 9
                      ? '#d2e2d6'
                      : '#eef2ef';
                    const strokeColor = isSelected
                      ? '#1d6f68'
                      : '#b6c4bc';

                    return (
                      <g
                        key={b.num}
                        onClick={() => {
                          setActiveBuildingNum(b.num);
                          setShowCallout(true);
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        {b.shape.kind === 'rect' ? (
                          <g
                            transform={
                              b.shape.rotate
                                ? `rotate(${b.shape.rotate} ${b.shape.x + b.shape.w / 2} ${b.shape.y + b.shape.h / 2})`
                                : undefined
                            }
                          >
                            <rect
                              x={b.shape.x}
                              y={b.shape.y}
                              width={b.shape.w}
                              height={b.shape.h}
                              rx={b.shape.rx ?? 0.6}
                              fill={fillColor}
                              stroke={strokeColor}
                              strokeWidth={isSelected ? '0.8' : '0.45'}
                            />
                          </g>
                        ) : (
                          <path
                            d={b.shape.d}
                            fill={fillColor}
                            stroke={strokeColor}
                            strokeWidth={isSelected ? '0.8' : '0.45'}
                          />
                        )}

                        {/* 建物編號標籤 */}
                        <text
                          x={b.pinX}
                          y={b.pinY + 0.7}
                          fontSize={b.label.length > 2 ? '1.9' : '2.1'}
                          fontWeight={isSelected ? '800' : '700'}
                          fill={isSelected ? '#134e4a' : '#475569'}
                          textAnchor="middle"
                        >
                          {b.label}
                        </text>

                        {/* 僅在目的地／目前選中的大樓標示水滴形定位圖釘 */}
                        {isSelected && (
                          <g transform={`translate(${b.pinX}, ${b.pinY - 1.5})`}>
                            <path
                              d="M 0 0 C -1.75 -1.9 -2.5 -3 -2.5 -4.15 A 2.5 2.5 0 1 1 2.5 -4.15 C 2.5 -3 1.75 -1.9 0 0 Z"
                              fill="#1b6761"
                              stroke="#ffffff"
                              strokeWidth="0.45"
                            />
                            <circle cx="0" cy="-4.15" r="0.9" fill="#ffffff" />
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* 底部快速切換主要大樓索引 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1rem' }}>
              {CAMPUS_BUILDINGS.filter((b) => b.isTeaching).map((b) => (
                <button
                  key={b.num}
                  type="button"
                  onClick={() => {
                    setActiveBuildingNum(b.num);
                    setShowCallout(true);
                  }}
                  style={{
                    padding: '0.42rem 0.85rem',
                    borderRadius: '999px',
                    fontSize: '0.98rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: b.num === activeBuilding.num ? '1.5px solid #1d6f68' : '1px solid #cbd5e1',
                    backgroundColor: b.num === activeBuilding.num ? '#1d6f68' : '#ffffff',
                    color: b.num === activeBuilding.num ? '#ffffff' : '#334155',
                  }}
                >
                  {b.num}、{b.name} ({b.code})
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 彈窗 2：北護圖書館官網入口 */}
      {modalMode === 'books' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-books-only-title"
          onClick={() => setModalMode('none')}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: '#ffffff',
              borderRadius: '1.1rem',
              boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.32)',
              border: '1px solid #cbd5e1',
              padding: '1.6rem 1.85rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                marginBottom: '1.25rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '5px',
                    height: '1.45rem',
                    backgroundColor: '#1d4ed8',
                    borderRadius: '3px',
                  }}
                />
                <h2 id="course-books-only-title" style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: '#0f172a' }}>
                  圖書館館藏查詢（{courseName}）
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setModalMode('none')}
                aria-label="關閉視窗"
                style={{
                  padding: '0.42rem 0.85rem',
                  borderRadius: '0.55rem',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  color: '#334155',
                }}
              >
                ✕ 關閉
              </button>
            </div>

            <a
              href={libraryUrl}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '0.95rem 1.25rem',
                borderRadius: '0.65rem',
                backgroundColor: '#1d6f68',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '1.12rem',
                textDecoration: 'none',
              }}
            >
              <span>↗ 圖書館官網入口（關鍵字：{courseName}）</span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}