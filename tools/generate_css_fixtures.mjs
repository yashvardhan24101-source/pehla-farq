import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = [
  {id:'css-box',title:'The overflowing card',width:200,padding:20,border:10,boxSizing:'content-box'},
  {id:'css-box-compare',title:'A card with border-box',width:200,padding:20,border:10,boxSizing:'border-box'},
  {id:'css-box-transfer',title:'A different sized card',width:160,padding:15,border:5,boxSizing:'border-box'},
];

for (const example of examples) {
  const {id,title,width,padding,border,boxSizing} = example;
  const outerWidth = boxSizing === 'content-box' ? width + 2 * padding + 2 * border : width;
  const contentWidth = boxSizing === 'content-box' ? width : width - 2 * padding - 2 * border;
  const source = ['.card {', `  width: ${width}px;`, `  padding: ${padding}px;`, `  border: ${border}px solid #7954ad;`, `  box-sizing: ${boxSizing};`, '}'];
  const lesson = {
    id,title,language:'css',source:source.join('\n'),
    prompts:{en:'What is the outside width of this card, and why?',hinglish:'Card ki bahar ki width kitni hogi, aur kyun?'},
    checkpoints:[{line:5,variable:'outerWidth',expected:outerWidth}],
    output:String(outerWidth),
    trace:[{line:5,source:source[4],variables:{},objects:{},
      scalars:{contentWidth,outerWidth},
      render:{width,padding,border,boxSizing,outerWidth,contentWidth},output:String(outerWidth)}],
    verification:{engine:'CSS box model; live browser preview independently measures getBoundingClientRect().width',expected:outerWidth},
  };
  writeFileSync(path.join(root,'lessons',id+'.json'),JSON.stringify(lesson,null,2)+'\n');
  console.log(`${id}: expected outside width ${outerWidth}px, content width ${contentWidth}px`);
}
