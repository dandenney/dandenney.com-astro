import { provisional, blank, questions, parse, score, lock } from './ballot.mjs';

const $ = selector => document.querySelector(selector);
const cards = [...document.querySelectorAll('article')];
const key = 'dd.predictions.2027.v1';
const cutoff = Date.parse('2027-01-01T00:00:00-06:00');
const storage = $('#storage');
const message = $('#message');
let ballot = blank();
let previous = null;
let opponent;

try {
  previous = localStorage.getItem(key);
  if (previous !== null) ballot = parse(previous);
  storage.textContent = previous === null ? 'Local only' : 'Restored locally';
} catch {
  storage.textContent = 'Could not restore. Export a copy before leaving.';
}

function save() {
  try {
    if (localStorage.getItem(key) !== previous) {
      storage.textContent = 'Another tab changed the ballot. Export before reloading.';
      return false;
    }
    const json = JSON.stringify(ballot);
    localStorage.setItem(key,json);
    previous = json;
    storage.textContent = 'Saved locally';
    return true;
  } catch {
    storage.textContent = 'Not saved. Export before leaving.';
    return false;
  }
}

function update() {
  const {picks,locked,results} = ballot;
  if (!locked) {
    $('#count').textContent = `${picks.filter(p=>p!==null).length} of 6 entered`;
    return;
  }
  const open = results.filter(r=>r===null).length;
  $('#count').textContent = `${results.length-open} of 6 resolved`;
  if (!opponent) return;
  const mine = score(picks,results);
  const theirs = score(opponent.map(([p])=>p),results);
  const early = results.some((_,i)=>provisional(ballot,i));
  cards.forEach((card,i)=>{card.querySelector('.early').hidden = !provisional(ballot,i);});
  const label = early ? 'Provisional · early entries' : open ? 'Running score' : 'Final score';
  const final = !early && !open;
  let verdict = 'Tie';
  if (mine < theirs) verdict = final ? 'You win' : 'You lead';
  if (mine > theirs) verdict = final ? 'Hermes wins' : 'Hermes leads';
  $('#scores').textContent = mine === null ? (open ? 'Waiting for the first Yes or No.' : 'All void · no contest.') :
    `${label} — You ${mine.toFixed(5)} · Hermes ${theirs.toFixed(5)} · ${verdict}`;
}

async function render(focus=false) {
  const sealed = Boolean(ballot.locked);
  $('#seal').hidden = sealed;
  $('#comparison').hidden = !sealed;
  $('#phase').textContent = sealed ? 'Locked / 2027' : 'Forecasts / 2027';
  if (Date.now() >= cutoff) $('#deadline').textContent = 'Late entry · the 2027 season has started.';
  cards.forEach((card,i)=>{
    const input = card.querySelector('input');
    input.value = ballot.picks[i] ?? '';
    input.readOnly = sealed;
    card.querySelector('.scale').hidden = sealed;
    card.querySelector('.settle').hidden = !sealed;
    card.querySelector('select').value = ballot.results[i] ?? '';
  });
  update();
  if (!sealed) return;
  $('#timestamp').textContent = `Locked ${new Date(ballot.locked).toLocaleString()} · ${Date.parse(ballot.locked) >= cutoff ? 'Late entry' : 'On time'}`;
  if (focus) $('#comparison').focus();
  try {
    const {reveal} = await import('./sealed.mjs');
    opponent = reveal(ballot);
    cards.forEach((card,i)=>{
      const [chance,why] = opponent[i];
      const note = card.querySelector('.note');
      note.querySelector('strong').textContent = `Hermes · ${chance}% Yes`;
      note.querySelector('p').textContent = why;
      note.hidden = false;
    });
    update();
  } catch {
    $('#scores').textContent = 'Could not load the envelope. Export your ballot, then reload online.';
  }
}

cards.forEach((card,i)=>{
  const input = card.querySelector('input');
  function edit() {
    if (ballot.locked) return;
    ballot.picks[i] = input.validity.valid ? input.valueAsNumber : null;
    save();
    update();
  }
  input.addEventListener('input',edit);
  card.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{
    if (ballot.locked) return;
    input.value = button.value;
    edit();
  }));
  card.querySelector('select').addEventListener('change',event=>{
    if (!ballot.locked) return;
    const v = event.target.value;
    ballot.entered[i] = v === '' ? null : new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago'}).format(new Date());
    ballot.results[i] = v === '' ? null : v === 'void' ? v : Number(v);
    save();
    update();
  });
});

$('form').addEventListener('submit',event=>{
  event.preventDefault();
  if (ballot.locked) return;
  if (!confirm('Lock all six forecasts? You won’t be able to edit them after seeing Hermes.')) return;
  ballot.picks = cards.map(card=>card.querySelector('input').valueAsNumber);
  ballot = lock(ballot);
  if (!save()) alert('The lock is only in this tab. Export your locked ballot now.');
  render(true);
});
$('#download').addEventListener('click',()=>{
  const a = document.createElement('a');
  a.download = `predictions-2027-${ballot.locked?'locked':'draft'}.json`;
  a.href = URL.createObjectURL(new Blob([JSON.stringify(ballot,null,2)],{type:'application/json'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
});
$('#upload').addEventListener('click',()=>$('#file').click());
$('#file').addEventListener('change',async event=>{
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  message.textContent = '';
  try {
    if (file.size > 16384) throw Error();
    const next = parse(await file.text());
    if (ballot.locked && (next.locked !== ballot.locked || next.picks.some((p,i)=>p!==ballot.picks[i]))) {
      message.textContent = 'Already locked. Import only updates from this same locked ballot.';
      return;
    }
    if (!confirm(`Replace this ballot and its results with the imported ${next.locked?'locked ballot':'draft'}?`)) return;
    ballot = next;
    save();
    render(true);
  } catch {
    message.textContent = 'Not a valid ballot for this edition. Choose an exported 2027 JSON file.';
  }
});
render();
