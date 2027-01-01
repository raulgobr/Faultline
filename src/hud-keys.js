// What the player has to press, as it is written on the key. While a gamepad is in
// use, main.js gives the HUD a function that names its buttons instead.
const names={Fire:'Click',Second:'Right click',Move:'WASD',Look:'Mouse',Tools:'1–7',Escape:'Esc',ShiftLeft:'Shift'}
export const keyName=code=>names[code]??code.replace(/^(Key|Digit)/,'')

// Keys that stand in the page itself carry their code: <kbd data-code="KeyM">M</kbd>.
export function renameKeys(name){
  for(const node of document.querySelectorAll('kbd[data-code]')){
    const text=name(node.dataset.code)
    if(node.textContent!==text)node.textContent=text
  }
}
