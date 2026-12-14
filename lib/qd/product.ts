/**
 * This product's own settings for the Qooe Chat Experience (qooe-chat-experience/QOOE_CHAT_EXPERIENCE.md): the one product-owned file the shared
 * chat reads. Every Qooe product has the same experience with its own engine, products and goals; what differs is here, in the product's strings and
 * in its declared slots (qooe-chat-experience/slots/).
 *
 * Qooe One (this repo, formerly Whoush; owner 2026-12-14: "whoush will be Qooe One and deploys to aws on qooe.ai/one"): the creative orchestrator
 * behind the engine-contract routes under /api/q (app/api/q/…). Whoush's own studio stays at /studio until this chat does everything it does.
 */
export const PRODUCT={
 id:"one",name:"Qooe One",
 /** The product's words in other languages, for what it changed in its slot of `en` (lib/qd/strings.ts). */
 words:{
  fa:{app:{name:"Qooe One",title:"Qooe One",description:"Qooe One: ساخت، ویرایش و تکمیل عکس و ویدیو در یک گفت‌وگو.",chatLabel:"گفت‌وگو با Qooe One",heading:"Qooe One"},
   rail:{hub:"استودیو",menuTitle:"منوی Qooe One",home:"Qooe One، خانه"},
   empty:{title:"امروز چی بسازیم؟",subtitle:"عکس یا ویدیویی که توی ذهنته رو برام تعریف کن. صحنه، دوربین و نور رو می‌چینم و قبل از ساخت، قیمت ثابتش رو بهت می‌گم.",
    starterList:["عکس محصول از عطرم روی سنگ سیاه خیس","یه ویدیوی ده‌ثانیه‌ای از یه کافه توی شب بارونی","یه پرتره با نور نرم پنجره، با لنز ۸۵ میلی‌متری"]},
   chat:{qooler:"Qooe One: ",promptLabel:"پیام به Qooe One",busy:"Qooe One هنوز داره روی این پروژه کار می‌کنه.",offline:"به Qooe One نرسیدم. دوباره امتحان کن."},
   reactions:{qooler:"Qooe One"},
   projects:{error:"پروژه‌ها باز نشدن. دوباره امتحان کن.",freshDone:"جلسه‌ی تازه: Qooe One پیام بعدی رو بدون حافظه‌ی این گفت‌وگو شروع می‌کنه."},
   wait:{leave:"می‌تونی از این صفحه بری. Qooe One به کار ادامه می‌ده و وقتی برگردی همه چیز اینجاست."},
   attach:{note:"فایل‌ها با پیامت فرستاده و کنار این گفت‌وگو نگه داشته می‌شن."},voiceBar:{start:"با Qooe One حرف بزن"},
   stages:{live:{reading:"دارم پیامت رو می‌خونم…",planning:"دارم صحنه، دوربین و نور رو می‌چینم…",researching:"دارم تحقیق می‌کنم و مرجع‌های آزاد پیدا می‌کنم…",building:"دارم می‌سازمش…",checking:"دارم پرامپت رو چک می‌کنم…",reviewing:"دارم قبل از ساخت ریسک‌ها رو بررسی می‌کنم…"},
    done:{reading:"پیامت رو خوندم",planning:"صحنه، دوربین و نور رو چیدم",researching:"تحقیق کردم و مرجع‌های آزاد پیدا کردم",building:"ساختمش",checking:"پرامپت رو چک کردم",reviewing:"ریسک‌ها رو قبل از ساخت بررسی کردم"}},
   progress:{why:"اول برنامه‌ریزی، تحقیق و بررسی رو با سریع‌ترین و ارزون‌ترین مدل‌ها انجام می‌دم تا لازم نباشه چند بار بسازی و نورونت هدر بره."}},
  fi:{app:{name:"Qooe One",title:"Qooe One",description:"Qooe One: sakht, virayesh va takmil-e aks va video too ye goftogu.",chatLabel:"Goftogu ba Qooe One",heading:"Qooe One"},
   rail:{hub:"Studio",menuTitle:"Menu-ye Qooe One",home:"Qooe One, khaneh"},
   empty:{title:"Emrooz chi besazim?",subtitle:"Aks ya videoyi ke too zehnet-e ro baram tarif kon. Sahneh, doorbin va noor ro michinam va ghabl az sakht, gheymat-e sabetesh ro behet migam.",
    starterList:["Aks-e mahsul az atram rooye sang-e siah-e khis","Ye video-ye dah-saniyeh-i az ye kafeh too shab-e barooni","Ye portreh ba noor-e narm-e panjereh, ba lenz-e 85 mili-metri"]},
   chat:{qooler:"Qooe One: ",promptLabel:"Payam be Qooe One",busy:"Qooe One hanuz dare rooye in project kar mikoneh.",offline:"Be Qooe One naresidam. Dobareh emtehan kon."},
   reactions:{qooler:"Qooe One"},
   projects:{error:"Project-ha baz nashodan. Dobareh emtehan kon.",freshDone:"Jalaseh-ye tazeh: Qooe One payam-e baadi ro bedoon-e hafezeh-ye in goftogu shoru mikoneh."},
   wait:{leave:"Mitooni az in safheh beri. Qooe One be kar edameh mide va vaghti bargardi hameh chiz injast."},
   attach:{note:"File-ha ba payamet ferestadeh va kenar-e in goftogu negah dashteh mishan."},voiceBar:{start:"Ba Qooe One harf bezan"},
   stages:{live:{reading:"Daram payamet ro mikhoonam…",planning:"Daram sahneh, doorbin va noor ro michinam…",researching:"Daram tahghigh mikonam va marja'-haye azad peyda mikonam…",building:"Daram misazamesh…",checking:"Daram prompt ro check mikonam…",reviewing:"Daram ghabl az sakht risk-ha ro barresi mikonam…"},
    done:{reading:"Payamet ro khoondam",planning:"Sahneh, doorbin va noor ro chidam",researching:"Tahghigh kardam va marja'-haye azad peyda kardam",building:"Sakhtamesh",checking:"Prompt ro check kardam",reviewing:"Risk-ha ro ghabl az sakht barresi kardam"}},
   progress:{why:"Aval barnameh-rizi, tahghigh va barresi ro ba sari'-tarin va arzoon-tarin model-ha anjam midam ta lazem nabasheh chand bar besazi va neuron-et hadar bereh."}},
 },
 /** What the product is for, in one line: the engine's goal the chat serves. */
 goal:"Pictures and videos made, edited and finished in one conversation.",
 /** The engine's API base: every chat, job, project, comment and game route is under it. */
 api:"/api/q",
 /** Where a project's uploaded file is served from (app/api/q/files/…). */
 uploadPath:(project:string,name:string)=>"/api/q/files/"+encodeURIComponent(project)+"/"+encodeURIComponent(name),
 /** Attachments: the most one file, and one message, may weigh (MB). */
 maxFileMb:20,maxTotalMb:40,
} as const;
