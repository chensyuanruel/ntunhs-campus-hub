import campus from '../../data/campus-map.json';
export {campus};
export type GeoPoint={lat:number;lon:number};
export function metres(a:GeoPoint,b:GeoPoint){const rad=Math.PI/180,x=(b.lon-a.lon)*rad*Math.cos((a.lat+b.lat)/2*rad),y=(b.lat-a.lat)*rad;return Math.hypot(x,y)*6371000;}
const nodes=campus.nodes as Record<string,GeoPoint>;
export function nearestNode(point:GeoPoint){if(!Number.isFinite(point.lat)||!Number.isFinite(point.lon))throw Error('座標格式不正確');return Object.entries(nodes).map(([id,p])=>({id,distance:metres(point,p)})).sort((a,b)=>a.distance-b.distance)[0];}
export function positionStart(point:GeoPoint&{accuracy:number}){if(!Number.isFinite(point.accuracy)||point.accuracy<0||point.accuracy>60)throw Error('定位誤差超過60公尺，請改用校門起點，避免路線判斷錯誤。');const nearest=nearestNode(point);if(nearest.distance>60)throw Error('你目前不在已收錄的校園步道附近，請選校門作為模擬起點。');return nearest;}
const prefixes:Record<string,string>={F:'學思樓',G:'教學大樓',B:'親仁樓',S:'科技大樓',I:'樂育樓'};
export function roomBuilding(room:string){const code=room.trim().toUpperCase();return campus.roomCodes.includes(code)?campus.buildings.find(b=>b.name===prefixes[code[0]])??null:null;}
export function campusRoute(start:string,buildingId:string){
 if(!nodes[start])throw Error('起點未收錄');const building=campus.buildings.find(b=>b.id===buildingId);if(!building)throw Error('找不到目的地建物');
 const target=nearestNode(building.center);if(target.distance>120)throw Error('目的地附近缺少已連通的步道資料，無法可靠規劃。');
 const graph=new Map<string,{id:string;distance:number;name:string}[]>();
 for(const road of campus.roads)for(const [a,b]of road.segments){const distance=metres(nodes[a],nodes[b]);graph.set(a,[...(graph.get(a)??[]),{id:b,distance,name:road.name}]);graph.set(b,[...(graph.get(b)??[]),{id:a,distance,name:road.name}]);}
 const distance=new Map<string,number>([[start,0]]),previous=new Map<string,{id:string;name:string}>(),todo=new Set(Object.keys(nodes));
 while(todo.size){let next:string|undefined,best=Infinity;for(const id of todo){const d=distance.get(id)??Infinity;if(d<best){best=d;next=id;}}if(!next||next===target.id)break;todo.delete(next);for(const edge of graph.get(next)??[]){const candidate=best+edge.distance;if(candidate<(distance.get(edge.id)??Infinity)){distance.set(edge.id,candidate);previous.set(edge.id,{id:next,name:edge.name});}}}
 if(!distance.has(target.id))throw Error('已收錄步道沒有連通這兩個位置，請更換起點。');
 const ids=[target.id],steps:string[]=[];while(ids[0]!==start){const prev=previous.get(ids[0]);if(!prev)throw Error('路線資料不完整');ids.unshift(prev.id);if(steps[0]!==prev.name)steps.unshift(prev.name);}
 return {points:ids.map(id=>nodes[id]),distance:Math.round(distance.get(target.id)!),minutes:Math.max(1,Math.ceil(distance.get(target.id)!/70)),steps,building,endOffset:Math.round(target.distance)};
}
