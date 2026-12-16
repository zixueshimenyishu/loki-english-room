/* Word alignment for the English dictation lesson. All checks run offline. */
(() => {
  'use strict';

  const wordPattern = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  const draftPattern = /\[\s*(?:空|blank)\s*\]|【\s*空\s*】|_+|\.{3,}|\?+|[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/giu;
  const keyOf = text => text.toLowerCase().replace(/’/g, "'");
  function tokenize(value, allowGaps) {
    const text = String(value ?? '').normalize('NFKC');
    const tokens = [];
    for (const match of text.matchAll(allowGaps ? draftPattern : wordPattern)) {
      const term = match[0];
      if (/^[\p{L}\p{N}]/u.test(term)) {
        tokens.push({key: keyOf(term), text: term, offset:match.index});
        continue;
      }
      // A question mark attached to a written word is ordinary punctuation.
      if (term === '?' && match.index && /[\p{L}\p{N}_]/u.test(text[match.index - 1])) continue;
      const previous = tokens[tokens.length - 1];
      if (previous?.gap) previous.count++;
      else tokens.push({gap: true, count: 1});
    }
    return tokens;
  }

  // Keep written words intact so a missing “we've” still displays as “we've”.
  function expansions(key, following = '') {
    const negatives = {"can't":'can', "won't":'will', "shan't":'shall'};
    if (key === 'cannot') return [['can','not']];
    if (key.endsWith("n't")) return [[negatives[key] || key.slice(0,-3), 'not']];
    const match = /^(i|we|you|he|she|it|they|that|there|who|what|how|where|when|why|here)'(m|re|ve|ll|s|d)$/.exec(key);
    if (!match) return [];
    const [,subject,suffix] = match;
    let verb = {m:'am',re:'are',ve:'have',ll:'will'}[suffix];
    // Expand ambiguous forms only with a recognizable construction. In all
    // other contexts the learner can check the literal wording against audio.
    if (suffix==='d' && /^(?:planned|been|gone|seen|done|forgotten|known|taken|written|spoken|better)$/.test(following)) verb='had';
    if (suffix==='d' && /^(?:like|rather|say|go|do|take|prefer|be)$/.test(following)) verb='would';
    if (suffix==='s' && /^(?:a|an|the|hard|all|ready|clear|true|my|your|his|her|our|their|its|it|there|here|in|next|no|going|unbearable|worse|funny|right|where|ask|not)$/.test(following)) verb='is';
    if (suffix==='s' && following==='been') verb='has';
    return verb ? [[subject,verb]] : [];
  }

  function compare(input, original, locate=false) {
    // A pause in the transcript is not a blank if the full wording matches.
    let typed = tokenize(input, true);
    if (/…|\.{3,}/u.test(original)) {
      const words = tokenize(String(input).replace(/…|\.{3,}/gu, ' '), true);
      const target = tokenize(original, false);
      if (words.length === target.length && words.every((w,i) => w.key === target[i].key)) typed = words;
    }
    const reference = tokenize(original, false);
    const blankOnly = !typed.some(word => !word.gap);
    const result = {matches:false, blankOnly, gaps:[], missing:[], extra:[], substitutions:[]};
    if(locate)result.positions=[];
    function locateWord(word){
      if(locate)result.positions.push([word.offset,word.offset+word.text.length]);
    }
    if (blankOnly) {
      const count = typed[0]?.count || 1;
      result.gaps.push({expected:String(original).trim(), count, uncertain:count > 1});
      return result;
    }

    const rows = typed.length, cols = reference.length;
    // A pasted book is outside sentence dictation. Avoid quadratic allocation.
    if ((rows+1)*(cols+1) > 1000000) {
      result.uncompared = true;
      return result;
    }
    const score = Array.from({length:rows+1}, () => new Int32Array(cols+1));
    for (const words of [typed,reference]) {
      words.forEach((word,i) => { if (!word.gap) word.expansions = expansions(word.key,words[i+1]?.key); });
    }
    function isExpansion(word, first, second) {
      if (!word || word.gap || !first || !second || first.gap || second.gap) return false;
      return word.expansions.some(([a,b])=>first.key===a && second.key===b);
    }
    const errorCost = 4;
    // Exact words anchor each blank. Never trade an anchor for a shorter edit
    // list, even if most of the original is still missing from a partial draft.
    const anchor = errorCost * (rows + cols + 1);
    for (let j=cols-1; j>=0; j--) score[rows][j] = score[rows][j+1] + errorCost;
    // gapEnd contains the best boundary only for rows representing explicit blanks.
    const gapEnd = new Map();
    const ambiguousEnd = new Map();
    for (let i=rows-1; i>=0; i--) {
      const a=typed[i], next=score[i+1], row=score[i];
      if (a.gap) {
        const ends = new Uint32Array(cols+1), ambiguous = new Uint8Array(cols+1);
        let bestNonempty = Infinity, bestEnd = cols, ties = false;
        for (let j=cols; j>=0; j--) {
          if (j<cols && next[j+1]<=bestNonempty) {
            ties = next[j+1]===bestNonempty;
            bestNonempty = next[j+1];
            bestEnd = j+1;
          }
          // A real gap prefers one or more words if the surrounding words permit it.
          const empty = 1 + next[j];
          row[j] = Math.min(empty,bestNonempty);
          ends[j] = empty < bestNonempty ? j : bestEnd;
          ambiguous[j] = empty===bestNonempty || (bestNonempty<empty && ties);
        }
        gapEnd.set(i,ends);
        ambiguousEnd.set(i,ambiguous);
        continue;
      }
      row[cols] = next[cols]+errorCost;
      for (let j=cols-1; j>=0; j--) {
        const b=reference[j];
        row[j] = Math.min(next[j+1]+(a.key===b.key?-anchor:errorCost),next[j]+errorCost,row[j+1]+errorCost);
        if (isExpansion(a,b,reference[j+1])) row[j] = Math.min(row[j],next[j+2]-anchor);
        if (isExpansion(b,a,typed[i+1])) row[j] = Math.min(row[j],score[i+2][j+1]-anchor);
      }
    }

    let i=0, j=0;
    while (i<rows || j<cols) {
      const a=typed[i], b=reference[j], cost=score[i][j];
      if (a?.gap) {
        const end = gapEnd.get(i)[j];
        const expected = reference.slice(j,end).map(t=>t.text).join(' ');
        const left = i===0 || (j>0 && typed[i-1].key===reference[j-1].key);
        const right = i===rows-1 || (end<cols && typed[i+1].key===reference[end].key);
        result.gaps.push({expected, count:a.count, uncertain:!expected || a.count>1 || !left || !right || Boolean(ambiguousEnd.get(i)[j])});
        j=end; i++; continue;
      }
      if (a && b && a.key===b.key && cost===score[i+1][j+1]-anchor) { i++; j++; continue; }
      if (isExpansion(a,b,reference[j+1]) && cost===score[i+1][j+2]-anchor) { i++; j+=2; continue; }
      if (isExpansion(b,a,typed[i+1]) && cost===score[i+2][j+1]-anchor) { i+=2; j++; continue; }
      if (a && b && cost===score[i+1][j+1]+errorCost) {
        locateWord(b);result.substitutions.push({typed:a.text,expected:b.text}); i++; j++; continue;
      }
      if (a && cost===score[i+1][j]+errorCost) { result.extra.push(a.text); i++; continue; }
      locateWord(b);result.missing.push(b.text); j++;
    }
    result.matches = !result.gaps.length && !result.missing.length && !result.extra.length && !result.substitutions.length;
    return result;
  }

  const api = {compare};
  if (typeof window !== 'undefined') window.DictationCheck = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
