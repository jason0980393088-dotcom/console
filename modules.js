// 左邊選單有哪些項目。以後要加（排班、行銷…），寫一個像 books.js 的檔，再在這裡多一行就好。
//
// 一個項目要有：
//   id       英文代號，不能重複，也是網址 # 後面那個字
//   name     選單上的字
//   icon     選單上的圖示，名字在 ui.js 的 ICONS 裡
//   view(d, st, busy)  右邊的畫面，回傳 { tool, acts, body } 三段 HTML：標題旁的（例如換月份）、右上角的按鈕、下面的內容。
//            d 是 load() 拿到的資料，還沒拿到是 undefined；st.month 是現在看的月份；busy 是正在拿資料
//   load()   去拿資料。不用資料的不必寫
//   setup()  這台裝置還沒設定好就回傳 1，控制台會先不去拿資料。不必寫
//   count(d) 選單上的數字：有幾件要處理。不必寫
//   frame    可以在控制台裡打開的網址（同一個網站才行）。不必寫
import books from './books.js';
import punch from './punch.js';

export const MODULES = [books, punch];
