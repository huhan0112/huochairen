// A tiny painted object anchors each exchange in the paper panel. The paths
// are illustrative only. Combat cues and world positions never enter here.
const marks={
  thread:['牵线','M4 47 Q17 37 28 46 T49 45 Q60 34 50 32 C37 30 46 62 60 52 Q69 47 68 28','M55 18 L72 10 85 23 68 31 Z M55 18 L85 23 M72 10 L68 31 74 38 70 43'],
  leaf:['展叶','M10 56 Q43 55 60 34 T83 14 M44 48 L51 36 M59 36 L70 35','M32 51 Q30 42 22 40 L39 39 35 23 49 29 55 12 61 24 80 19 73 30 84 34 69 40 Q72 46 72 50 L55 46 47 55 Z'],
  bell:['听钟','M8 52 Q27 59 46 54 T87 54 M23 60 Q39 57 60 61','M25 43 C42 28 24 15 47 15 S52 28 69 43 Q50 47 25 43 Z M42 15 Q44 4 51 14 M37 24 L58 24 M33 36 L61 36 M43 45 Q47 55 51 45'],
  flag:['展旗','M5 51 Q26 42 45 52 T89 45 M10 57 Q23 52 38 57','M31 55 L38 9 M38 13 Q57 6 66 16 L83 14 70 22 79 31 Q64 35 55 28 L35 29 Z M38 18 Q53 12 59 19'],
  forge:['点火','M14 53 Q42 62 79 51 M22 47 L72 47 65 56 30 56 Z','M49 45 Q26 42 38 21 L43 29 Q55 22 48 6 C73 22 69 42 54 46 M48 41 Q46 36 54 29 L57 40'],
  seal:['落印','M6 48 Q30 55 57 48 T87 48 M25 57 Q40 54 68 55','M31 43 L29 13 60 10 63 42 Z M36 38 L34 18 55 16 58 37 Z M40 23 L50 22 51 30 41 31 M44 17 L46 36'],
  stars:['连星','M6 51 Q26 45 42 50 T84 45 M15 56 L38 55','M14 31 L32 16 50 25 63 14 79 31 M32 9 L34 15 40 17 34 18 32 24 30 18 25 16 30 14 Z M56 33 L65 31 M61 27 L60 38'],
  letter:['展信','M4 52 Q24 46 47 51 T88 47 M16 56 L39 56','M19 21 L72 12 77 41 24 48 Z M20 22 L50 34 72 13 M24 47 L40 30 M76 40 L57 27 M46 32 L52 31 53 36 47 37 Z']
};
export function gestureFor(node,phase){
  if(phase==='result')return 'seal';
  if(node?.id==='post'||node?.id==='spool')return 'thread';
  return ({paper:'letter',fire:'leaf',maple:'leaf',ferry:'bell',wind:'flag',forge:'forge',stars:'stars',heaven:'stars',myriad:'bell'})[node?.chapter]||'letter';
}
export function gestureArt(key){
  const [label,ground,mark]=marks[key]||marks.letter;
  return '<svg viewBox="0 0 94 66" role="img" aria-label="'+label+'" fill="none" stroke-linecap="round" stroke-linejoin="round">'+
    '<path d="'+ground+'" stroke="#346057" stroke-width="1.65" pathLength="1"/>'+
    '<path d="'+mark+'" stroke="#a33824" stroke-width="2" fill="#d1a16429" pathLength="1"/></svg>';
}
