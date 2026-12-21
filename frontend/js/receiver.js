export function attachAudio(stream,audio){audio.srcObject=stream;audio.play().catch(()=>{});}
export function clearAudio(audio){audio.pause();audio.srcObject=null;}
