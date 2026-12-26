// Electron apps launched from Finder may have stdout or stderr with no reader.
// Ignore only the expected broken-pipe error; report other stream failures.
export function guardOutputPipe(stream,onFatal=()=>{}){
 if(!stream||typeof stream.on!=='function')return;
 stream.on('error',error=>{if(error?.code!=='EPIPE')onFatal(error);});
}
