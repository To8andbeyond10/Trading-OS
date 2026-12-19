import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import * as scoring from "../public/forward-score.mjs";

test("Volatility Desk scores only live updates and cancels pending outcomes on coin switch", async () => {
  const html = await readFile(new URL("../public/intelligence.html", import.meta.url), "utf8");
  const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
    .replace(/import[\s\S]*?from "\.\/forward-score\.mjs";/, "");
  const nodes = new Map(), sockets = [], timers = [], storage = new Map();
  function node() {
    return {textContent:"", value:"", children:[], append(...c){this.children.push(...c);},
      replaceChildren(...c){this.children=c;}, setAttribute(){}};
  }
  const document = {hidden:false, addEventListener(){}, createElement:node,
    getElementById(id){ if (!nodes.has(id)) nodes.set(id,node()); return nodes.get(id); }};
  document.getElementById("seek").value = "12";
  let now = 1800000;
  const context = {
    ...scoring, step:scoring.stepMs, scoringVersion:scoring.version, document,
    window:{addEventListener(){}}, Date:class extends Date { static now(){return now;} },
    localStorage:{getItem(k){return storage.get(k);},setItem(k,v){storage.set(k,v);}},
    setInterval(f){timers.push(f);}, AbortSignal,
    WebSocket:class {constructor(){sockets.push(this);} send(){} close(){}},
    async fetch(url) {
      return {ok:true, async json(){
        if (!url.startsWith("/api/tape")) return [];
        return Array.from({length: 451}, (_, i) => [now - 2250000 + i * 5000,
          100 + 0.2 * Math.sin(i * 0.47) + 0.1 * Math.cos(i * 0.29)]);
      }};
    },
  };
  runInNewContext(script,context);
  await new Promise(setImmediate);
  const get = (id) => document.getElementById(id);
  const key = "tos-forward-" + scoring.version + "-SOL";
  const read = () => JSON.parse(storage.get(key) || "[]");
  assert.equal(read().length,0, "REST seed is not a live forecast");
  const send = (type, stamp, price) => sockets[0].onmessage({data: JSON.stringify({
    channel:"trade", type, data:[{symbol:"SOL/USD",timestamp:new Date(stamp).toISOString(),price}],
  })});
  now += 5100;
  send("update",now-10,101);
  assert.equal(read().length,1);
  now += 2100;
  send("snapshot",now-10,120); // Snapshot must not count, although it updates the chart.
  now += 2500;
  send("update",now-10,102);
  now += 2500;
  timers.at(-1)();
  assert.equal(read()[0].targets[0].actual,102);
  assert.match(get("score-note").textContent,/No live/);
  get("markets").children.find(x => x.textContent === "BTC").onclick();
  assert.equal(read()[0].targets[0].actual,102);
  assert.equal(read()[0].targets[3].actual,null);
  assert.equal(read()[0].targets[3].done,true);
  assert.equal(get("download-score").disabled,true);
});
