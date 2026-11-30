export const PUBLIC_SOURCE_URL="https://system10.ntunhs.edu.tw/AcadInfoSystem/Modules/QueryCourse/QueryCourse.aspx";
export const PUBLIC_SOURCE_DOMAIN="system10.ntunhs.edu.tw";
export type PublicPeriod={period:number;startMinute:number;endMinute:number};
export const formatChecked=(date:Date|string)=>new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).format(typeof date==="string"?new Date(date):date);
