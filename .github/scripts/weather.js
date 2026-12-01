// Runs on GitHub Actions every hour: fetches Open-Meteo once and writes weather.json for every phone to read.
// Same rules as the handbook: ECMWF first, then GFS, within 10 days; beyond that the median of the 31-member GFS ensemble.
const fs = require('fs');

const PTS = [['長崎', 32.75, 129.87], ['佐世保', 33.08, 129.79], ['大分', 33.28, 131.49], ['福岡', 33.59, 130.40], ['小倉', 33.88, 130.88], ['柳川', 33.16, 130.41], ['太宰府', 33.51, 130.53]];
const DAYS7 = ['12/16', '12/17', '12/18', '12/19', '12/20', '12/21', '12/22'];
const MAIN = { '12/16': 0, '12/17': 1, '12/18': 2, '12/19': 3, '12/20': 3, '12/21': 3, '12/22': 3 };
const MULTI = { '12/19': [4, 3], '12/20': [5, 6] };
const iso = d => '2026-' + d.replace('/', '-');
const jstNow = new Date(Date.now() + 9 * 3600e3);
const jst = jstNow.toISOString().slice(0, 10);

const code2zh = c => c == null ? null : c <= 1 ? '晴' : c === 2 ? '晴時多雲' : c === 3 ? '多雲' : c <= 48 ? '有霧' : c <= 57 ? '毛毛雨' : (c >= 66 && c <= 67) || (c >= 71 && c <= 77) || (c >= 85 && c <= 86) ? '下雪' : c <= 65 ? '下雨' : c <= 82 ? '陣雨' : c >= 95 ? '雷雨' : '多雲';
const med = a => { a = a.filter(v => v != null).sort((x, y) => x - y); if (!a.length) return null; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const R = v => v == null ? null : Math.round(v);
const arr = j => Array.isArray(j) ? j : [j];
const get = async u => { for (let t = 0; t < 3; t++) { try { const r = await fetch(u); if (r.ok) return await r.json(); console.log('HTTP', r.status, u.slice(0, 60)); } catch (e) { console.log('fetch failed', e.message); } await new Promise(r => setTimeout(r, 5000)); } return null; };

(async () => {
  if (jst > '2026-12-22') { console.log('trip is over, nothing to do'); return; }
  const todo = DAYS7.filter(d => iso(d) >= jst);
  const ahead = d => Math.round((Date.parse(iso(d)) - Date.parse(jst)) / 864e5);
  const far = todo.some(d => ahead(d) > 10);
  const LAT = PTS.map(p => p[1]).join(','), LON = PTS.map(p => p[2]).join(',');
  const urlA = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&models=ecmwf_ifs025,gfs_seamless&timezone=Asia%2FTokyo&forecast_days=16`;
  const P4 = PTS.slice(0, 4), start = jst > '2026-12-16' ? jst : '2026-12-16';
  const urlB = `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${P4.map(p => p[1]).join(',')}&longitude=${P4.map(p => p[2]).join(',')}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&models=gfs05&timezone=Asia%2FTokyo&start_date=${start}&end_date=2026-12-22`;
  const A = await get(urlA), B = far ? await get(urlB) : null;
  if (!A && !B) { console.log('no data, keep the old file'); process.exitCode = 1; return; }

  const calc = (i, day, d) => {
    let bLo = null, bHi = null, bRain = null;
    if (B && i < 4) {
      const b = arr(B)[i], k = b && b.daily && b.daily.time ? b.daily.time.indexOf(day) : -1;
      if (k >= 0) {
        const pick = p => Object.keys(b.daily).filter(x => x === p || x.startsWith(p + '_member')).map(x => b.daily[x][k]);
        bHi = med(pick('temperature_2m_max')); bLo = med(pick('temperature_2m_min'));
        const pr = pick('precipitation_sum').filter(v => v != null); if (pr.length) bRain = Math.round(pr.filter(v => v > 1).length / pr.length * 100);
      }
    }
    let hi = null, lo = null, desc = null, aRain = null;
    if (A && ahead(d) <= 10) {
      const a = arr(A)[i], k = a && a.daily && a.daily.time ? a.daily.time.indexOf(day) : -1;
      if (k >= 0) for (const m of ['ecmwf_ifs025', 'gfs_seamless']) {
        const o = m === 'ecmwf_ifs025' ? 'gfs_seamless' : 'ecmwf_ifs025';
        const v = (f, mm = m) => { const s = a.daily[f + '_' + mm]; return s ? s[k] : null; };
        if (v('temperature_2m_max') != null && v('temperature_2m_min') != null) {
          hi = v('temperature_2m_max'); lo = v('temperature_2m_min');
          desc = code2zh(v('weather_code')) || code2zh(v('weather_code', o));
          aRain = v('precipitation_probability_max'); if (aRain == null) aRain = v('precipitation_probability_max', o);
          break;
        }
      }
    }
    if (hi == null && bHi != null) { hi = bHi; lo = bLo; desc = bRain != null && bRain >= 50 ? '可能下雨' : '多雲'; }
    return {
      g: bLo != null && bHi != null && bRain != null ? [R(bLo), R(bHi), bRain] : hi != null && lo != null ? [R(lo), R(hi), R(aRain)] : null,
      a: hi != null && lo != null ? [desc || '多雲', R(hi), R(lo)] : null,
    };
  };

  const out = { stamp: (jstNow.getUTCMonth() + 1) + '/' + jstNow.getUTCDate() + ' ' + String(jstNow.getUTCHours()).padStart(2, '0') + ':' + String(jstNow.getUTCMinutes()).padStart(2, '0'), ts: Date.now(), ACCU: {}, GFS: {}, WXP: {} };
  for (const d of todo) {
    const day = iso(d), i = MAIN[d], r = calc(i, day, d);
    if (r.g) out.GFS[d] = [PTS[i][0], ...r.g];
    if (r.a) out.ACCU[d] = r.a;
    if (MULTI[d]) {
      const rows = MULTI[d].map(j => { const x = calc(j, day, d); return x.a ? [PTS[j][0], x.a[0], x.a[2], x.a[1], x.g ? x.g[2] : null] : null; });
      if (rows.every(Boolean)) out.WXP[d] = rows;
    }
  }
  if (!Object.keys(out.ACCU).length) { console.log('nothing usable, keep the old file'); process.exitCode = 1; return; }
  fs.writeFileSync('weather.json', JSON.stringify(out));
  console.log('weather.json written', out.stamp, Object.keys(out.ACCU).join(' '));
})();
