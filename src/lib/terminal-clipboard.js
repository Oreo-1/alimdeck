// Lets programs in the terminal, such as vim, neovim and tmux, copy to this computer's clipboard.
// They send the text in an escape sequence called OSC 52, which xterm.js ignores by itself.

const COPY = 52;
const QUERY_COPY = '4d73'; // "Ms" in hex: the name of this feature in terminal descriptions

/** `term` is an xterm.js Terminal. `write(text)` puts text on the clipboard. */
export function attachClipboard(term, write) {
  const reply = (text) => term.input(text, false);
  let lastCopy = ''; // base64

  term.parser.registerOscHandler(COPY, (data) => {
    const separator = data.indexOf(';');
    if (separator === -1) return true;
    const target = data.slice(0, separator).replace(/[^a-z0-9]/g, '');
    const content = data.slice(separator + 1).replace(/\s/g, '');

    if (content === '?') {
      // A program wants to paste. It only gets back what was copied in this terminal: the server must not
      // read this computer's clipboard. No answer at all would make vim and neovim wait for one.
      reply(`\x1b]${COPY};${target};${lastCopy}\x1b\\`);
      return true;
    }
    let text;
    try {
      text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(Uint8Array.from(atob(content), (c) => c.charCodeAt(0)));
    } catch {
      return true; // not base64
    }
    if (!text) return true;
    lastCopy = content;
    write(text);
    return true;
  });

  // Programs ask first whether copying works. Newer ones look for 52 in the list of features (the rest
  // is what xterm.js answers), neovim 0.10 asks for "Ms".
  term.parser.registerCsiHandler({ final: 'c' }, ([param]) => {
    if (param) return false;
    reply(`\x1b[?1;2;${COPY}c`);
    return true;
  });
  term.parser.registerDcsHandler({ intermediates: '+', final: 'q' }, (name) => {
    if (name.toLowerCase() !== QUERY_COPY) return false;
    const value = Array.from(`\x1b]${COPY};%p1%s;%p2%s\x07`, (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
    reply(`\x1bP1+r${name}=${value}\x1b\\`);
    return true;
  });
}
