// Both study pages fit a 16:9 canvas to the viewport. Derive 1% of its
// width directly so older desktop browsers can size text without cqw.
export function stageCss(css){
  return css.replace(/(-?(?:\d+\.?\d*|\.\d+))cqw\b/g,'calc($1 * min(1vw, 1.77777778vh))');
}
