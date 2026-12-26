// Transcript controls are purely local; no provider or runtime request.
export function overlayCommand(text){
 const key=String(text??'').trim().toLowerCase().replace(/[.!?]+$/,'');
 return ({
  'body on top':'body','powers on top':'body','messages behind':'body',
  'messages on top':'messages','chat on top':'messages',
  'hide messages':'hide','hide chat':'hide','show messages':'show','show chat':'show'
 })[key]??null;
}
