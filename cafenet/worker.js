// Persian cafe-net bot prototype; deploy separately from TITAN.
const services = {
 "🪪 خدمات هویتی": ["درخواست خدمات شناسنامه","راهنمای کارت ملی","خدمات گذرنامه"],
 "🚗 خدمات خودرو": ["استعلام و خدمات خودرو","نوبت تعویض پلاک","راهنمای گواهینامه"],
 "🏦 خدمات بانکی": ["راهنمای تسهیلات","دریافت شبا","نوبت بانکی"],
 "🎓 خدمات تحصیلی": ["ثبت نام آموزشی","انتخاب واحد","دریافت کارنامه"],
 "💼 خدمات استخدامی": ["ثبت نام آزمون","ساخت رزومه","ارسال درخواست شغلی"],
 "🏠 خدمات مسکن": ["ثبت درخواست مسکن","راهنمای سامانه املاک"],
 "🛡️ خدمات بیمه": ["استعلام بیمه","راهنمای سوابق بیمه"],
 "💰 مالیات و یارانه": ["راهنمای مالیاتی","پیگیری یارانه"],
 "🖨️ تایپ و چاپ": ["تایپ فارسی","چاپ و اسکن","تبدیل فایل"],
 "📱 ثبت‌نام اینترنتی": ["نوبت گیری اینترنتی","ثبت نام سامانه‌ها"]
};
const menu=Object.keys(services).concat(["💵 نرخ‌نامه","📦 ثبت درخواست","☎️ پشتیبانی"]);
const keyboard=items=>({keyboard:items.map(x=>[{text:x}]),resize_keyboard:true});
async function send(env,chat,text,items=menu){
 const r=await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text,reply_markup:keyboard(items)})});
 if(!r.ok) throw Error("Telegram error "+r.status);
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(req.method==="GET"&&u.pathname==="/")return new Response("CafeNet bot prototype");
 if(req.method!=="POST"||u.pathname!=="/webhook")return new Response("Not found",{status:404});
 if(!env.BOT_TOKEN||!env.WEBHOOK_SECRET||req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==env.WEBHOOK_SECRET)return new Response("Unauthorized",{status:401});
 const update=await req.json(); const m=update.message;
 if(!m||m.chat.type!=="private")return new Response("ok");
 const t=(m.text||"").trim(), chat=m.chat.id;
 if(t==="/start"||t==="🔙 بازگشت") await send(env,chat,"سلام 👋\nبه کافی‌نت آنلاین خوش آمدید.\nخدمت مورد نظر را انتخاب کنید.\nبرای امنیت، رمز عبور و کد پیامکی ارسال نکنید.");
 else if(services[t]) await send(env,chat,"خدمت مورد نظر را انتخاب کنید:",[...services[t],"🔙 بازگشت"]);
 else if(t==="💵 نرخ‌نامه") await send(env,chat,"قیمت‌ها پس از بررسی خدمت اعلام می‌شود.\nبرای استعلام، درخواست خود را ثبت کنید.");
 else if(t==="📦 ثبت درخواست") await send(env,chat,"لطفاً نام خدمت و توضیح درخواست خود را در یک پیام بنویسید. رمز عبور یا کد پیامکی نفرستید.",["🔙 بازگشت"]);
 else if(t==="☎️ پشتیبانی") await send(env,chat,env.SUPPORT_TEXT||"پشتیبانی هنوز تنظیم نشده است.");
 else if(t) {
 if(env.ADMIN_CHAT_ID && String(chat)!==String(env.ADMIN_CHAT_ID)) await send(env,env.ADMIN_CHAT_ID,"درخواست جدید\nشناسه کاربر: "+m.from.id+"\n"+t);
 await send(env,chat,env.ADMIN_CHAT_ID?"پیام شما برای مدیر ارسال شد. هزینه پس از بررسی اعلام می‌شود.":"پشتیبانی هنوز تنظیم نشده؛ درخواست شما ثبت نشده است.");
 }
 return new Response("ok");
}};