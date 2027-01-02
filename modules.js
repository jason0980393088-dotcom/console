// 左邊只有大項（現在是記帳、打卡），其他頁都收在大項裡面，排在畫面最上面。
// 以後要加（排班、行銷…），寫一個像 slips.js 的檔，再在下面的 BIG 多一行就好。
//
// 一個項目要有：
//   id       英文代號，不能重複，也是網址 # 後面那個字
//   name     按鈕上的字
//   icon     按鈕上的圖示，名字在 ui.js 的 ICONS 裡
//   view(d, st, busy, all)  畫面，回傳 { title, tool, acts, bar, body } 幾段 HTML：標題、選月份、右上角按鈕、搜尋那排、內容。只有 body 一定要
//            d 是這一頁的資料，還沒拿到是 undefined；st 是這一頁現在選的月份、分類、搜尋；all 是全部的資料
//   src      資料從哪來，名字在下面的 SOURCES。不用資料的不必寫
//   forms    旁邊滑出來改東西的那一塊，一個名字一種
//   cell(id, 欄位)   格子點了怎麼改：{ type: date／num／text／pick／combo, value, options, save(值) }，save 回傳錯誤訊息，空的就是好了
//   on()     要不要出現。不寫就是一直在
//   count(d) 按鈕上的數字：有幾件要處理。不必寫
//   frame    整頁換成另一個網頁（同一個網站才行）。不必寫
import * as ledger from './ledger.js';
import home from './home.js';
import slips from './slips.js';
import vendors from './vendors.js';
import money from './money.js';
import punch, { load as punchLoad } from './punch.js';
import times from './times.js';
import leave from './leave.js';
import people from './people.js';
import wage from './wage.js';
import * as clock from './clock.js';
import settings from './settings.js';

/** 資料來源：load 去拿，ready 是連線了沒，use 是拿到以後交給誰 */
export const SOURCES = {
  books: { load: ledger.load, ready: ledger.linked, use: ledger.use },
  punch: { load: punchLoad, ready: () => ledger.linked() || clock.paired(), use: clock.use },
};
const shoot = { id: 'shoot', name: '拍單據', icon: 'camera', frame: '/jizhang/' };
/** 左邊的大項。pages 是裡面有哪幾頁，按大項先到第一頁；more 是從別的按鈕進去的；plus 是手機下面中間那顆（不寫就是記一筆） */
export const BIG = [
  { name: '記帳', icon: 'book', pages: [home, slips, money, vendors], more: [shoot] },
  { name: '打卡', icon: 'clock', pages: [punch, times, leave, people, wage], plus: ['punchAdd', '登記'] },
];
export const MODULES = [...BIG.flatMap(b => [...b.pages, ...(b.more || [])]), settings];
