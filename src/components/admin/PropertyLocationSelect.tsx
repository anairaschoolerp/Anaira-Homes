"use client";

import {useMemo,useState} from "react";

type LocationRow={id:string;name:string;level:string;parent_id:string|null};

export default function PropertyLocationSelect({locations}:{locations:LocationRow[]}){
 const [stateId,setStateId]=useState("");
 const [districtId,setDistrictId]=useState("");
 const [cityId,setCityId]=useState("");
 const [localityId,setLocalityId]=useState("");
 const byParent=useMemo(()=>{const map=new Map<string,LocationRow[]>();for(const item of locations){if(!item.parent_id)continue;const list=map.get(item.parent_id)??[];list.push(item);map.set(item.parent_id,list);}for(const list of map.values())list.sort((a,b)=>a.name.localeCompare(b.name));return map;},[locations]);
 const states=locations.filter(x=>x.level==="state"&&!x.parent_id).sort((a,b)=>a.name.localeCompare(b.name));
 const districts=stateId?(byParent.get(stateId)??[]).filter(x=>x.level==="district"):[];
 const cities=districtId?(byParent.get(districtId)??[]).filter(x=>x.level==="city"):[];
 const localities=cityId?(byParent.get(cityId)??[]).filter(x=>x.level==="locality"):[];
 const selectedLocationId=localityId||cityId;
 const fieldStyle={width:"100%",minHeight:48,border:"1px solid #d8d4c9",borderRadius:10,padding:"10px 12px",background:"#fff",color:"#26352c",fontSize:15};
 return <div className="location-hierarchy-field">
  <div className="form-two">
   <label>State <select style={fieldStyle} required value={stateId} onChange={e=>{setStateId(e.target.value);setDistrictId("");setCityId("");setLocalityId("");}}><option value="">Select state</option>{states.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
   <label>District <select style={fieldStyle} required disabled={!stateId} value={districtId} onChange={e=>{setDistrictId(e.target.value);setCityId("");setLocalityId("");}}><option value="">Select district</option>{districts.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
  </div>
  <div className="form-two">
   <label>City / Town <select style={fieldStyle} required disabled={!districtId} value={cityId} onChange={e=>{setCityId(e.target.value);setLocalityId("");}}><option value="">Select city</option>{cities.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
   <label>Locality / Area <select style={fieldStyle} disabled={!cityId||localities.length===0} value={localityId} onChange={e=>setLocalityId(e.target.value)}><option value="">Whole city / no locality</option>{localities.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
  </div>
  <input type="hidden" name="location_id" value={selectedLocationId}/>
  <p style={{margin:"6px 0 0",fontSize:13,color:"#66736b"}}>{selectedLocationId?"Selected location: "+[states.find(x=>x.id===stateId)?.name,districts.find(x=>x.id===districtId)?.name,cities.find(x=>x.id===cityId)?.name,localities.find(x=>x.id===localityId)?.name].filter(Boolean).join(" → "):"Choose State → District → City. Locality is optional."}</p>
 </div>;
}
