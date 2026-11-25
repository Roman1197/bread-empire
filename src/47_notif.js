/* ===== 47 notifications (mobile app only): local reminders planned on the phone, no server =====
   When the app goes to the background: "your farm earned $X" in 3 hours, and "the daily gift is waiting" at a
   friendly hour. Both are cancelled when the player comes back. Uses @capacitor/local-notifications. */
const NOTIF_IDS = [101, 102];
const notifPlug = () => {
  const C = window.Capacitor;
  return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.LocalNotifications ? C.Plugins.LocalNotifications : null;
};
const notifOn = () => !!notifPlug() && S && S.notif !== false;
/* ask Android/iOS for permission once, after the tutorial, not on the first screen */
async function notifAsk() {
  const N = notifPlug();
  if (!N || S.notifAsked || !dailyOn()) return;
  S.notifAsked = true; saveGame();
  try { const p = await N.checkPermissions(); if (p && p.display !== 'granted') await N.requestPermissions(); } catch (e) { /* no permission: no reminders */ }
}
function atHour(d, h) { const x = new Date(d); x.setHours(h, 0, 0, 0); return x; }
/* next good time for the gift reminder: 18:00 today if the gift is still open and that is 1 h+ away, else 10:00 tomorrow */
function giftTime(now) {
  if (dailyState().avail) { const e = atHour(now, 18); if (e - now > 3600e3) return e; }
  const t = new Date(now); t.setDate(t.getDate() + 1); return atHour(t, 10);
}
function notifPlan(now) {
  const list = [];
  const gain = offlineGain(3 * 3600);
  if (gain >= 100) list.push({ id: 101, title: L('Ферма работает без тебя'), body: L('Команда уже заработала $') + fmt(gain) + L('. Загляни забрать!'), schedule: { at: new Date(+now + 3 * 3600e3) } });
  if (dailyOn()) {
    const nd = dailyState().avail ? dailyState().day : (S.daily.streak % 7) + 1;
    list.push({ id: 102, title: L('Ежедневный подарок ждёт') + ' 🎁', body: L('День ') + nd + L(' из 7') + (nd === 7 ? ' · ' + L('сегодня золотые колосья!') : ''), schedule: { at: giftTime(now) } });
  }
  return list;
}
async function notifSchedule() {
  const N = notifPlug();
  if (!N) return;
  try {
    await N.cancel({ notifications: NOTIF_IDS.map(id => ({ id })) });
    if (!notifOn() || !running) return;
    const list = notifPlan(new Date());
    if (list.length) await N.schedule({ notifications: list });
  } catch (e) { /* not allowed or not available: the game works without */ }
}
async function notifClear() {
  const N = notifPlug();
  if (!N) return;
  try { await N.cancel({ notifications: NOTIF_IDS.map(id => ({ id })) }); } catch (e) { /* nothing planned */ }
}
