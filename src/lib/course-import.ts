/** Public format helpers; this module intentionally has no database or session access. */
export const CATALOG_PERIODS = [
  [490,540],[550,600],[610,660],[670,720],[760,810],[820,870],[880,930],
  [940,990],[1000,1050],[1060,1110],[1115,1165],[1170,1220],[1225,1275],[1280,1330],
] as const;
export const CATALOG_IMPORT_LIMIT = 50;

export function parseNumberList(value: string, maximum: number): number[] {
  const result = new Set<number>();
  for (const item of value.split(/[;、|，,]/)) {
    const part = item.trim();
    const match = /^(\d+)(?:[-~～](\d+))?$/.exec(part);
    if (!match) throw new Error(`無效範圍：${part || '空白'}`);
    const start = Number(match[1]), end = Number(match[2] ?? match[1]);
    if (start < 1 || end > maximum || start > end) throw new Error(`範圍必須介於1至${maximum}`);
    for (let n = start; n <= end; n++) result.add(n);
  }
  return [...result].sort((a,b) => a-b);
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false, closed = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i=0; i<input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i+1] === '"') { cell += '"'; i++; }
      else if (ch === '"') { quoted = false; closed = true; }
      else cell += ch;
    } else if (ch === '"') {
      if (cell || closed) throw new Error('CSV引號必須包住整個欄位');
      quoted = true;
    } else if (ch === ',') { row.push(cell); cell=''; closed=false; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i+1] === '\n') i++;
      row.push(cell); if (row.some(v=>v.trim())) rows.push(row); row=[];cell='';closed=false;
    } else {
      if (closed && ch.trim()) throw new Error('CSV結束引號後只能接分隔符號');
      if (!closed) cell += ch;
    }
  }
  if (quoted) throw new Error('CSV引號未關閉');
  row.push(cell); if(row.some(v=>v.trim())) rows.push(row);
  return rows;
}

export function parseCourseImport(text: string, format: 'json'|'csv', mapping: Record<string,string> = {}): unknown[] {
  if (format === 'json') {
    const data: unknown = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('JSON最外層必須是課程陣列');
    return data;
  }
  const [headers, ...records] = parseCsv(text);
  const columns=headers?.map(name=>mapping[name.trim()]||name.trim());
  if (!columns || !records.length) throw new Error('CSV需要欄位名稱與至少一筆資料');
  if (new Set(columns).size !== columns.length) throw new Error('CSV欄位名稱不得重複');
  const required = ['code','name','departmentId','credits','weekday','periods','weeks'];
  if(required.some(k=>!columns.includes(k))) throw new Error('CSV缺少欄位：'+required.join(', '));
  return records.map((values,index)=>{
    if(values.length!==columns.length) throw new Error(`CSV第${index+2}行欄位數不正確`);
    const row = Object.fromEntries(columns.map((name,i)=>[name.trim(),values[i].trim()]));
    if(row.operation==='archive') return {operation:'archive',code:row.code,version:Number(row.version)};
    if(row.required && !['true','false','1','0','必修','選修'].includes(row.required)) throw new Error(`第${index+2}行必選修格式不正確`);
    return {operation:'upsert',code:row.code,name:row.name,departmentId:row.departmentId,credits:row.credits?Number(row.credits):NaN,grade:Number(row.grade||1),className:row.className||'本站班別',required:['true','1','必修'].includes(row.required),teachers:row.teachers||'',description:row.description||'',...(row.version?{version:Number(row.version)}:{}),meetings:[{weekday:Number(row.weekday),periods:parseNumberList(row.periods,14),weeks:parseNumberList(row.weeks,18),campus:row.campus||'本站設定',room:row.room||'未指定教室'}]};
  });
}
