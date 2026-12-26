// A synthetic pointerdown or a cancelled touch has no active capture target.
// In both cases the caller can still handle the in-bounds press and release.
export function captureDrag(element,event){
 if(!event.isTrusted||!event.buttons||!element.setPointerCapture)return;
 try{element.setPointerCapture(event.pointerId);}
 catch(error){
  if(error.name!=='NotFoundError'&&error.name!=='InvalidStateError')throw error;
 }
}
