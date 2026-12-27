// Gameplay emits one event per action/impact. Render several sound layers
// into one cached PCM buffer per event; no per-particle audio allocations.
const RATE=44100;
const noiseBank={
  cloth:[[.003,.028,.17,2371,484,.8,.35],[.025,.071,.225,723,178,.78,.54]],
  crack:[[0,.002,.052,4570,1570,.86,.73],[.013,.002,.14,1100,303,1.4,1.1],[.051,.001,.097,2780,894,1.2,.52]],
  clink:[[0,.001,.093,5100,1700,1.05,.54]],
  ring:[[.001,.007,.176,2870,268,1.07,.76]],
  ink:[[.001,.003,.198,2817,174,1.24,1.45],[.043,.084,.414,874,150,1.61,1.25],[.086,.046,.39,4319,1329,1.21,.36]],
  tide:[[.018,.254,.91,173,522,2.1,.88],[.36,.095,.98,210,90,1.49,1.34]],
  breath:[[.012,.047,.19,334,122,1.05,.52]],
  heart:[[.005,.012,.136,312,85,1.35,.92],[.168,.013,.142,285,120,1.08,.65]],
  swish:  [[.019,.014,.116,6100,740,.83,.44],[.005,.051,.14,1350,219,.87,1.35]],
  thrust: [[.004,.011,.13,5270,1430,.79,.47],[.001,.025,.115,1225,370,1.15,1.8]],
  heavy:  [[.047,.044,.19,3150,401,1.39,.91],[.003,.103,.25,620,150,1.18,2.2]],
  roll:   [[.001,.055,.184,500,160,1.1,1.67],[.175,.035,.134,2690,300,.84,.56]],
  dash:   [[.008,.023,.177,850,2460,.55,.68],[.001,.033,.21,630,200,.9,1.91]],
  hit:    [[0,.001,.091,2100,220,1.1,1.33],[.015,.004,.12,4700,660,.77,.53]],
  shatter:[[0,.001,.042,5430,2500,.65,.81],[.013,.003,.156,1240,183,1.15,2.23]],
  stone:  [[0,.001,.072,5980,1100,1.3,1.09],[.013,.003,.155,1320,507,.74,1.6],[.083,.001,.089,3760,736,2,.44]],
  wood:   [[0,.002,.118,2911,198,.95,1.54],[.021,.002,.105,4320,1740,.87,.69]],
  grass:  [[.003,.011,.091,4604,2417,.65,.3],[.05,.003,.081,2008,862,2,.26]],
  step:   [[0,.001,.079,692,136,1,.55],[.001,.004,.064,3120,915,.88,.10]],
  water:  [[0,.002,.11,632,1766,.8,.49],[.07,.012,.085,4850,1661,.7,.29]],
  warn:   [[0,.045,.23,573,1403,3,.33]],
  hurt:   [[0,.001,.19,1748,134,.8,1.35]],
  swap:   [[0,.012,.16,3123,4653,.77,.33]]
};
// ZzFX transients, semi-inharmonic steel and resonance tails.
// [amplitude, frequency, attack, release, slide, shape, delay]
const resonances={
  heart:[[.4,87,.008,.16,-.27],[.31,107,.006,.17,-.45,0,.165]],
  breath:[[.18,92,.012,.19,-.41],[.11,110,.017,.15,-.53,0,.163]],
  tide:[[.147,146,.147,1.1,-.016],[.157,149,.153,1.19,-.015],[.143,74,.058,.81,-.078,0,.385]],
  ring:[[.31,98,.001,.259,-.39],[.119,1227,.003,.366,-.15],[.065,3008,.002,.28,-.3]],
  clink:[[.119,1418,.001,.36,-.15],[.072,2265,.005,.243,.034]],
  crack:[[.235,192,.002,.108,-2.3],[.22,82,.006,.22,-.21,0,.048]],
  ink:[[.55,121,.001,.288,-.66],[.44,67,.005,.42,-.09],[.147,1567,.005,.66,-.14,0,.055],
    [.15,780,.023,.75,.031,0,.047],[.11,294,.051,.75,-.033,0,.115]],
  mote:[[.058,784,.006,.17,0],[.019,1571,.007,.096,0]],
  rise:[[.25,392,.006,1.17,0],[.17,589,.02,1.19,0,0,.075],[.12,784,.01,1.1,0,0,.18],[.085,1175,.007,.9,0,0,.32],[.07,1568,.01,.54,0,0,.45]],
  take:[[.22,659,.004,.58,0],[.147,987,.005,.7,0,0,.046],[.103,1319,.005,.8,0,0,.096]],
  crit:[[.1,2044,.001,.12,-2.5],[.18,417,.001,.15,-3.6]],
  swish:[[.083,961,.027,.137,-3.1],[.20,158,.018,.125,-1.47]],
  thrust:[[.16,1986,.007,.23,-3.5],[.23,248,.011,.11,-2.5]],
  heavy:[[.32,129,.045,.223,-.86],[.11,534,.051,.197,-2.78]],
  shatter:[[.56,153,.001,.149,-1.7],[.26,81,.005,.195,-.34],[.13,1440,.001,.173,-1.03],[.061,2398,.001,.139,-1.5]],
  hit:[[.6,189,.001,.122,-2.61],[.22,105,.002,.17,-.81],[.12,1128,.001,.088,-6.8]],
  wood:[[.44,273,.001,.092,-2.31,1],[.41,116,.002,.184,-.52],[.12,748,.001,.082,-2.72]],
  stone:[[.54,131,.001,.137,-1.14],[.24,1520,.001,.24,-.47],[.123,2718,.001,.263,.042],[.06,4369,.002,.15,-.31]],
  roll:[[.26,91,.016,.16,-.48],[.22,121,.004,.117,-1.13,0,.221]],
  dash:[[.29,96,.004,.129,-.62],[.11,277,.003,.21,2.76]],
  hurt:[[.59,133,.001,.212,-1.18,1],[.31,68,.002,.234,-.31],[.17,310,.006,.122,-4.22]],
  warn:[[.12,471,.074,.19,.51],[.089,502,.058,.178,.45]],
  swap:[[.17,1320,.016,.52,.01],[.089,1965,.024,.61,.09],[.062,3086,.034,.29,.14]],
  gong:[[.31,196,.004,1.45,-.016],[.24,293,.013,1.2,.003],[.16,395,.003,.94,-.006],[.08,789,.01,.66,.027],[.15,99,.044,1.46,-.021]]
};
function synth(zz,name) {
  const tail={gong:1.55,rise:1.55,tide:1.55,take:1,ink:1,swap:.65};
  const out=new Float32Array(Math.floor((tail[name]||.49)*RATE));
  for(const [delay,rise,tail,start,end,Q,gain] of (noiseBank[name]||[])){
    let low=0,band=0;
    const offset=Math.floor(delay*RATE),len=Math.floor((rise+tail)*RATE);
    const a=Math.max(1,rise*RATE), k=Math.log(end/start)/len;
    for(let i=0;i<len;i++){
      const f=2*Math.sin(Math.PI*start*Math.exp(i*k)/RATE);
      const env=i<a?i/a:Math.pow((len-i)/(len-a),2.21);
      low+=band*f;
      const high=Math.random()*2-1-low-band/Q;
      band+=f*high;
      out[i+offset]+=gain*env*band;
    }
  }
  for(const [amp,hz,attack,release,slide,shape=0,delay=0] of (resonances[name]||[])){
    const tone=zz.buildSamples(amp,0,hz,attack,0,release,shape,1,slide);
    const n=Math.floor(delay*RATE);
    for(let j=0;j<tone.length;j++)out[j+n]+=tone[j];
  }
  let last=out.length-1;
  for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i]*1.12);
  while(last>1&&Math.abs(out[last])<.00003)last--;
  return out.subarray(0,last+1);
}
export class AudioBus{
  constructor(){this.bank=new Map();this.paused=false;this.muted=false;this.last=new Map();this.count=0}
  unlock(){
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return}
    if(this.loading||!window.AudioContext)return;
    this.loading=true;
    import('zzfx').then(({ZZFX})=>{
      const a=this.ctx=ZZFX.audioContext;
      this.zz=ZZFX;
      this.volume=a.createGain();
      this.volume.gain.value=this.muted||this.paused?0:.41;
      // A successful parry shares the steel sample but has its own +5 dB
      // send and rate limit. A nearby shield hit must not swallow this cue.
      this.parry=a.createGain();
      this.parry.gain.value=10**(5/20);
      this.parry.connect(this.volume);
      const compressor=a.createDynamicsCompressor();
      compressor.threshold.value=-12;compressor.knee.value=12;
      compressor.ratio.value=5;compressor.attack.value=.002;compressor.release.value=.116;
      compressor.connect(a.destination);
      this.volume.connect(compressor);
      a.resume().catch(()=>{});
      this.prepare('swish');
      const queue=Object.keys({...noiseBank,...resonances});
      const warm=()=>{if(queue.length){this.prepare(queue.pop());setTimeout(warm,12)}};
      warm();
    }).catch(()=>{this.loading=false});
  }
  prepare(name){
    if(this.bank.has(name))return this.bank.get(name);
    const pcm=synth(this.zz,name);
    const b=this.ctx.createBuffer(1,pcm.length,RATE);
    b.getChannelData(0).set(pcm);this.bank.set(name,b);return b;
  }
  adjust(){
    if(this.volume)this.volume.gain.setTargetAtTime(this.muted||this.paused?0:.41,this.ctx.currentTime,.016);
  }
  mute(){this.muted=!this.muted;this.adjust()}
  pause(paused){this.paused=paused;this.adjust()}
  play(name,pitch=1){
    const a=this.ctx;
    if(this.muted||this.paused||!a||!this.zz||a.state!=='running')return;
    const t=a.currentTime;
    const interval=name==='warn'?.295:name==='gong'?.71:name==='crit'?.101:.046;
    if(this.last.has(name)&&t-this.last.get(name)<interval)return;
    this.last.set(name,t);
    const src=a.createBufferSource();
    src.playbackRate.value=pitch*(.935+Math.random()*.13);
    const parry=name==='parry';
    src.buffer=this.prepare(parry?'clink':name);
    src.connect(parry?this.parry:this.volume);src.start();
    this.count++;
  }
}
