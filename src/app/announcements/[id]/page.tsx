import {FeatureDetail} from "@/components/feature-detail";
export default function Page({params}:{params:Promise<{id:string}>}){return <FeatureDetail view="announcements" params={params}/>;}
