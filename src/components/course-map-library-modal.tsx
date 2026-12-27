'use client';

import { useState } from 'react';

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


export function BuildingGuide({rooms}:{rooms:string[]}) {
  const prefix=rooms[0]?.toUpperCase().match(/^([A-Z])\d/)?.[1];
  const [num,select]=useState(CAMPUS_BUILDINGS.find(b=>b.isTeaching&&b.code===prefix)?.num??0);
  const building=CAMPUS_BUILDINGS.find(b=>b.num===num);
  return <details className="building-guide">
    <summary>查看校本部建築示意圖</summary>
    <p>組員繪製的示意位置。實際路線請點選上方教室代碼，樓層以現場標示為準。</p>
    <select aria-label="選擇大樓" value={num} onChange={e=>select(Number(e.target.value))}>
      <option value={0}>選擇大樓</option>
      {CAMPUS_BUILDINGS.map(b=><option key={b.num} value={b.num}>{b.label} {b.name}</option>)}
    </select>
    <svg viewBox="0 0 100 76" aria-hidden="true" width="100%" style={{background:'#eef5f3',borderRadius:12}}>
      {CAMPUS_BUILDINGS.map(b=><g key={b.num} onClick={()=>select(b.num)} style={{cursor:'pointer'}}
          fill={b.num===num?'#006555':'#b6d4ce'} stroke="white" strokeWidth=".3">
        {b.shape.kind==='path'?<path d={b.shape.d}/>:<rect x={b.shape.x} y={b.shape.y} width={b.shape.w} height={b.shape.h} rx={b.shape.rx}
          transform={b.shape.rotate?'rotate('+b.shape.rotate+' '+(b.shape.x+b.shape.w/2)+' '+(b.shape.y+b.shape.h/2)+')':undefined}/>}
        <text x={b.pinX} y={b.pinY} dominantBaseline="middle" textAnchor="middle" fontSize="2.9" stroke="none"
          fill={b.num===num?'white':'#163847'}>{b.label}</text>
      </g>)}
    </svg>
    <p aria-live="polite">{building&&<><strong>{building.name}</strong> · {building.desc}</>}</p>
  </details>;
}
