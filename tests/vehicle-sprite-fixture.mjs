import fs from 'node:fs';
const manifest=JSON.parse(fs.readFileSync(new URL('../assets/vehicles/manifest-v117.json',import.meta.url)));
export function fakeVehicleSprites(){return Object.fromEntries(Object.entries(manifest.vehicles).map(([key,spec])=>{const variants=new Map(['healthy','damaged','critical','destroyed'].map(variant=>[variant,{fakeVehicleImage:true,key,variant}]));return [key,{...spec,image:variants.get('healthy'),variants}];}));}
