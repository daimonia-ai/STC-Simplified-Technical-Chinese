// G23: formal documents and customer-facing pages use the written register.
// Spoken words, slang and figures of speech from dictionary/register.yaml go to review, never to errors:
// a quotation, a product name or an interface hint can keep them.
import { isCodeFile, isJsonFile } from './extract.mjs';

// Interface text may be spoken, but slang and figures of speech are out everywhere G23 applies.
const EVERY_SCOPE = new Set(['俚语', '比喻']);

/**
 * Which register entries apply to a file.
 * 'formal': every entry. 'interface': slang and figures of speech only. null: none.
 */
export function registerScope(profile, path = '') {
  if (profile === 'for-document') return 'formal';
  if (profile !== 'for-web-dev') return null;
  // Customer proposals and share pages are checked as for-web-dev (D1) and are HTML, Markdown or text.
  // Script code and JSON hold interface strings: buttons, hints and errors.
  // The file type is a proxy: buttons and <script> strings inside HTML count as page text, and page
  // text written in TSX counts as interface strings unless the caller passes --profile for-document.
  const interfaceStrings = isJsonFile(path) || (isCodeFile(path) && !/\.html?$/i.test(path));
  return interfaceStrings ? 'interface' : 'formal';
}

export function compileRegister(entries = [], scope) {
  if (!scope) return [];
  return entries
    .filter((entry) => scope === 'formal' || EVERY_SCOPE.has(entry.type))
    .flatMap((entry) => entry.word.split(' / ').map((word) => ({ entry, word: word.trim() })))
    // Longer words first, so 多少钱 wins over 钱 at the same place.
    .sort((a, b) => b.word.length - a.word.length);
}

function excepted(text, index, word, exceptions = []) {
  // 购买 and 钱包 are standard words that contain 买 and 钱.
  return exceptions.some((longer) => {
    for (let at = longer.indexOf(word); at >= 0; at = longer.indexOf(word, at + 1)) {
      if (index - at >= 0 && text.startsWith(longer, index - at)) return true;
    }
    return false;
  });
}

const HAN = '\\u4e00-\\u9fff';
// Quoted questions and interview lines are spoken on purpose. The caller already blanks “” and ‘’;
// ASCII quotes around Chinese and corner quotes get the same treatment here (G17 reports the quote style).
// ASCII quotes have no direction, so pair them left to right; a pattern that requires Chinese inside
// would pair the closing quote of "prediction AI" with the opening quote of the next English term.
const OTHER_QUOTES = /"[^"\n]*"|「[^」\n]*」|『[^』\n]*』/g;
const HAS_HAN = new RegExp(`[${HAN}]`);

/** Returns [{ index, match, entry }], sorted by position. Overlapping hits keep the longer word. */
export function registerHits(source, compiled) {
  // An odd count of ASCII quotes on a line usually means an inch mark such as 12"; leave it out of the pairing.
  const paired = source.replace(/[^\n]+/g, (line) => ((line.match(/"/g) ?? []).length % 2 ? line.replace(/(?<=\d)"/g, ' ') : line));
  const text = paired.replace(OTHER_QUOTES, (s) => (s[0] !== '"' || HAS_HAN.test(s) ? ' '.repeat(s.length) : s));
  const hits = [];
  for (const { entry, word } of compiled) {
    if (!word) continue;
    for (let index = text.indexOf(word); index >= 0; index = text.indexOf(word, index + 1)) {
      const end = index + word.length;
      if (excepted(text, index, word, entry.except)) continue;
      if (hits.some((hit) => index < hit.index + hit.match.length && end > hit.index)) continue;
      hits.push({ index, match: word, entry });
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}
