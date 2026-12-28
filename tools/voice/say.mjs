// node say.mjs lines.json   [{out,voice,speed,text}]
import fs from "fs"; import ort from "onnxruntime-node"; import { phonemize } from "phonemizer";
const vocab = JSON.parse(fs.readFileSync("vocab.json")), s = await ort.InferenceSession.create("kokoro.onnx");
if(process.argv[3]) console.log(s.inputNames, s.outputNames);
const fix = p => p.replace(/kəkˈoːɹoʊ/g, "kˈoʊkəɹoʊ").replace(/ʲ/g, "j").replace(/r/g, "ɹ").replace(/x/g, "k").replace(/ɬ/g, "l").replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, " ").replace(/ z(?=[;:,.!?¡¿—…"«»“” ]|$)/g, "z");
async function clip(text, voice, speed){ const parts = text.split(/([;:,.!?—…]+\s*)/), out = []; for(const q of parts){ if(!q) continue; if(/^[;:,.!?—…]/.test(q)) out.push(q); else out.push((await phonemize(q, voice[0] === "a" ? "en-us" : "en")).join(" ")); }
  const ph = fix(out.join("").trim()), ids = [0, ...[...ph].filter(c => c in vocab).map(c => vocab[c]), 0]; if(ids.length > 510) throw "long " + ids.length;
  const v = new Float32Array(fs.readFileSync(`node_modules/kokoro-js/voices/${voice}.bin`).buffer.slice(0)), k = Math.min(Math.max(ids.length - 2, 0), 509) * 256;
  const r = await s.run({ input_ids: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), style: new ort.Tensor("float32", v.slice(k, k + 256), [1, 256]), speed: new ort.Tensor("float32", [speed], [1]) }); return r[s.outputNames[0]].data; }
for(const l of JSON.parse(fs.readFileSync(process.argv[2]))){ const all = [], marks = []; let n = 0; for(const [t, gap] of l.parts){ const a = await clip(t, l.voice, l.speed || 1); marks.push([+(n / 24000).toFixed(2), t]); all.push(a, new Float32Array(Math.round(gap * 24000))); n += a.length + Math.round(gap * 24000); }
  const o = new Float32Array(n); let i = 0; for(const a of all){ o.set(a, i); i += a.length; } fs.writeFileSync(l.out + ".f32", Buffer.from(o.buffer)); fs.writeFileSync(l.out + ".json", JSON.stringify(marks)); console.log(l.out, (n / 24000).toFixed(1) + "s"); }
