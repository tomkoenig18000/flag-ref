const { boot, quickGame } = require('./harness');
const fpFinish = (x) => { x.click('[data-act="fpScore"][data-to="0"][data-score="4"]'); x.click('[data-act="fpScore"][data-to="1"][data-score="5"]'); x.slide('[data-slide="finish"]'); return x; };
const out = [];
const ok = (name, cond, extra) => out.push((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : ''));
// 1 new game over in-progress asks first
let a = quickGame(boot()); a.click('[data-act="menu"]'); a.click('[data-act="goHome"]');
a.click('[data-act="newGame"]'); ok('newGame confirm shown', /Start a new game\?/.test(a.modal() || ''), a.modal());
a.click('[data-act="close"]'); ok('cancel keeps game', a.state().current && a.state().current.status === 'live');
a.click('[data-act="newGame"]'); a.slide('[data-slide="newGameConfirm"]'); ok('confirm starts setup', a.screen() === 'setup' && a.state().current.status === 'setup');
// 2 cancel on setup discards the half-made game
a.type('name0', 'Half'); a.click('[data-act="goHome"]'); ok('cancel discards setup game', a.state().current === null && a.screen() === 'home');
// 3 delete by id removes the right game
a = boot(); for (const n of ['One','Two','Three']) { a = quickGame(a, { a: n, b: 'X' }); a.advance(40*60000); a.slide('[data-slide="startHalf2"]'); a.advance(19*60000 + 500); a.click('#clock'); a.advance(60500); fpFinish(a); a.advance(1000); }
const two = a.state().games.find(g => g.teams[0].name === 'Two');
a.click(`[data-act="viewGame"][data-id="${two.id}"]`); a.click('[data-act="deleteSaved"]'); a.slide('[data-slide="deleteSavedConfirm"]');
ok('deleted exactly Two', a.state().games.map(g => g.teams[0].name).join(',') === 'Three,One', a.state().games.map(g => g.teams[0].name));
ok('unique ids', new Set(a.state().games.map(g => g.id)).size === 2);
// 4 set clock from menu at halftime sets 2nd-half clock without reviving
a = quickGame(boot(), { halfMin: 2 }); a.advance(2*60000+300); ok('halftime banner', /Halftime/.test(a.modal()||''));
a.click('[data-act="close"]'); a.click('[data-act="menu"]'); a.click('[data-act="adjustClock"]'); a.type('setMin','1'); a.type('setSec','30'); a.slide('[data-slide="applyClock"]');
ok('menu set clock keeps halftime', a.state().current.status === 'halftime' && a.clock() === '1:30', [a.state().current.status, a.clock()]);
a.click('#clock'); a.slide('[data-slide="startHalf2"]'); ok('2nd half starts from the set clock', a.state().current.half === 2 && a.clock() === '1:30', a.clock());
// 5 set clock from the banner revives the 1st half
a = quickGame(boot(), { halfMin: 2 }); a.advance(2*60000+300); a.click('[data-act="adjustClockRevive"]'); a.type('setMin','0'); a.type('setSec','25'); a.slide('[data-slide="applyClock"]');
ok('banner set clock revives 1st half', a.state().current.status === 'live' && a.state().current.half === 1 && a.clock() === '0:25', [a.state().current.status, a.clock()]);
// 6 expiry while a sheet is open: banner waits, then appears on close
a = quickGame(boot(), { halfMin: 1 }); a.advance(55000); a.click('[data-act="menu"]'); a.click('[data-act="adjustScore"]'); a.advance(10000);
ok('sheet not replaced by expiry', /Adjust score/.test(a.modal()||''), a.modal()); a.click('[data-act="adj"][data-team="0"][data-d="1"]');
a.slide('[data-slide="adjustApply"]'); ok('banner shows after close', /Halftime/.test(a.modal()||'') && a.state().current.teams[0].score === 1, a.modal());
a.click('[data-act="close"]'); ok('Not yet does not re-open', a.modal() === null);
// 7 expiry with conversion locked → banner after conversion
a = quickGame(boot(), { halfMin: 1 }); a.advance(58000); a.click('[data-act="touchdown"][data-team="1"]'); a.advance(5000); a.slide('[data-slide="conv"][data-pts="1"]');
ok('banner after conversion', /Halftime/.test(a.modal()||'') && a.scores()[1] === 7, [a.modal(), a.scores()]);
// 8 rules from setup preserve inputs (harness now picks visible button)
a = boot(); a.click('[data-act="newGame"]'); a.type('name0','Keep'); a.click('[data-act="rules"]'); ok('rules opens from setup', /Quick rules/.test(a.modal()||'')); a.click('[data-act="close"]'); ok('setup input kept', a.document.getElementById('name0').value === 'Keep');
// 9 full game + relaunch still fine, no errors
a = quickGame(boot()); a.advance(40*60000); a.slide('[data-slide="startHalf2"]'); a.advance(19*60000 + 500); a.click('#clock'); a.advance(60500); fpFinish(a); const b = a.relaunch();
ok('relaunch home with 1 game', b.screen() === 'home' && b.state().games.length === 1);
ok('no errors', a.errors().length === 0 && b.errors().length === 0, a.errors().concat(b.errors()));
console.log(out.join('\n'));
// round-2 review regressions
{
  // banner does not reopen spuriously after goHome/resume when a half ended behind the menu
  let c = quickGame(boot(), { halfMin: 1 }); c.advance(58000); c.click('[data-act="menu"]'); c.advance(3000);
  c.click('[data-act="goHome"]'); c.click('[data-act="resume"]'); const first = /Halftime/.test(c.modal()||'');
  c.click('[data-act="close"]'); const reopened = c.modal() !== null;
  console.log((first && !reopened ? 'PASS' : 'FAIL') + ' no spurious banner reopen — ' + JSON.stringify([first, reopened]));
  // finish without cloud queues the game for upload and persists that
  let d = quickGame(boot()); d.advance(40*60000); d.slide('[data-slide="startHalf2"]'); d.advance(19*60000 + 500); d.click('#clock'); d.advance(60500); fpFinish(d);
  const st = d.state(); console.log((st.unsyncedGames.length === 1 && st.games[0].id === st.unsyncedGames[0] ? 'PASS' : 'FAIL') + ' finish queued for upload — ' + JSON.stringify(st.unsyncedGames));
  console.log((d.errors().length + c.errors().length === 0 ? 'PASS' : 'FAIL') + ' no errors r2');
}
// slide-to-confirm
{
  let e = quickGame(boot()); e.advance(5000);
  e.click('#clock'); console.log((e.state().current.clock.since !== null ? 'PASS' : 'FAIL') + ' tap does not stop a running clock — ' + e.toast());
  e.slide('#stopSlide', 40); console.log((e.state().current.clock.since !== null ? 'PASS' : 'FAIL') + ' short slide does not stop');
  e.slide('#stopSlide'); console.log((e.state().current.clock.since === null && e.document.getElementById('stopSlide').hidden ? 'PASS' : 'FAIL') + ' full slide stops and hides the slider');
  e.click('#clock'); console.log((e.state().current.clock.since !== null && !e.document.getElementById('stopSlide').hidden ? 'PASS' : 'FAIL') + ' tap starts again, slider back');
  e.key('Space'); console.log((e.state().current.clock.since === null ? 'PASS' : 'FAIL') + ' clicker key still stops immediately');
  e.click('#clock'); e.click('[data-act="touchdown"][data-team="1"]'); e.slide('[data-slide="conv"][data-pts="2"]', 30);
  console.log((e.state().current.pending && e.scores()[1] === 6 ? 'PASS' : 'FAIL') + ' short conversion slide does nothing');
  e.slide('[data-slide="conv"][data-pts="2"]'); console.log((!e.state().current.pending && e.scores()[1] === 8 && e.modal() === null ? 'PASS' : 'FAIL') + ' full conversion slide confirms 2 pts');
  // stop time: tap stops directly, no slider
  e.advance(20*60000); e.slide('[data-slide="startHalf2"]'); e.advance(19*60000+5000); e.click('[data-act="hideAlert"]');
  console.log((e.document.getElementById('stopSlide').hidden && e.clockState().state === 'stoptime' ? 'PASS' : 'FAIL') + ' no slider in stop time');
  console.log((e.state().current.clock.since === null && e.state().current.clock.remaining === 60000 ? 'PASS' : 'FAIL') + ' clock auto-stopped at exactly 1:00 (within 14)');
  e.click('#clock'); console.log((e.state().current.clock.since !== null ? 'PASS' : 'FAIL') + ' tap restarts after the 1:00 stop');
  e.click('#clock'); console.log((e.state().current.clock.since === null ? 'PASS' : 'FAIL') + ' tap stops in stop time');
  { let u = quickGame(boot()); u.click('[data-act="touchdown"][data-team="1"]'); u.slide('[data-slide="conv"][data-pts="2"]'); u.click('[data-act="touchdown"][data-team="1"]'); u.slide('[data-slide="conv"][data-pts="2"]'); u.click('[data-act="touchdown"][data-team="1"]'); u.slide('[data-slide="conv"][data-pts="2"]');
    u.advance(20*60000); u.slide('[data-slide="startHalf2"]'); u.advance(19*60000+5000);
    console.log((u.state().current.clock.since !== null ? 'PASS' : 'FAIL') + ' up by more than 14: clock runs through 1:00'); }
  console.log((e.errors().length === 0 ? 'PASS' : 'FAIL') + ' no errors slide');
}
// v14: staged adjustments, undo sheet, halftime slide
{
  let f = quickGame(boot()); f.click('[data-act="touchdown"][data-team="0"]'); f.slide('[data-slide="conv"][data-pts="1"]');
  f.click('[data-act="menu"]'); f.click('[data-act="adjustScore"]'); f.click('[data-act="adj"][data-team="1"][data-d="1"]'); f.click('[data-act="adj"][data-team="1"][data-d="1"]'); f.click('[data-act="adj"][data-team="0"][data-d="-1"]');
  console.log((f.scores().join(',') === '7,0' ? 'PASS' : 'FAIL') + ' staged taps do not change the board yet — ' + f.scores());
  f.click('[data-act="close"]'); console.log((f.scores().join(',') === '7,0' && f.state().current.log.length === 2 ? 'PASS' : 'FAIL') + ' cancel discards staged');
  f.click('[data-act="menu"]'); f.click('[data-act="adjustScore"]'); f.click('[data-act="adj"][data-team="1"][data-d="1"]'); f.click('[data-act="adj"][data-team="1"][data-d="1"]'); f.click('[data-act="adj"][data-team="0"][data-d="-1"]'); f.slide('[data-slide="adjustApply"]');
  const lg = f.state().current.log; console.log((f.scores().join(',') === '6,2' && lg.length === 4 && lg[2].pts === -1 && lg[3].pts === 2 ? 'PASS' : 'FAIL') + ' slide applies net adjustments as log entries — ' + JSON.stringify([f.scores(), lg.slice(2).map(e => [e.team, e.pts])]));
  f.click('[data-act="undo"]'); console.log((/Undo last play/.test(f.modal()||'') && f.scores().join(',') === '6,2' ? 'PASS' : 'FAIL') + ' undo opens a sheet, changes nothing yet');
  f.click('[data-act="close"]'); console.log((f.modal() === null && f.state().current.log.length === 4 ? 'PASS' : 'FAIL') + ' keep it');
  f.click('[data-act="undo"]'); f.slide('[data-slide="undoConfirm"]'); console.log((f.scores().join(',') === '6,0' && f.state().current.log.length === 3 ? 'PASS' : 'FAIL') + ' slide undoes — ' + f.scores());
  // halftime: tap shows banner, slide starts
  f.advance(20*60000+300); f.click('[data-act="close"]'); f.click('#clock'); console.log((/Halftime/.test(f.modal()||'') && f.state().current.status === 'halftime' ? 'PASS' : 'FAIL') + ' clock tap at halftime opens the banner, does not start');
  f.slide('[data-slide="startHalf2"]'); console.log((f.state().current.half === 2 && f.state().current.clock.since !== null ? 'PASS' : 'FAIL') + ' slide starts 2nd half');
  // set clock via slide; end game via confirm slide
  f.click('[data-act="menu"]'); f.click('[data-act="adjustClock"]'); f.type('setMin','0'); f.type('setSec','45'); f.slide('[data-slide="applyClock"]'); console.log((f.clock() === '0:45' && f.state().current.clock.since === null ? 'PASS' : 'FAIL') + ' set clock slide applies — ' + f.clock());
  f.click('[data-act="menu"]'); f.click('[data-act="endHalf"]'); f.slide('[data-slide="endHalfConfirm"]', 30); console.log((f.state().current.status === 'live' ? 'PASS' : 'FAIL') + ' short slide does not end game');
  f.slide('[data-slide="endHalfConfirm"]'); console.log((f.state().current.status === 'over' && /Final/.test(f.modal()||'') ? 'PASS' : 'FAIL') + ' full slide ends game');
  fpFinish(f); console.log((f.screen() === 'home' && f.state().games.length === 1 ? 'PASS' : 'FAIL') + ' finish slide saves');
  console.log((f.errors().length === 0 ? 'PASS' : 'FAIL') + ' no errors v14');
}
// v15: fair play
{
  const P = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
  let h = quickGame(boot(), { halfMin: 1 }); h.advance(61000); h.slide('[data-slide="startHalf2"]'); h.advance(61000);
  P(/Final/.test(h.modal()||'') && !h.document.querySelector('#sheet [data-slide="finish"]') && /Finish without them/.test(h.modal()), 'final banner: no finish slide until both ratings');
  h.click('[data-act="fpScore"][data-to="0"][data-score="3"]');
  P(!h.document.querySelector('#sheet [data-slide="finish"]') && h.state().current.fairPlay[0].score === 3, 'one rating saved, still no slide');
  h.document.getElementById('fpNote0').value = 'Great sports'; h.document.getElementById('fpNote0').dispatchEvent(new h.window.Event('input', { bubbles: true }));
  const h2 = h.relaunch(); h2.advance(300);
  P(/Final/.test(h2.modal()||'') && h2.state().current.fairPlay[0].score === 3 && h2.state().current.fairPlay[0].note === 'Great sports' && h2.document.querySelector('#sheet [data-act="fpScore"][data-to="0"][data-score="3"]').getAttribute('aria-pressed') === 'true', 'rating + comment survive relaunch and re-render');
  h2.click('[data-act="fpScore"][data-to="1"][data-score="5"]');
  P(!!h2.document.querySelector('#sheet [data-slide="finish"]') && !h2.document.querySelector('#finishWrap .hint'), 'second rating reveals the finish slide and drops the hint');
  h2.click('[data-act="fpScore"][data-to="1"][data-score="5"]');
  P(!h2.document.querySelector('#sheet [data-slide="finish"]') && h2.state().current.fairPlay[1].score === null, 'tapping the same score clears it and hides the slide');
  h2.click('[data-act="fpScore"][data-to="1"][data-score="2"]'); h2.slide('[data-slide="finish"]');
  const saved = h2.state().games[0];
  P(h2.screen() === 'home' && saved.fairPlay[0].score === 3 && saved.fairPlay[0].note === 'Great sports' && saved.fairPlay[1].score === 2, 'fair play saved with the game');
  h2.click(`[data-act="viewGame"][data-id="${saved.id}"]`);
  P(/Fair play/.test(h2.modal()) && /Great sports/.test(h2.modal()), 'past game shows fair play');
  h2.click('[data-act="shareSaved"]'); P(/Fair play \(1–5\)/.test(h2.window.__clipboard) && /Tigers: 3  "Great sports"/.test(h2.window.__clipboard), 'share text includes fair play');
  // finish without scores → confirm slide
  let k = quickGame(boot(), { halfMin: 1 }); k.advance(61000); k.slide('[data-slide="startHalf2"]'); k.advance(61000);
  k.click('[data-act="finishWithoutFP"]'); P(/Finish without fair play/.test(k.modal()||''), 'finish-without opens a confirm');
  k.slide('[data-slide="finish"]'); P(k.screen() === 'home' && k.state().games[0].fairPlay[0].score === null, 'confirm slide finishes with empty ratings');
  P(h.errors().length + h2.errors().length + k.errors().length === 0, 'no errors v15');
}
// v22: time-outs, conversion score bar, stop-time colours, typing history
{
  const P = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
  let t = quickGame(boot(), { halfMin: 2 });
  P(t.document.getElementById('name0') && t.document.getElementById('name0').value === 'Tigers', 'setup input survives the fresh-copy swap');
  t.advance(10000); t.click('[data-act="timeoutAsk"][data-team="0"]');
  P(/time-out/i.test(t.modal() || '') && t.state().current.clock.since !== null, 'time-out tap only opens a sheet');
  t.slide('[data-slide="timeoutTake"]');
  P(t.state().current.clock.since === null && t.state().current.tos[0][0] === true && t.state().current.log[0].type === 'timeout', 'time-out slide stops the clock and is logged');
  P(!!t.document.querySelector('[data-slide="tbApply"]'), 'time-out slide opens the add-time-back screen');
  { const before = t.state().current.clock.remaining; t.click('[data-act="tbAdd"]'); t.click('[data-act="tbAdd"]'); t.click('[data-act="tbAdd"]');
    t.slide('[data-slide="tbApply"]');
    P(t.state().current.clock.remaining === before + 3000 && t.state().current.clock.since === null, '+1 s taps are staged, slide adds them back and clock stays stopped'); }
  P(t.document.getElementById('toBtn0').disabled && !t.document.getElementById('toBtn1').disabled, 'used time-out disabled, other team still has one');
  t.click('[data-act="undo"]'); t.slide('[data-slide="undoConfirm"]');
  P(t.state().current.tos[0][0] === false && !t.document.getElementById('toBtn0').disabled, 'undo gives the time-out back');
  t.click('[data-act="timeoutAsk"][data-team="0"]'); t.slide('[data-slide="timeoutTake"]'); t.click('[data-act="tbSkip"]');
  t.click('#clock'); t.advance(2 * 60000 + 300); t.slide('[data-slide="startHalf2"]');
  P(!t.document.getElementById('toBtn0').disabled, 'time-outs refresh for the 2nd half');
  P(/kicks off/.test(t.document.getElementById('clockPre').textContent), '2nd-half kickoff team shown in the first minute');
  t.click('[data-act="touchdown"][data-team="1"]');
  P(!!t.document.getElementById('convBar') && /6/.test(t.document.getElementById('convBar').textContent), 'conversion sheet shows score and clock');
  t.slide('[data-slide="conv"][data-pts="1"]');
  P(t.errors().length === 0, 'no errors v22');
}
// v24: every dismissable sheet has a pinned ✕; locked conversion sheet does not
{
  const P = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
  let v = quickGame(boot(), { halfMin: 1 }); v.advance(61000); v.slide('[data-slide="startHalf2"]'); v.advance(61000);
  v.click('[data-act="fpScore"][data-to="0"][data-score="4"]'); v.click('[data-act="fpScore"][data-to="1"][data-score="5"]'); v.slide('[data-slide="finish"]');
  const id = v.state().games[0].id;
  v.click('[data-act="newGame"]'); v.type('name0', 'Live'); v.type('name1', 'Two'); v.click('#kick0'); v.click('[data-act="toReady"]'); v.click('[data-act="startGame"]');
  v.click('[data-act="menu"]'); v.click('[data-act="goHome"]');
  v.click(`[data-act="viewGame"][data-id="${id}"]`);
  const x = v.document.querySelector('#sheet > .sheet-x');
  P(!!x, 'past-game viewer has a pinned close button');
  x.click(); P(v.modal() === null && v.screen() === 'home', '✕ closes the viewer');
  v.click('[data-act="resume"]'); v.click('[data-act="touchdown"][data-team="0"]');
  P(!v.document.querySelector('#sheet .sheet-x'), 'locked conversion sheet has no ✕');
  P(v.errors().length === 0, 'no errors v24');
}
// v25: kickoff buttons follow flag colours
{
  const k = boot(); k.click('[data-act="newGame"]'); k.click('#kick0');
  const c = () => [k.document.getElementById('kick0').className, k.document.getElementById('kick1').className].join(',');
  console.log((c() === 'yellow,blue' ? 'PASS ' : 'FAIL ') + 'kickoff buttons coloured by flag — ' + c());
  k.click('[data-act="setFlag"][data-team="0"][data-flag="blue"]');
  console.log((c() === 'blue,yellow' && k.errors().length === 0 ? 'PASS ' : 'FAIL ') + 'kickoff colours follow a flag swap — ' + c());
}
// v31: +2 (safety / conversion return) and scrimmage
{
  const P = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
  let t = quickGame(boot(), { halfMin: 2 });
  t.click('[data-act="twoAsk"][data-team="1"]');
  P(/Safety/.test(t.modal() || '') && t.state().current.teams[1].score === 0 && t.state().current.log.length === 0, '+2 tap only opens a sheet');
  t.slide('[data-slide="twoScore"][data-kind="safety"]');
  P(t.state().current.teams[1].score === 2 && t.state().current.log[0].type === 'safety' && t.state().current.clock.since !== null, 'safety slide adds 2, logs it, leaves the clock running');
  P(!t.modal() || !/Conversion return/.test(t.modal()), '+2 sheet is safety only');
  t.click('[data-act="touchdown"][data-team="1"]'); t.slide('[data-slide="convReturn"]');
  { const c = t.state().current; P(c.teams[0].score === 2 && c.teams[1].score === 8 && c.log[2].type === 'ret2' && c.log[2].team === 0 && !c.pending, 'conversion return slide: defense gets 2, TD team keeps 6, pending cleared'); }
  t.click('[data-act="undo"]'); t.slide('[data-slide="undoConfirm"]');
  { const c = t.state().current; P(c.teams[0].score === 0 && c.pending && c.pending.team === 1, 'undoing a conversion return reopens the conversion choice'); }
  t.click('[data-act="undoTD"]');
  t.click('[data-act="undo"]'); t.slide('[data-slide="undoConfirm"]');
  P(t.state().current.teams[0].score === 0 && !t.state().current.pending, 'undo removes the conversion return without reopening the conversion sheet');
  P(t.errors().length === 0, 'no errors +2');
  let s = boot(); s.click('[data-act="newGame"]'); s.click('[data-act="setScrimmage"][data-v="1"]');
  P(s.state().current.scrimmage === true, 'scrimmage toggle on setup');
}
// v36: jersey deduction (-2 per player without a jersey, after the deadline week)
{
  const P = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
  const WK4 = Date.UTC(2026, 9, 20, 19, 0, 0);   // Tue Oct 20 2026 = Week 4
  const J = (x, id) => x.document.getElementById(id);
  let a = boot(); a.click('[data-act="newGame"]');   // harness default is Week 2
  P(J(a, 'jersey0').disabled && /deadline/.test(J(a, 'jerseyHint').textContent), 'before the deadline the jersey menus are disabled with an explanation');
  a.pick('jerseyWeek', 1);
  P(!J(a, 'jersey0').disabled && a.state().settings.jerseyWeek === 1, 'deadline week is adjustable and enables the menus');
  let b = quickGame(boot({ now: WK4 }), { jersey: [2, 1] });
  { const c = b.state().current; P(c.teams[0].score === -4 && c.teams[1].score === -2 && c.log.length === 2 && c.log[0].type === 'jersey' && c.log[0].pts === -4, 'week 4: 2 players and 1 player without jerseys start at -4 and -2, logged'); }
  b.click('[data-act="touchdown"][data-team="0"]'); b.slide('[data-slide="conv"][data-pts="1"]');
  P(b.state().current.teams[0].score === 3, 'scoring continues from the deduction (-4 + 7)');
  b.click('[data-act="menu"]'); b.click('[data-act="adjustScore"]'); b.click('[data-act="adj"][data-team="1"][data-d="-1"]');
  P(J(b, 'adj1').textContent === '-2', 'adjust cannot push a deducted score lower');
  let c = quickGame(boot({ now: WK4 }), { jersey: [0, 0] });
  P(c.state().current.log.length === 0 && c.state().current.teams[0].score === 0, 'no jerseys missing = no deduction');
  let d = boot({ now: WK4 }); d.click('[data-act="newGame"]'); d.pick('jersey0', 3); d.click('[data-act="setScrimmage"][data-v="1"]');
  P(J(d, 'jersey0').disabled, 'scrimmage: jersey menus disabled');
  d.type('name0', 'A'); d.type('name1', 'B'); d.click('#kick0'); d.click('[data-act="toReady"]'); d.click('[data-act="startGame"]');
  P(d.state().current.teams[0].score === 0 && d.state().current.log.length === 0, 'scrimmage: no deduction applied');
  let e = boot({ now: WK4 }); e.click('[data-act="newGame"]'); e.type('name0', 'A'); e.type('name1', 'B'); e.pick('jersey1', 2); e.click('#kick0'); e.click('[data-act="toReady"]');
  P(!J(e, 'rJersey').hidden && /−4/.test(J(e, 'rJersey').textContent), 'ready screen shows the deduction');
  e.click('[data-act="startGame"]'); e.click('[data-act="undo"]'); e.slide('[data-slide="undoConfirm"]');
  P(e.state().current.teams[1].score === 0, 'undo removes a jersey deduction');
  P([a, b, c, d, e].every((x) => x.errors().length === 0), 'no errors jersey');
}
// v40: overtime — alternating 2-pt tries, toss winner chooses, order snakes A B · B A · A B
{
  const P = (c, n) => console.log((c ? 'PASS ' : 'FAIL ') + n);
  let o = quickGame(boot(), { halfMin: 1, a: 'Tigers', b: 'Sharks' }); o.advance(61000); o.slide('[data-slide="startHalf2"]'); o.advance(61000);
  P(/Final/.test(o.modal() || '') && /start overtime/i.test(o.modal() || ''), 'tied final offers overtime');
  o.click('[data-act="otOpen"]'); P(/who won the toss/i.test(o.modal()), 'overtime toss screen');
  P(!o.document.querySelector('#sheet [data-slide="otStart"]'), 'no start slide until toss + choice');
  o.click('[data-act="otWinner"][data-team="1"]'); o.click('[data-act="otChoice"][data-v="d"]');
  o.slide('[data-slide="otStart"]'); P(/Tigers on offense/.test(o.modal()) && /round 1/.test(o.modal()), 'toss winner chose defense: other team on offense first');
  const t = (g) => o.slide(`[data-slide="otTry"][data-good="${g}"]`);
  t(1); P(/Sharks on offense/.test(o.modal()) && o.state().current.teams[0].score === 2, 'Tigers good (+2), Sharks next');
  t(1); P(/Sharks on offense/.test(o.modal()) && /round 2/.test(o.modal()), 'both good: round 2 starts with the team that went 2nd (snake)');
  t(0); P(/Tigers on offense/.test(o.modal()), 'then the other team');
  t(1); P(/Tigers wins|Tigers\s+wins/.test(o.modal() || '') && o.state().current.ot.done, 'one scored, other did not after a full round: over');
  P(o.state().current.teams[0].score === 4 && o.state().current.teams[1].score === 2, 'OT points counted: 4–2');
  o.click('[data-act="finalModal"]'); P(/Overtime: Tigers won in round 2/.test(o.modal()), 'final shows the overtime result');
  o.click('[data-act="close"]'); o.click('[data-act="undo"]'); o.slide('[data-slide="undoConfirm"]');
  P(!o.state().current.ot.done && o.state().current.ot.attempts.length === 3 && o.state().current.teams[0].score === 2, 'undo takes back the last overtime try');
  P(o.errors().length === 0, 'no errors overtime');
}
