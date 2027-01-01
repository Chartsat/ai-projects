// Τηλεχειριστήριο -> ονόματα πλήκτρων. Το παρατεταμένο OK γίνεται 'hold'.
const CODES = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'enter', 10009: 'back', 27: 'back', 8: 'back', 415: 'play', 19: 'pause', 10252: 'playpause', 179: 'playpause', 413: 'stop', 417: 'ff', 412: 'rw', 10232: 'rw', 10233: 'ff', 427: 'chup', 428: 'chdown', 33: 'chup', 34: 'chdown', 457: 'info', 458: 'guide', 10073: 'list', 10190: 'prev', 403: 'red', 404: 'green', 405: 'yellow', 406: 'blue', 10182: 'exit' };
const DEVKEYS = { g: 'guide', i: 'info', l: 'list', c: 'hold', ' ': 'playpause' };
const HOLD = 520;
export function initInput(dispatch) {
  if (window.tizen && tizen.tvinputdevice) {
    ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind', 'MediaTrackPrevious', 'MediaTrackNext', 'ChannelUp', 'ChannelDown', 'ChannelList', 'PreviousChannel', 'Info', 'Guide', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
      .forEach((k) => { try { tizen.tvinputdevice.registerKey(k); } catch (e) { /* το τηλεχειριστήριο δεν το έχει */ } });
  }
  let timer = null; let held = false; let down = false;
  document.addEventListener('keydown', (e) => {
    const typing = e.target && e.target.tagName === 'INPUT';
    const code = e.keyCode;
    if (typing) {
      if (code === 65376 || code === 13) { e.preventDefault(); dispatch('ime-done', e); } else if (code === 65385 || code === 10009 || code === 27) { e.preventDefault(); dispatch('ime-cancel', e); } else if (code === 40 || code === 38) { e.preventDefault(); dispatch(CODES[code], e); }
      return;
    }
    let k = CODES[code];
    if (!k && code >= 48 && code <= 57) k = 'd' + (code - 48);
    if (!k && code >= 96 && code <= 105) k = 'd' + (code - 96);
    if (!k && !window.tizen) k = DEVKEYS[e.key];
    if (!k || k === 'exit') return;
    e.preventDefault();
    if (k === 'enter') {
      if (down) return;
      down = true; held = false;
      timer = setTimeout(() => { held = true; dispatch('hold', e); }, HOLD);
      return;
    }
    dispatch(k, e);
  });
  document.addEventListener('keyup', (e) => {
    if (e.keyCode !== 13) return;
    const was = down; down = false; clearTimeout(timer);
    if (was && !held && !(e.target && e.target.tagName === 'INPUT')) dispatch('enter', e);
  });
  window.addEventListener('blur', () => { down = false; clearTimeout(timer); });
}
