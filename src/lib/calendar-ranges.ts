const offset=28800000;
export function calendarInRange(startAt:string,endAt:string,from:number,to:number){const start=Date.parse(startAt);if(!Number.isFinite(start))return false;const end=endAt?Date.parse(endAt):start;return end>start?start<to&&end>from:start>=from&&start<to;}
export function calendarInMonth(startAt:string,endAt:string,month:string){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return false;const [year,m]=month.split('-').map(Number);return calendarInRange(startAt,endAt,Date.UTC(year,m-1,1)-offset,Date.UTC(year,m,1)-offset);}
export function calendarOnDay(startAt:string,endAt:string,day:string){const start=Date.parse(`${day}T00:00:00+08:00`);return calendarInRange(startAt,endAt,start,start+86400000);}
