import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const page=readFileSync(new URL('../app/page.tsx',import.meta.url),'utf8');
const readme=readFileSync(new URL('../README.md',import.meta.url),'utf8');
const routes=[...page.matchAll(/href:'(\/[\w-]+)'/g)].map(m=>m[1]);
assert(routes.length>0,'no games found in the GAMES list of app/page.tsx');

const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty','twenty-one','twenty-two','twenty-three','twenty-four','twenty-five','twenty-six','twenty-seven','twenty-eight','twenty-nine','thirty','thirty-one','thirty-two','thirty-three','thirty-four','thirty-five','thirty-six','thirty-seven','thirty-eight','thirty-nine','forty','forty-one','forty-two','forty-three','forty-four','forty-five','forty-six','forty-seven','forty-eight','forty-nine','fifty','fifty-one','fifty-two','fifty-three','fifty-four','fifty-five','fifty-six','fifty-seven','fifty-eight','fifty-nine','sixty','sixty-one','sixty-two','sixty-three','sixty-four','sixty-five','sixty-six','sixty-seven','sixty-eight','sixty-nine','seventy','seventy-one','seventy-two','seventy-three','seventy-four','seventy-five','seventy-six','seventy-seven','seventy-eight','seventy-nine','eighty', 'eighty-one','eighty-two','eighty-three','eighty-four','eighty-five','eighty-six','eighty-seven','eighty-eight','eighty-nine','ninety','ninety-one','ninety-two','ninety-three','ninety-four','ninety-five','ninety-six','ninety-seven','ninety-eight','ninety-nine','one hundred','one hundred and one','one hundred and two','one hundred and three','one hundred and four','one hundred and five','one hundred and six','one hundred and seven','one hundred and eight','one hundred and nine','one hundred and ten','one hundred and eleven','one hundred and twelve','one hundred and thirteen','one hundred and fourteen','one hundred and fifteen','one hundred and sixteen','one hundred and seventeen','one hundred and eighteen','one hundred and nineteen','one hundred and twenty','one hundred and twenty-one','one hundred and twenty-two','one hundred and twenty-three','one hundred and twenty-four','one hundred and twenty-five','one hundred and twenty-six','one hundred and twenty-seven','one hundred and twenty-eight','one hundred and twenty-nine','one hundred and thirty','one hundred and thirty-one','one hundred and thirty-two','one hundred and thirty-three','one hundred and thirty-four','one hundred and thirty-five','one hundred and thirty-six','one hundred and thirty-seven','one hundred and thirty-eight','one hundred and thirty-nine','one hundred and forty','one hundred and forty-one','one hundred and forty-two','one hundred and forty-three','one hundred and forty-four','one hundred and forty-five','one hundred and forty-six','one hundred and forty-seven','one hundred and forty-eight','one hundred and forty-nine','one hundred and fifty','one hundred and fifty-one','one hundred and fifty-two','one hundred and fifty-three', 'one hundred and fifty-four', 'one hundred and fifty-five', 'one hundred and fifty-six', 'one hundred and fifty-seven','one hundred and fifty-eight','one hundred and fifty-nine','one hundred and sixty','one hundred and sixty-one','one hundred and sixty-two','one hundred and sixty-three','one hundred and sixty-four','one hundred and sixty-five','one hundred and sixty-six'];
const count=words[routes.length]??String(routes.length);
assert(readme.includes(`A collection of ${count} original browser games`),`README intro must say "${count}" games`);

const rows=[...readme.matchAll(/^\| (\d{2,3}) \| .+? \| `(\/[\w-]+)` \|/gm)];
assert.deepEqual(rows.map(m=>m[2]),routes,'README games table must list every route in app/page.tsx GAMES, in arcade order');

const headings=[...readme.matchAll(/^### (\d{2,3}) · .+ \(`(\/[\w-]+)`\)$/gm)];
assert.deepEqual(headings.map(m=>m[2]),routes,'README must have one "### NN · Title (`/route`)" section per game, in arcade order');
headings.forEach((m,i)=>{
 const n=String(i+1).padStart(2,'0');
 assert.equal(m[1],n,`${m[2]} section should be numbered ${n}`);
 assert.equal(rows[i][1],n,`${m[2]} table row should be numbered ${n}`);
 const body=readme.slice(m.index+m[0].length,headings[i+1]?.index??readme.indexOf('\n## ',m.index));
 for(const label of ['**Play:**','**Controls:**','**Tests:**','**Docs:**'])assert(body.includes(label),`${m[2]} section is missing ${label}`);
});

// every game sits on at least one genre shelf for the menu's filter, and nothing is on a shelf that isn't a game
const genres=readFileSync(new URL('../app/arcade-genres.ts',import.meta.url),'utf8');
const shelved=[...genres.matchAll(/^ '(\/[\w-]+)': \[('\w+'(?:, '\w+')*)\],$/gm)].map(m=>m[1]);
assert.deepEqual([...shelved].sort(),[...routes].sort(),'app/arcade-genres.ts must give every game in GAMES a genre, and only those');

console.log(`README documents all ${routes.length} arcade games in order with Play, Controls, Tests and Docs.`);
