/* ===== إعدادات يمكنك تعديلها ===== */
const SUPPORT_WHATSAPP="201027948084";
const VERIFY_FROM=new Date("2026-12-10T00:00:00Z");
const APP_VERSION="1.3.4";

/* ===== الباقات ===== */
const PLANS={
 trial:{name:"تجربة مجانية",max:20,price:0},
 t5:{name:"حتى 5 موظفين",max:5,price:99},
 t10:{name:"حتى 10 موظفين",max:10,price:169},
 t20:{name:"حتى 20 موظف",max:20,price:279},
 t35:{name:"حتى 35 موظف",max:35,price:429},
 t50:{name:"حتى 50 موظف",max:50,price:579},
 t100:{name:"حتى 100 موظف",max:100,price:999}
};
const ORDER=["t5","t10","t20","t35","t50","t100"];
const OLD_PLAN={free:"t5",basic:"t20",pro:"t100"};
const TRIAL_DAYS=14;
const GRACE_DAYS=3;
const PAY_INFO="حوّل قيمة الاشتراك ثم أرسل صورة التحويل على واتساب الدعم وهنفعّل باقتك.";

const POLICY="سياسة الخصوصية وشروط الاستخدام — بصمتي\n\n1) البيانات التي نجمعها\nالاسم والبريد الإلكتروني ورقم الهاتف (اختياري) والمسمى الوظيفي وجدول الدوام، وأوقات الحضور والانصراف، وإحداثيات الموقع لحظة تسجيل الحضور أو الانصراف فقط.\n\n2) الغرض\nحساب الحضور والتأخير والإجازات وإعداد تقارير لجهة العمل.\n\n3) الموقع الجغرافي\nلا نتتبع حركتك. يُقرأ موقع جهازك فقط عند ضغطك على «تسجيل حضور» أو «تسجيل انصراف» للتأكد أنك داخل نطاق الفرع.\n\n4) من يطّلع على بياناتك\nمدير شركتك، ومشرف المنصة لأغراض الدعم الفني. لا نبيع بياناتك ولا نشاركها مع جهات إعلانية.\n\n5) التخزين والحماية\nتُخزَّن البيانات على خدمات Google Firebase، ويقتصر الوصول إليها على الحسابات المصرّح لها.\n\n6) حقوقك\nيمكنك طلب تصحيح بياناتك أو حذفها من مدير شركتك أو عبر الدعم. عند حذف موظف من الشركة تُحفظ سجلات حضوره وإجازاته السابقة في أرشيف الشركة لأغراض التقارير والمراجعة، ويمكن طلب حذفها نهائياً عبر الدعم.\n\n7) مسؤولية الشركة\nالشركة مسؤولة عن إبلاغ موظفيها باستخدام النظام، ومراجعة التقارير قبل اتخاذ أي قرار يخص الأجور أو الجزاءات. التنبيهات التلقائية (مثل «موقع مشتبه») مؤشرات للمراجعة فقط وليست إثباتاً.\n\n8) الاستخدام المقبول\nيُمنع تزييف الموقع أو التلاعب بالتسجيلات أو مشاركة الحساب. يحق لنا إيقاف أي حساب مخالف.\n\n9) إخلاء المسؤولية\nالخدمة مقدمة «كما هي»، وقد تتأثر بجودة الإنترنت أو GPS أو إعدادات الجهاز.\n\n10) التعديل\nقد نحدّث هذه السياسة، واستمرار الاستخدام يعني الموافقة على التحديث.";

const firebaseConfig = {
 apiKey:"AIzaSyABhxgntb9dMo7LsSR4VVRrfq9owWHTCIQ",
 authDomain:"basmati-attendance.firebaseapp.com",
 databaseURL:"https://basmati-attendance-default-rtdb.europe-west1.firebasedatabase.app",
 projectId:"basmati-attendance",
 storageBucket:"basmati-attendance.firebasestorage.app",
 messagingSenderId:"627959637649",
 appId:"1:627959637649:web:d76c1733eee78d14ce8130"
};
firebase.initializeApp(firebaseConfig);
const auth=firebase.auth(), db=firebase.database(), $=id=>document.getElementById(id), TS=firebase.database.ServerValue.TIMESTAMP;
let currentUser=null,currentCompanyId=null,currentCompany=null,currentEditingBranchId=null,branchesCache={},employeesCache={},secondaryApp=null,lastReportText="",myEmp=null,myBranch=null,myBranchId="",schedUid="",MON=null,lastVerifyTs=0;
let holidaysCache=[],leavesByUid={},leavesLoadedAt=0,myLeaves=[],noteCb=null,dlgCb=null,fixUid="",fixDate="",lastDayRec={},lastDayDate="",planCid="",planCo=null;

/* ساعة السيرفر */
let srvOffset=0;
db.ref(".info/serverTimeOffset").on("value",s=>{srvOffset=Number(s.val())||0;});
const NOW=()=>new Date(Date.now()+srvOffset);
$("year").textContent=NOW().getFullYear();
$("ver").textContent=APP_VERSION;

/* قطع الاتصال عند الخمول */
let idleT=null;
function sleepSoon(ms){clearTimeout(idleT);idleT=setTimeout(()=>{try{db.goOffline();}catch(e){}},ms);}
function wake(){try{db.goOnline();}catch(e){}sleepSoon(45000);}
["click","touchstart","keydown","input"].forEach(ev=>document.addEventListener(ev,wake,true));
document.addEventListener("visibilitychange",()=>{if(document.hidden){clearTimeout(idleT);try{db.goOffline();}catch(e){}}else wake();});
wake();

/* نوافذ داخل التطبيق */
function say(msg){return new Promise(res=>{if(dlgCb){const o=dlgCb;dlgCb=null;o(false);}$("dlgText").textContent=msg;$("dlgCancel").classList.add("hidden");$("dlgOk").textContent="حسناً";dlgCb=()=>res(true);$("dlg").classList.remove("hidden");});}
function ask(msg,okTxt){return new Promise(res=>{if(dlgCb){const o=dlgCb;dlgCb=null;o(false);}$("dlgText").textContent=msg;$("dlgCancel").classList.remove("hidden");$("dlgOk").textContent=okTxt||"تأكيد";dlgCb=v=>res(v);$("dlg").classList.remove("hidden");});}
$("dlgOk").onclick=()=>{const cb=dlgCb;dlgCb=null;$("dlg").classList.add("hidden");if(cb)cb(true);};
$("dlgCancel").onclick=()=>{const cb=dlgCb;dlgCb=null;$("dlg").classList.add("hidden");if(cb)cb(false);};
function askNote(title,cb){$("noteTitle").textContent=title;$("noteText").value="";noteCb=cb;$("noteModal").classList.remove("hidden");}
$("noteCancel").onclick=()=>{$("noteModal").classList.add("hidden");noteCb=null;};
$("noteOk").onclick=()=>{const cb=noteCb,t=$("noteText").value.trim();$("noteModal").classList.add("hidden");noteCb=null;if(cb)cb(t);};
function openPolicy(){$("policyBody").textContent=POLICY;$("policyModal").classList.remove("hidden");}
$("footPolicyBtn").onclick=openPolicy;$("openPolicy2").onclick=openPolicy;$("policyClose").onclick=()=>$("policyModal").classList.add("hidden");

/* أدوات */
const DAYN={6:"السبت",0:"الأحد",1:"الاثنين",2:"الثلاثاء",3:"الأربعاء",4:"الخميس",5:"الجمعة"}, DAYORD=[6,0,1,2,3,4,5];
const LEAVEAR={annual:"اعتيادية",casual:"عارضة",sick:"مرضية",unpaid:"بدون أجر",permission:"إذن (ساعات)"};
const LSTAT={pending:"بانتظار الموافقة",approved:"موافق عليها",rejected:"مرفوضة"};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p2=n=>n<10?"0"+n:""+n;
const dayStr=d=>d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
const timeOf=ts=>{const d=new Date(ts);return p2(d.getHours())+":"+p2(d.getMinutes());};
const timeOfS=ts=>{const d=new Date(ts);return p2(d.getHours())+":"+p2(d.getMinutes())+":"+p2(d.getSeconds());};
const minOf=t=>{const a=String(t||"00:00").split(":");return (+a[0]||0)*60+(+a[1]||0);};
const validEmail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)&&!/\.\./.test(e);
function dateAt(s,t){const a=s.split("-").map(Number),h=String(t||"00:00").split(":");return new Date(a[0],a[1]-1,a[2],+h[0]||0,+h[1]||0,0);}
function dowOf(s){const a=s.split("-").map(Number);return new Date(a[0],a[1]-1,a[2]).getDay();}
function addDays(s,n){const d=dateAt(s,"00:00");d.setDate(d.getDate()+n);return dayStr(d);}
function daysBetween(a,b){return Math.round((dateAt(b,"00:00")-dateAt(a,"00:00"))/864e5)+1;}
function fmtDur(s){s=Math.round(Number(s)||0);if(s<=0)return "0";const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+" س ":"")+((h||m)?m+" د ":"")+x+" ث";}
function metersBetween(la1,lo1,la2,lo2){const R=6371000,t=x=>x*Math.PI/180,dLa=t(la2-la1),dLo=t(lo2-lo1),a=Math.sin(dLa/2)**2+Math.cos(t(la1))*Math.cos(t(la2))*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(a));}
function showView(id){["authView","verifyView","ownerView","companyView","employeeView","pendingView"].forEach(v=>$(v).classList.toggle("hidden",v!==id));}
function setMsg(id,text,type){const el=$(id);el.textContent=text;el.className="notice";if(type==="error")el.classList.add("error");if(type==="success")el.classList.add("successNotice");el.classList.remove("hidden");}
function showMessage(text,type){setMsg("authMessage",text,type);}
function branchMessage(text,type){setMsg("branchMessage",text,type);}
function friendlyError(e){const errors={"auth/invalid-credential":"بيانات الدخول غير صحيحة.","auth/wrong-password":"كلمة المرور غير صحيحة.","auth/user-not-found":"بيانات الدخول غير صحيحة.","auth/email-already-in-use":"البريد مسجل بالفعل.","auth/weak-password":"كلمة المرور ضعيفة (6 أحرف على الأقل).","auth/invalid-email":"البريد الإلكتروني غير صحيح.","auth/missing-email":"اكتب البريد الإلكتروني.","auth/too-many-requests":"محاولات كثيرة، حاول بعد قليل.","auth/network-request-failed":"تأكد من اتصال الإنترنت.","auth/user-disabled":"هذا الحساب موقوف.","auth/requires-recent-login":"سجّل خروج وادخل تاني ثم حاول.","auth/operation-not-allowed":"العملية غير مفعّلة في إعدادات Firebase.","PERMISSION_DENIED":"لا توجد صلاحية لتنفيذ العملية."};if(e&&e.message&&/permission_denied/i.test(e.message))return errors.PERMISSION_DENIED;return errors[e.code]||e.message||"حدث خطأ.";}
function getPos(){return new Promise((res,rej)=>{if(!navigator.geolocation)return rej(new Error("المتصفح لا يدعم تحديد الموقع."));navigator.geolocation.getCurrentPosition(res,e=>rej(new Error(e.code===1?"لم تسمح للتطبيق بالوصول للموقع. فعّل الإذن ثم أعد المحاولة.":e.code===3?"انتهت مهلة تحديد الموقع. تأكد من تشغيل GPS وحاول مرة أخرى.":"تعذر تحديد موقعك. فعّل GPS وحاول مرة أخرى.")),{enableHighAccuracy:true,timeout:25000,maximumAge:0});});}
function withTimeout(p,ms){return new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error("الشبكة مشغولة أو ضعيفة ومقدرناش نتأكد من التسجيل. استنى دقيقة، وافتح التطبيق تاني وراجع حالة حضورك قبل ما تحاول مرة تانية.")),ms);p.then(v=>{clearTimeout(t);res(v);},e=>{clearTimeout(t);rej(e);});});}
async function copyText(t){try{await navigator.clipboard.writeText(t);say("تم النسخ ✅");}catch(e){const x=document.createElement("textarea");x.value=t;document.body.appendChild(x);x.select();try{document.execCommand("copy");say("تم النسخ ✅");}catch(z){say("تعذر النسخ");}document.body.removeChild(x);}}
async function saveCsv(name,rows){const csv="\uFEFF"+rows.map(r=>r.map(c=>'"'+String(c==null?"":c).replace(/"/g,'""')+'"').join(",")).join("\r\n");const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});try{const f=new File([blob],name,{type:"text/csv"});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return;}}catch(e){if(e&&e.name==="AbortError")return;}const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();document.body.removeChild(a);say("تم تجهيز الملف. لو ما نزلش استخدم زر النسخ.");}

/* ===== الباقات والاشتراك ===== */
function tierFor(n){for(const k of ORDER){if(PLANS[k].max>=Math.max(n,1))return k;}return null;}
function planOf(c){
 const p=c&&c.plan,now=NOW().getTime();
 if(!p||(OLD_PLAN[p.type]&&!Number(p.expiresAt)))return {type:"legacy",name:"بدون باقة (نسخة تجريبية)",max:100,exp:0,expired:false,locked:false,trial:false,legacy:true};
 const k=PLANS[p.type]?p.type:(OLD_PLAN[p.type]||"t5"),exp=Number(p.expiresAt)||0,base=PLANS[k];
 const expired=exp<now,locked=now>exp+GRACE_DAYS*864e5;
 return {type:k,name:base.name,max:locked?0:base.max,exp,expired,locked,trial:k==="trial"||!!p.trial,legacy:false};
}
function planLine(pl){
 if(pl.legacy)return pl.name;
 return pl.name+(pl.trial&&pl.type!=="trial"?" (تجربة)":"")+(pl.exp>1?" — حتى "+dayStr(new Date(pl.exp)):"")+(pl.locked?" — ⛔ مقفول":pl.expired?" — منتهي (فترة سماح)":"");
}
function activeEmpCount(){return Object.keys(employeesCache).filter(u=>employeesCache[u].role==="employee"&&employeesCache[u].active!==false).length;}
function limitMsg(){
 const pl=planOf(currentCompany);
 if(pl.locked)return "اشتراكك منتهي. جدّد الباقة من «اشتراك الشركة» أعلى الصفحة.";
 if(activeEmpCount()>=pl.max)return "وصلت للحد الأقصى للموظفين في باقتك ("+pl.max+"). رقّي الباقة من «اشتراك الشركة» أعلى الصفحة.";
 return "";
}
function renderPlan(){
 try{
  if(!currentCompany||!$("planBox"))return;
  const pl=planOf(currentCompany),cnt=activeEmpCount(),tmax=pl.legacy?0:PLANS[pl.type].max;let warn=false;
  let t="الباقة: "+planLine(pl)+"\nالموظفين النشطين: "+cnt+(pl.legacy?"":" من "+tmax);
  if(!pl.legacy&&pl.exp>1){const days=Math.ceil((pl.exp-NOW().getTime())/864e5);if(days>0){t+="\nباقي على انتهاء الاشتراك: "+days+" يوم";if(days<=5)warn=true;}}
  if(pl.locked){t+="\n⛔ الاشتراك منتهي. تم إيقاف تسجيل الحضور للموظفين لحد ما تجدد.";warn=true;}
  else if(pl.expired){t+="\n⚠️ الاشتراك انتهى. باقي فترة سماح "+GRACE_DAYS+" أيام وبعدها يتوقف تسجيل الحضور. جدّد دلوقتي.";warn=true;}
  const need=tierFor(cnt);
  if(!pl.legacy&&!pl.locked&&need&&PLANS[need].max>tmax){t+="\n⚠️ عدد موظفينك أكبر من باقتك. الباقة المناسبة: "+PLANS[need].name+" ("+PLANS[need].price+" ج/شهر).";warn=true;}
  else if(!pl.legacy&&!pl.locked&&cnt>=tmax){t+="\n⚠️ وصلت للحد الأقصى للموظفين. لإضافة موظف جديد رقّي الباقة.";warn=true;}
  $("planBox").textContent=t;$("planBox").className="notice pl"+(warn?" error":"");
  $("plansInfo").textContent="الباقات الشهرية:\n"+ORDER.map(k=>"• "+PLANS[k].name+" — "+PLANS[k].price+" ج/شهر").join("\n")+"\n\nاشتراك السنة = دفع 10 شهور فقط."+(PAY_INFO?"\n\n"+PAY_INFO:"");
 }catch(e){console.error(e);}
}
$("upgradeBtn").onclick=()=>{
 const pl=planOf(currentCompany),cnt=activeEmpCount();
 const want=(!pl.legacy&&ORDER.includes(pl.type)&&cnt<=PLANS[pl.type].max)?pl.type:(tierFor(cnt)||"t100");
 openSupport("أريد تجديد / ترقية اشتراك بصمتي.\nالشركة: "+(currentCompany?currentCompany.name:"")+"\nعدد الموظفين: "+cnt+"\nالباقة الحالية: "+planLine(pl)+"\nالباقة المطلوبة: "+PLANS[want].name+" ("+PLANS[want].price+" ج/شهر)\nبريدي: "+(currentUser?currentUser.email:"")+"\n(هرسل صورة التحويل هنا)");
};
$("pmType").innerHTML=ORDER.map(k=>'<option value="'+k+'">'+PLANS[k].name+' — '+PLANS[k].price+' ج/شهر</option>').join("");
function pmCalc(){
 const k=$("pmType").value,m=Number($("pmMonths").value)||0,pay=m>=12?m-Math.floor(m/12)*2:m;
 $("pmTotal").textContent="المبلغ المطلوب تحصيله: "+(PLANS[k]?PLANS[k].price*pay:0)+" جنيه"+(m>=12?" (بعد خصم شهرين لكل سنة)":"");
}
$("pmType").onchange=pmCalc;$("pmMonths").oninput=pmCalc;
function openPlanModal(id,c){
 planCid=id;planCo=c;$("pmTitle").textContent="💎 "+(c.name||"شركة");$("pmInfo").textContent="الباقة الحالية: "+planLine(planOf(c));
 if(c.plan&&ORDER.includes(c.plan.type))$("pmType").value=c.plan.type;
 pmCalc();$("pmMsg").classList.add("hidden");$("planModal").classList.remove("hidden");
}
$("pmCancel").onclick=()=>$("planModal").classList.add("hidden");
$("pmSave").onclick=async()=>{
 const b=$("pmSave");b.disabled=true;
 try{
  const type=$("pmType").value,m=Number($("pmMonths").value);
  if(!ORDER.includes(type))throw new Error("اختر باقة.");
  if(!Number.isFinite(m)||m<1||m>36)throw new Error("عدد الشهور من 1 إلى 36.");
  const cur=planCo.plan||{},now=NOW().getTime(),start=(cur.type===type&&Number(cur.expiresAt)>now&&!cur.trial)?Number(cur.expiresAt):now,d=new Date(start);
  d.setMonth(d.getMonth()+m);
  await db.ref("companies/"+planCid+"/plan").set({type,expiresAt:d.getTime(),trial:false,updatedAt:TS,updatedBy:currentUser.uid});
  $("planModal").classList.add("hidden");await renderOwner();
 }catch(err){setMsg("pmMsg",friendlyError(err),"error");}finally{b.disabled=false;}
};
$("pmFree").onclick=async()=>{
 if(!(await ask("إنهاء اشتراك هذه الشركة فوراً؟ هيتوقف تسجيل الحضور لموظفيها.","إنهاء")))return;
 try{const cur=planCo.plan||{};await db.ref("companies/"+planCid+"/plan").set({type:PLANS[cur.type]?cur.type:"t5",expiresAt:1,trial:false,updatedAt:TS,updatedBy:currentUser.uid});$("planModal").classList.add("hidden");await renderOwner();}
 catch(err){setMsg("pmMsg",friendlyError(err),"error");}
};

/* الدعم عبر واتساب */
["loginSupportBtn","verifySupportBtn","footSupportBtn"].forEach(i=>$(i).classList.toggle("hidden",!SUPPORT_WHATSAPP));
function openSupport(extra){
 if(!SUPPORT_WHATSAPP)return;
 const t="السلام عليكم، أحتاج مساعدة في تطبيق بصمتي."+(extra?"\n"+extra:"");
 const u="https://wa.me/"+SUPPORT_WHATSAPP+"?text="+encodeURIComponent(t);
 if(!window.open(u,"_blank","noopener"))location.href=u;
}
$("loginSupportBtn").onclick=()=>openSupport("نسيت كلمة المرور أو مش قادر أدخل. بريدي: "+$("loginEmail").value.trim());
$("verifySupportBtn").onclick=()=>openSupport("مشكلة في تأكيد البريد. بريدي: "+(auth.currentUser?auth.currentUser.email:""));
$("footSupportBtn").onclick=()=>openSupport(currentUser?"بريدي: "+currentUser.email:"");
const contUrl=()=>({url:location.origin+location.pathname});
async function sendVerify(u){try{await u.sendEmailVerification(contUrl());}catch(e){await u.sendEmailVerification();}}
async function sendReset(email){try{await auth.sendPasswordResetEmail(email,contUrl());}catch(e){if(e&&(e.code==="auth/unauthorized-continue-uri"||e.code==="auth/invalid-continue-uri"||e.code==="auth/missing-continue-uri"))await auth.sendPasswordResetEmail(email);else throw e;}}
async function sendMyReset(){const em=currentUser&&currentUser.email;if(!em)return;try{await sendReset(em);say("تم إرسال رابط تغيير كلمة المرور إلى:\n"+em+"\nشوف الـ Inbox ومجلد Spam.");}catch(e){say("تعذر الإرسال: "+friendlyError(e));}}
$("myResetBtnC").onclick=sendMyReset;$("myResetBtnE").onclick=sendMyReset;

/* العطلات والإجازات */
function setHolidaysObj(h){holidaysCache=Object.keys(h||{}).map(id=>Object.assign({id},h[id])).sort((a,b)=>String(a.from).localeCompare(String(b.from)));}
async function loadHolidays(){const s=await db.ref("companies/"+currentCompanyId+"/settings/holidays").once("value");setHolidaysObj(s.val()||{});}
function holidayOn(date){for(const h of holidaysCache){if(h.from<=date&&date<=h.to)return h;}return null;}
function leaveOn(uid,date){const L=leavesByUid[uid]||[];for(const l of L){if(l.type!=="permission"&&l.status==="approved"&&l.from<=date&&date<=l.to)return l;}return null;}
function permOn(uid,date){const L=leavesByUid[uid]||[];for(const l of L){if(l.type==="permission"&&l.status==="approved"&&l.from===date)return l;}return null;}
function leaveWorkDays(l,e,fromD,toD){
 let n=0;const a=l.from>fromD?l.from:fromD,b=l.to<toD?l.to:toD,br=branchesCache[e&&e.branchId];
 for(let d=a;d<=b;d=addDays(d,1)){const eff=effSched(e,br,d);if(eff.days.includes(dowOf(d))&&!holidayOn(d))n++;}
 return n;
}
function leaveCounts(uid,e,from,to){const c={annual:0,casual:0,sick:0,unpaid:0};(leavesByUid[uid]||[]).forEach(l=>{if(l.status!=="approved"||l.type==="permission")return;c[l.type]+=leaveWorkDays(l,e,from,to);});return c;}
function lvDesc(l){return l.type==="permission"?"إذن "+l.from+" من "+l.pFrom+" إلى "+l.pTo:LEAVEAR[l.type]+" من "+l.from+" إلى "+l.to;}
function lvTypeOptions(){return Object.keys(LEAVEAR).map(k=>'<option value="'+k+'">'+LEAVEAR[k]+'</option>').join("");}
["lvType","alType"].forEach(i=>$(i).innerHTML=lvTypeOptions());
function lvToggle(p){const perm=$(p+"Type").value==="permission";$(p+"ToWrap").classList.toggle("hidden",perm);$(p+"TimeWrap").classList.toggle("hidden",!perm);$(p+"FromLbl").textContent=perm?"التاريخ":"من تاريخ";}
$("lvType").onchange=()=>lvToggle("lv");$("alType").onchange=()=>lvToggle("al");
function readLeaveForm(p){
 const type=$(p+"Type").value,from=$(p+"From").value,to=$(p+"To").value,reason=$(p+"Reason").value.trim();
 if(!from)throw new Error("اختر التاريخ.");
 const rec={type,from};
 if(type==="permission"){
  const pf=$(p+"PFrom").value,pt=$(p+"PTo").value;
  if(!pf||!pt)throw new Error("حدد وقت الإذن من وإلى.");
  if(minOf(pt)<=minOf(pf))throw new Error("نهاية الإذن لازم تكون بعد بدايته.");
  rec.to=from;rec.pFrom=pf;rec.pTo=pt;rec.days=0;
 }else{
  if(!to)throw new Error("اختر تاريخ النهاية.");
  if(to<from)throw new Error("تاريخ النهاية قبل البداية.");
  const n=daysBetween(from,to);if(n>60)throw new Error("الحد الأقصى 60 يوماً في الطلب الواحد.");
  rec.to=to;rec.days=n;
 }
 if(reason)rec.reason=reason;
 return rec;
}
async function loadAllLeaves(force){
 if(!force&&Date.now()-leavesLoadedAt<45000)return;
 const s=await db.ref("leaves/"+currentCompanyId).once("value"),raw=s.val()||{};
 leavesByUid={};
 Object.keys(raw).forEach(u=>{leavesByUid[u]=Object.keys(raw[u]).map(id=>Object.assign({id,uid:u},raw[u][id]));});
 leavesLoadedAt=Date.now();
}

/* جدول الدوام وحساب الحضور */
function effSched(e,b,date){
 let s=(e&&e.schedule)||{};
 if(date&&e&&e.schedHist){const hs=Object.keys(e.schedHist).map(k=>e.schedHist[k]).filter(h=>h&&h.to>=date).sort((x,y)=>String(x.to).localeCompare(String(y.to)));if(hs.length)s=hs[0];}
 const days=String(s.days!=null?s.days:"6,0,1,2,3,4").split(",").filter(x=>x!=="").map(Number);
 let start=s.start||(b&&b.workStart)||"09:00",end=s.end||(b&&b.workEnd)||"17:00",custom=!!(s.start&&s.end);
 if(date&&s.times){const t=s.times["d"+dowOf(date)];if(t&&t.start&&t.end){start=t.start;end=t.end;custom=true;}}
 return {days,start,end,grace:s.grace!=null?Number(s.grace):(b&&b.graceMinutes!=null?Number(b.graceMinutes):0),customHours:custom};
}
function isOver(start,end){return minOf(end)<=minOf(start);}
function rangeTxt(f){return f.start+" - "+f.end+(isOver(f.start,f.end)?" 🌙 ليلي":"");}
function shiftEnd(date,start,end){const d=dateAt(date,end);if(isOver(start,end))d.setDate(d.getDate()+1);return d;}
function schedText(e){
 const f=effSched(e,branchesCache[e.branchId]),s=e.schedule||{};
 const own=d=>{const t=s.times&&s.times["d"+d];return (t&&t.start&&t.end)?t:null;};
 const active=DAYORD.filter(d=>f.days.includes(d)),per=active.filter(d=>own(d));
 let dtxt;
 if(per.length)dtxt=active.map(d=>DAYN[d]+(own(d)?" "+own(d).start+"-"+own(d).end:"")).join("، ")+(per.length<active.length?" | باقي الأيام "+rangeTxt(f):"");
 else dtxt=active.map(d=>DAYN[d]).join("، ")+" | "+rangeTxt(f);
 return "الدوام: "+dtxt+" | سماح "+f.grace+" د"+(f.customHours||per.length?"":" (دوام الفرع)")+(e.leaveQuota!=null?" | رصيد الإجازة "+e.leaveQuota+" يوم":"");
}
function recStats(date,rec,eff,perm){
 const ci=rec&&rec.checkIn,co=rec&&rec.checkOut,o={ci,co,inTs:ci?ci.ts:0,outTs:co?co.ts:0,lateSec:0,earlySec:0,workedSec:0,otSec:0};
 if(ci){
  let st=ci.schedStart||eff.start;const gr=ci.graceMinutes!=null?Number(ci.graceMinutes):eff.grace;
  if(perm&&!isOver(st,ci.schedEnd||eff.end)&&minOf(perm.pFrom)<=minOf(st)&&minOf(perm.pTo)>minOf(st))st=perm.pTo;
  if(!ci.schedStart&&ci.lateMinutes!=null)o.lateSec=Number(ci.lateMinutes)*60;
  else{const diff=(ci.ts-dateAt(date,st).getTime())/1000;o.lateSec=diff>gr*60?Math.floor(diff):0;}
 }
 if(co){
  const stt=(ci&&ci.schedStart)||eff.start;let en=co.schedEnd||(ci&&ci.schedEnd)||eff.end;
  if(perm&&!isOver(stt,en)&&minOf(perm.pTo)>=minOf(en)&&minOf(perm.pFrom)<minOf(en)&&minOf(perm.pFrom)>minOf(stt))en=perm.pFrom;
  if(!co.schedEnd&&!(ci&&ci.schedEnd)&&co.earlyMinutes!=null)o.earlySec=Number(co.earlyMinutes)*60;
  else{const diff=(shiftEnd(date,stt,en).getTime()-co.ts)/1000;o.earlySec=diff>0?Math.floor(diff):0;o.otSec=diff<0?Math.floor(-diff):0;}
  if(ci)o.workedSec=Math.max(0,Math.floor((co.ts-ci.ts)/1000));
 }
 return o;
}
function validTs(date,ts){const s=dateAt(date,"00:00").getTime();return typeof ts==="number"&&ts>=s-6*3600000&&ts<=s+40*3600000;}
function dayStatus(date,e,rec,uid,all){
 let bad=false;
 if(rec&&((rec.checkIn&&!validTs(date,rec.checkIn.ts))||(rec.checkOut&&!validTs(date,rec.checkOut.ts)))){bad=true;rec=null;}
 let sus="";
 if(all&&rec&&rec.checkIn&&!rec.checkIn.manual){
  const c0=rec.checkIn;
  if(Number(c0.accuracy)<=1)sus="دقة GPS مثالية بشكل غير طبيعي";
  else{
   const key=Math.round(Number(c0.lat)*1e6)+","+Math.round(Number(c0.lng)*1e6);
   for(const o in all){const x=all[o]&&all[o].checkIn;if(o!==uid&&x&&!x.manual&&(Math.round(Number(x.lat)*1e6)+","+Math.round(Number(x.lng)*1e6))===key){sus="نفس إحداثيات موظف آخر بالضبط";break;}}
  }
 }
 const eff=effSched(e,branchesCache[e.branchId],date),isW=eff.days.includes(dowOf(date)),perm=permOn(uid,date),st=recStats(date,rec,eff,perm);
 const created=e.createdAt?dayStr(new Date(e.createdAt)):"0000-00-00",delDay=e.deletedAt?dayStr(new Date(e.deletedAt)):"9999-12-31",inRange=date>=created&&date<=delDay,ended=NOW()>shiftEnd(date,eff.start,eff.end);
 const hol=holidayOn(date),lv=leaveOn(uid,date),flag=bad?" ⚠️ تسجيل غير صالح":"";
 let kind,label,cls;
 if(st.ci){
  if(st.lateSec>0){kind="late";label="متأخر "+fmtDur(st.lateSec);cls="bwarn";}else{kind="present";label="حاضر";cls="bok";}
  if(!isW)label+=" (يوم راحة)";else if(hol)label+=" (عطلة)";else if(lv)label+=" (إجازة)";
  if(perm)label+=" 🕐 إذن";
  if(sus)label+=" 🚩 موقع مشتبه";
 }
 else if(!isW||!inRange){kind="rest";label=(inRange?"راحة أسبوعية":"-")+flag;cls="bmut";}
 else if(hol){kind="holiday";label="عطلة: "+hol.name;cls="binfo";}
 else if(lv){kind="leave";label="إجازة "+LEAVEAR[lv.type];cls="binfo";}
 else if(ended){kind="absent";label="غائب"+flag;cls="bbad";}
 else{kind="pending";label="لم يسجل"+flag;cls="bmut";}
 return Object.assign({kind,label,cls,isW,inRange,ended,eff,date,hol,lv,perm,bad,sus},st);
}
const KINDAR={present:"حاضر",late:"متأخر",absent:"غائب",rest:"راحة",pending:"لم يسجل",leave:"إجازة",holiday:"عطلة"};

/* نموذج بيانات الموظف */
function profHtml(e){
 return '<div class="field"><label>الاسم</label><input id="msName" maxlength="100" value="'+esc(e.name)+'"></div><div class="field"><label>رقم الهاتف</label><input id="msPhone" type="tel" value="'+esc(e.phone||"")+'"></div><div class="field"><label>المسمى الوظيفي</label><input id="msTitle" maxlength="80" value="'+esc(e.jobTitle||"")+'"></div><hr style="border:0;border-top:1px solid #e2e8f0;margin:14px 0">';
}
function schedHtml(p,s,b,quota){
 const f=effSched({schedule:s},b),has=s||{};
 const tm=d=>(has.times&&has.times["d"+d])||{};
 return '<p class="muted">دوام الفرع: '+(b?esc(b.workStart)+" - "+esc(b.workEnd)+" | سماح "+esc(b.graceMinutes)+" د":"غير محدد")+'. اترك الساعات والسماح فارغة لاستخدام دوام الفرع. لو النهاية أقل من البداية (مثال 20:00 إلى 06:00) يُعتبر دوام ليلي.</p>'+
 '<label>أيام العمل (اليوم اللي تبدأ فيه الوردية)</label><div class="daysGrid">'+DAYORD.map(d=>'<label class="chk"><input type="checkbox" id="'+p+'d'+d+'"'+(f.days.includes(d)?" checked":"")+'> '+DAYN[d]+'</label>').join("")+'</div>'+
 '<div class="field"><label>بداية الدوام (لكل الأيام)</label><input id="'+p+'start" type="time" value="'+esc(has.start||"")+'"></div>'+
 '<div class="field"><label>نهاية الدوام (لكل الأيام)</label><input id="'+p+'end" type="time" value="'+esc(has.end||"")+'"></div>'+
 '<div class="field"><label>🕐 وقت مختلف ليوم معين (اختياري)</label><p class="muted" style="margin:0 0 6px">لو وقت الموظف بيختلف من يوم للتاني، حدد بداية ونهاية كل يوم من أيام عمله هنا. أي يوم تسيبه فاضي بياخد الساعات العامة اللي فوق (أو دوام الفرع).</p>'+
 DAYORD.map(d=>'<div class="dtRow"><span>'+DAYN[d]+'</span><input id="'+p+'ts'+d+'" type="time" value="'+esc(tm(d).start||"")+'" aria-label="بداية '+DAYN[d]+'"><input id="'+p+'te'+d+'" type="time" value="'+esc(tm(d).end||"")+'" aria-label="نهاية '+DAYN[d]+'"></div>').join("")+'</div>'+
 '<div class="field"><label>سماح التأخير بالدقائق</label><input id="'+p+'grace" type="number" min="0" max="180" value="'+(has.grace!=null?esc(has.grace):"")+'"></div>'+
 '<div class="field"><label>رصيد الإجازات السنوي بالأيام (اختياري)</label><input id="'+p+'quota" type="number" min="0" max="365" value="'+(quota!=null?esc(quota):"")+'"></div>';
}
function readSched(p){
 const days=DAYORD.filter(d=>$(p+"d"+d).checked);
 if(!days.length)throw new Error("اختر يوم عمل واحد على الأقل.");
 const s=$(p+"start").value,en=$(p+"end").value,g=$(p+"grace").value,o={days:days.join(",")};
 if((s&&!en)||(!s&&en))throw new Error("حدد بداية ونهاية الدوام معاً أو اتركهما فارغين.");
 if(s&&minOf(en)===minOf(s))throw new Error("بداية ونهاية الدوام متطابقتان.");
 if(s){o.start=s;o.end=en;}
 const times={};let any=false;
 days.forEach(d=>{
  const a=$(p+"ts"+d).value,z=$(p+"te"+d).value;
  if(!a&&!z)return;
  if(!a||!z)throw new Error("حدد بداية ونهاية يوم "+DAYN[d]+" معاً أو اتركهما فارغين.");
  if(minOf(a)===minOf(z))throw new Error("بداية ونهاية يوم "+DAYN[d]+" متطابقتان.");
  times["d"+d]={start:a,end:z};any=true;
 });
 if(any)o.times=times;
 if(g!==""){const n=Number(g);if(!Number.isFinite(n)||n<0||n>180)throw new Error("سماح التأخير من 0 إلى 180 دقيقة.");o.grace=n;}
 return o;
}
function readQuota(p){const v=$(p+"quota").value;if(v==="")return null;const n=Number(v);if(!Number.isFinite(n)||n<0||n>365)throw new Error("رصيد الإجازات من 0 إلى 365 يوم.");return n;}
function normS(s){s=s||{};return {days:String(s.days||""),start:s.start||"",end:s.end||"",grace:s.grace==null?"":String(s.grace),times:JSON.stringify(s.times||{})};}
function schedArchive(e){
 const y=addDays(dayStr(NOW()),-1),hist=e.schedHist||{};
 if(e.createdAt&&dayStr(new Date(e.createdAt))>y)return null;
 if(Object.keys(hist).some(k=>hist[k]&&hist[k].to>=y))return null;
 return {key:db.ref().push().key,val:Object.assign({to:y},e.schedule||{days:"6,0,1,2,3,4"})};
}

/* الدخول والتسجيل */
$("loginTab").onclick=()=>{$("loginTab").classList.add("active");$("registerTab").classList.remove("active");$("loginForm").classList.remove("hidden");$("registerForm").classList.add("hidden");};
$("registerTab").onclick=()=>{$("registerTab").classList.add("active");$("loginTab").classList.remove("active");$("registerForm").classList.remove("hidden");$("loginForm").classList.add("hidden");};
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();const button=e.submitter||e.target.querySelector("button[type=submit]");if(button)button.disabled=true;try{await auth.signInWithEmailAndPassword($("loginEmail").value.trim(),$("loginPassword").value);}catch(err){showMessage(friendlyError(err),"error");}finally{if(button)button.disabled=false;}});
$("forgotPassword").onclick=async()=>{
 const email=$("loginEmail").value.trim();
 if(!validEmail(email)){showMessage("اكتب بريدك الإلكتروني الصحيح في الخانة أعلاه، ثم اضغط «نسيت كلمة المرور؟».","error");return;}
 try{await sendReset(email);showMessage("لو البريد ده مسجل عندنا هيوصلك رابط تغيير كلمة المرور خلال دقائق. شوف الـ Inbox ومجلد Spam. ولو ما وصلش تواصل معنا واتساب.","success");}
 catch(err){showMessage(friendlyError(err),"error");}
};
$("registerForm").addEventListener("submit",async e=>{
 e.preventDefault();const button=e.submitter||e.target.querySelector("button[type=submit]");if(button)button.disabled=true;
 try{
  const email=$("registerEmail").value.trim();
  if(!validEmail(email))throw new Error("اكتب بريداً إلكترونياً صحيحاً.");
  if(!$("agreeTerms").checked)throw new Error("لازم توافق على الشروط وسياسة الخصوصية.");
  const result=await auth.createUserWithEmailAndPassword(email,$("registerPassword").value);
  try{await sendVerify(result.user);}catch(x){}
  await db.ref("pendingCompanyRequests/"+result.user.uid).set({companyName:$("companyName").value.trim(),contactName:$("contactName").value.trim(),email,phone:$("contactPhone").value.trim(),status:"pending",createdAt:TS});
 }catch(err){showMessage(friendlyError(err),"error");}finally{if(button)button.disabled=false;}
});
async function logout(){await auth.signOut();showView("authView");}
$("refreshStatusBtn").onclick=()=>{if(currentUser)renderUser(currentUser);};

/* تأكيد البريد وتغييره */
function showVerifyView(u){
 showView("verifyView");
 $("verifyText").textContent="أرسلنا رابط تأكيد إلى:\n"+u.email+"\nافتح بريدك (وشوف مجلد Spam) واضغط الرابط، وبعدها ارجع هنا واضغط «أكدت البريد». لازم يكون البريد حقيقياً وتقدر تفتحه.";
 $("verifyText").style.whiteSpace="pre-line";
}
$("verifyCheckBtn").onclick=async()=>{
 const u=auth.currentUser;if(!u)return;
 try{await u.reload();}catch(e){}
 if(auth.currentUser&&auth.currentUser.emailVerified)renderUser(auth.currentUser);
 else say("البريد لسه ما اتأكدش. افتح الرابط اللي وصلك على بريدك (وشوف Spam) وبعدها اضغط تاني.");
};
$("verifyResendBtn").onclick=async()=>{
 const u=auth.currentUser;if(!u)return;
 if(Date.now()-lastVerifyTs<60000){say("استنى دقيقة قبل إعادة الإرسال.");return;}
 try{await sendVerify(u);lastVerifyTs=Date.now();say("تم إرسال الرابط مرة تانية إلى:\n"+u.email);}catch(e){say("تعذر الإرسال: "+friendlyError(e));}
};
$("changeEmailBtn").onclick=async()=>{
 const u=auth.currentUser;if(!u)return;
 const ne=$("newEmail").value.trim(),pw=$("curPass").value;
 if(!validEmail(ne)){setMsg("changeEmailMsg","اكتب بريداً صحيحاً.","error");return;}
 if(ne.toLowerCase()===String(u.email).toLowerCase()){setMsg("changeEmailMsg","ده نفس البريد الحالي. اكتب البريد الصحيح.","error");return;}
 if(!pw){setMsg("changeEmailMsg","اكتب كلمة المرور الحالية.","error");return;}
 const b=$("changeEmailBtn");b.disabled=true;
 try{
  await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email,pw));
  try{await u.verifyBeforeUpdateEmail(ne,contUrl());}catch(e){if(e&&/continue-uri/.test(e.code||""))await u.verifyBeforeUpdateEmail(ne);else throw e;}
  setMsg("changeEmailMsg","أرسلنا رابط تأكيد إلى: "+ne+"\nافتحه واضغط التأكيد، وبعدها اضغط «خروج» وادخل بالبريد الجديد.","success");
  $("changeEmailMsg").style.whiteSpace="pre-line";
 }catch(err){setMsg("changeEmailMsg",friendlyError(err),"error");}finally{b.disabled=false;}
};
function syncEmail(user,member){
 if(!user.email)return;
 const r=db.ref("employees/"+member.companyId+"/"+user.uid+"/email");
 r.once("value").then(s=>{if(s.exists()&&s.val()!==user.email)return r.set(user.email);}).catch(()=>{});
}

/* مالك المنصة */
async function renderOwner(){
 showView("ownerView");$("requestsList").textContent="جار تحميل الطلبات...";$("companiesList").textContent="جار تحميل الشركات...";
 try{
  const [rs,cs]=await Promise.all([db.ref("pendingCompanyRequests").once("value"),db.ref("companies").once("value")]);
  const requests=rs.val()||{},companies=cs.val()||{},pending=Object.entries(requests).filter(([uid,r])=>r.status==="pending");
  $("pendingCount").textContent=pending.length;$("companyCount").textContent=Object.keys(companies).length;$("requestsList").innerHTML="";
  if(!pending.length)$("requestsList").textContent="لا توجد طلبات معلقة.";
  pending.forEach(([uid,r])=>{const box=document.createElement("div");box.className="item";const title=document.createElement("h3");title.textContent=r.companyName||"شركة جديدة";const details=document.createElement("p");details.className="muted";details.textContent=(r.contactName||"")+" — "+(r.email||"")+(r.phone?" — "+r.phone:"");const actions=document.createElement("div");actions.className="actions";const approve=document.createElement("button");approve.className="btn";approve.textContent="موافقة";approve.onclick=()=>approveRequest(uid,r,approve);const reject=document.createElement("button");reject.className="danger";reject.textContent="رفض";reject.onclick=()=>rejectRequest(uid,reject);actions.append(approve,reject);box.append(title,details,actions);$("requestsList").append(box);});
  $("companiesList").innerHTML="";if(!Object.keys(companies).length)$("companiesList").textContent="لا توجد شركات مسجلة.";
  Object.entries(companies).forEach(([id,c])=>{const box=document.createElement("div");box.className="item";const title=document.createElement("h3");title.textContent=c.name||"شركة";const details=document.createElement("p");details.className="muted pl";details.textContent="معرف الشركة: "+id+" — الحالة: "+(c.active?"نشطة":"موقوفة")+"\nالباقة: "+planLine(planOf(c));const actions=document.createElement("div");actions.className="actions";const pb=document.createElement("button");pb.className="secondary";pb.textContent="💎 الاشتراك";pb.onclick=()=>openPlanModal(id,c);const tg=document.createElement("button");tg.className=c.active?"danger":"success";tg.textContent=c.active?"إيقاف الشركة":"تفعيل الشركة";tg.onclick=async()=>{if(!(await ask(c.active?"إيقاف هذه الشركة؟ لن يستطيع موظفوها تسجيل الحضور.":"تفعيل هذه الشركة؟")))return;tg.disabled=true;try{await db.ref("companies/"+id+"/active").set(!c.active);await renderOwner();}catch(err){say("تعذر التنفيذ: "+friendlyError(err));tg.disabled=false;}};actions.append(pb,tg);box.append(title,details,actions);$("companiesList").append(box);});
 }catch(err){$("requestsList").textContent="تعذر تحميل الطلبات. راجع قواعد Firebase.";$("companiesList").textContent="تعذر تحميل الشركات. راجع قواعد Firebase.";}
}
async function approveRequest(uid,r,button){if(!(await ask("هل توافق على إضافة هذه الشركة؟ هتاخد تجربة مجانية "+TRIAL_DAYS+" يوم بكل المميزات.")))return;button.disabled=true;try{const companyId=db.ref("companies").push().key,updates={};updates["companies/"+companyId]={name:r.companyName,active:true,createdAt:TS,createdBy:currentUser.uid,managerUid:uid,plan:{type:"trial",expiresAt:NOW().getTime()+TRIAL_DAYS*864e5,trial:true},settings:{workStart:"09:00",workEnd:"17:00",graceMinutes:15,locationSet:false,radiusMeters:100,branches:{}}};updates["memberships/"+uid]={companyId,role:"companyAdmin",active:true,createdAt:TS};updates["employees/"+companyId+"/"+uid]={name:r.contactName,email:r.email,role:"companyAdmin",active:true};updates["pendingCompanyRequests/"+uid+"/status"]="approved";updates["pendingCompanyRequests/"+uid+"/companyId"]=companyId;await db.ref().update(updates);await say("تمت الموافقة على الشركة بنجاح.");await renderOwner();}catch(err){say("تعذرت الموافقة: "+friendlyError(err));button.disabled=false;}}
async function rejectRequest(uid,button){if(!(await ask("هل تريد رفض طلب الشركة؟")))return;button.disabled=true;try{await db.ref("pendingCompanyRequests/"+uid+"/status").set("rejected");await renderOwner();}catch(err){say("تعذر رفض الطلب: "+friendlyError(err));button.disabled=false;}}

/* لوحة الشركة */
async function renderCompany(member){
 currentCompanyId=member.companyId;
 const snap=await db.ref("companies/"+currentCompanyId).once("value"),company=snap.val();
 if(!company){showView("pendingView");$("pendingStatus").textContent="تعذر العثور على بيانات الشركة.";return;}
 currentCompany=company;
 setHolidaysObj((company.settings&&company.settings.holidays)||{});
 $("companyWelcome").textContent=company.name+" — لوحة الشركة";
 $("companyStatus").textContent=company.active?"الشركة نشطة. أهلاً بك في لوحة الإدارة.":"الشركة موقوفة حالياً. تواصل مع مالك المنصة.";
 if(!$("attDate").value)$("attDate").value=dayStr(NOW());
 if(!$("monMonth").value)$("monMonth").value=dayStr(NOW()).slice(0,7);
 $("addSched").innerHTML=schedHtml("as",null,null,null);
 showView("companyView");companyTab("Br");renderPlan();
 await loadBranches();await loadEmployees();
 loadAllLeaves(true).then(updateLvBadge).catch(()=>{});
}
function companyTab(t){
 ["Br","Em","At","Lv"].forEach(k=>$("p"+k).classList.toggle("hidden",k!==t));
 document.querySelectorAll("#companyTabs button").forEach(b=>b.classList.toggle("active",b.getAttribute("data-t")===t));
 if(t==="At"&&!$("attList").dataset.loaded)loadAttendance();
 if(t==="Lv")renderLeavesTab();
}
$("companyTabs").addEventListener("click",ev=>{const b=ev.target.closest("[data-t]");if(b)companyTab(b.getAttribute("data-t"));});
function updateOnb(){
 const br=Object.keys(branchesCache).length,emps=Object.keys(employeesCache).filter(u=>employeesCache[u].role==="employee"&&!employeesCache[u].deleted).length;
 const steps=[[br>0,"أضف فرعاً واحداً على الأقل (تبويب الفروع) وحدد موقعه وإنت واقف فيه"],[emps>0,"أضف موظفاً وحدد جدول دوامه (تبويب الموظفين)"],[holidaysCache.length>0,"أضف العطلات الرسمية (اختياري — تبويب الإجازات)"]];
 $("onbCard").classList.toggle("hidden",br>0&&emps>0);
 $("onbList").innerHTML=steps.map(s=>'<div class="chk">'+(s[0]?"✅":"⬜")+' '+esc(s[1])+'</div>').join("");
 renderPlan();
}

/* الفروع */
function resetBranchForm(){currentEditingBranchId=null;$("branchName").value="";$("branchLat").value="";$("branchLng").value="";$("branchRadius").value="100";$("branchStart").value="09:00";$("branchEnd").value="17:00";$("branchGrace").value="15";$("saveBranchBtn").textContent="حفظ الفرع";$("cancelBranchEditBtn").classList.add("hidden");$("branchMessage").classList.add("hidden");}
$("cancelBranchEditBtn").onclick=resetBranchForm;
function editBranch(id,b){currentEditingBranchId=id;$("branchName").value=b.name||"";$("branchLat").value=b.latitude??"";$("branchLng").value=b.longitude??"";$("branchRadius").value=b.radiusMeters??100;$("branchStart").value=b.workStart||"09:00";$("branchEnd").value=b.workEnd||"17:00";$("branchGrace").value=b.graceMinutes??15;$("saveBranchBtn").textContent="حفظ التعديلات";$("cancelBranchEditBtn").classList.remove("hidden");$("branchMessage").textContent="أنت تعدّل بيانات الفرع: "+(b.name||"فرع")+". غيّر المطلوب ثم اضغط حفظ التعديلات.";$("branchMessage").className="notice";$("branchName").scrollIntoView({behavior:"smooth",block:"center"});}
function fillBranchSelect(){const ids=Object.keys(branchesCache),cur=$("empBranch").value;$("empBranch").innerHTML=ids.length?ids.map(id=>'<option value="'+esc(id)+'">'+esc(branchesCache[id].name||"فرع")+'</option>').join(""):'<option value="">— أضف فرعاً أولاً —</option>';if(cur&&branchesCache[cur])$("empBranch").value=cur;}
async function loadBranches(){
 $("branchesList").textContent="جار تحميل الفروع...";
 try{
  const snap=await db.ref("companies/"+currentCompanyId+"/settings/branches").once("value"),branches=snap.val()||{};branchesCache=branches;fillBranchSelect();$("branchesList").innerHTML="";
  if(!Object.keys(branches).length){$("branchesList").textContent="لم تتم إضافة فروع حتى الآن.";return;}
  Object.entries(branches).forEach(([id,b])=>{
   const box=document.createElement("div");box.className="item";const title=document.createElement("h3");title.textContent=b.name||"فرع";
   const details=document.createElement("p");details.className="muted";details.textContent="الموقع: "+Number(b.latitude).toFixed(6)+", "+Number(b.longitude).toFixed(6)+" | النطاق: "+b.radiusMeters+" متر | الدوام: "+b.workStart+" - "+b.workEnd+(isOver(b.workStart,b.workEnd)?" 🌙 ليلي":"")+" | سماح التأخير: "+b.graceMinutes+" دقيقة";
   const actions=document.createElement("div");actions.className="actions";const edit=document.createElement("button");edit.className="secondary";edit.textContent="تعديل الفرع";edit.onclick=()=>editBranch(id,b);
   const del=document.createElement("button");del.className="danger";del.textContent="حذف الفرع";del.onclick=async()=>{const cnt=Object.keys(employeesCache).filter(u=>employeesCache[u].branchId===id&&!employeesCache[u].deleted).length;if(!(await ask((cnt?"فيه "+cnt+" موظف تابعين لهذا الفرع وهيفضلوا من غير فرع (ومش هيقدروا يسجلوا حضور) لحد ما تحدد لهم فرع تاني.\n\n":"")+"هل تريد حذف هذا الفرع؟","حذف")))return;try{await db.ref("companies/"+currentCompanyId+"/settings/branches/"+id).remove();if(currentEditingBranchId===id)resetBranchForm();await loadBranches();await loadEmployees();}catch(e){say("تعذر الحذف: "+friendlyError(e));}};
   actions.append(edit,del);box.append(title,details,actions);$("branchesList").append(box);
  });
 }catch(err){$("branchesList").textContent="تعذر تحميل الفروع: "+friendlyError(err);}
 finally{updateOnb();}
}
$("getLocationBtn").onclick=async()=>{$("getLocationBtn").disabled=true;try{const pos=await getPos();$("branchLat").value=pos.coords.latitude.toFixed(7);$("branchLng").value=pos.coords.longitude.toFixed(7);branchMessage("تم تحديد موقع الهاتف. راجع الإحداثيات قبل الحفظ.","success");}catch(err){branchMessage(err.message,"error");}$("getLocationBtn").disabled=false;};
$("saveBranchBtn").onclick=async()=>{
 const button=$("saveBranchBtn");button.disabled=true;
 try{
  const name=$("branchName").value.trim(),latitude=Number($("branchLat").value),longitude=Number($("branchLng").value),radiusMeters=Number($("branchRadius").value),graceMinutes=Number($("branchGrace").value),workStart=$("branchStart").value,workEnd=$("branchEnd").value;
  if(!name)throw new Error("اكتب اسم الفرع.");if($("branchLat").value===""||!Number.isFinite(latitude)||latitude< -90||latitude>90)throw new Error("خط العرض غير صحيح.");if($("branchLng").value===""||!Number.isFinite(longitude)||longitude< -180||longitude>180)throw new Error("خط الطول غير صحيح.");if(!Number.isFinite(radiusMeters)||radiusMeters<20||radiusMeters>2000)throw new Error("نطاق الحضور يجب أن يكون من 20 إلى 2000 متر.");if(!workStart||!workEnd)throw new Error("حدد بداية ونهاية الدوام.");if(minOf(workEnd)===minOf(workStart))throw new Error("بداية ونهاية الدوام متطابقتان.");if(!Number.isFinite(graceMinutes)||graceMinutes<0||graceMinutes>180)throw new Error("سماح التأخير يجب أن يكون من 0 إلى 180 دقيقة.");
  const branchData={name,latitude,longitude,radiusMeters,workStart,workEnd,graceMinutes,updatedAt:TS,updatedBy:currentUser.uid};
  if(currentEditingBranchId){await db.ref("companies/"+currentCompanyId+"/settings/branches/"+currentEditingBranchId).update(branchData);resetBranchForm();branchMessage("تم تعديل بيانات الفرع بنجاح.","success");}
  else{const branchId=db.ref("companies/"+currentCompanyId+"/settings/branches").push().key;branchData.createdAt=TS;branchData.createdBy=currentUser.uid;await db.ref("companies/"+currentCompanyId+"/settings/branches/"+branchId).set(branchData);resetBranchForm();branchMessage("تم حفظ الفرع بنجاح.","success");}
  await loadBranches();await loadEmployees();
 }catch(err){branchMessage(err.message||friendlyError(err),"error");}finally{button.disabled=false;}
};

/* الموظفين */
function secAuth(){if(!secondaryApp)secondaryApp=firebase.initializeApp(firebaseConfig,"secondary");return secondaryApp.auth();}
async function loadEmployees(){
 $("employeesList").textContent="جار التحميل...";
 try{
  const snap=await db.ref("employees/"+currentCompanyId).once("value");employeesCache=snap.val()||{};
  const all=Object.keys(employeesCache).sort((a,b)=>(employeesCache[a].role==="companyAdmin"?0:1)-(employeesCache[b].role==="companyAdmin"?0:1)||String(employeesCache[a].name).localeCompare(String(employeesCache[b].name),"ar"));
  const ids=all.filter(u=>!employeesCache[u].deleted),gone=all.filter(u=>employeesCache[u].deleted&&employeesCache[u].role==="employee");
  if(!ids.length&&!gone.length){$("employeesList").textContent="لا يوجد موظفون بعد.";return;}
  let html=ids.map(uid=>{
   const e=employeesCache[uid],isAdmin=e.role==="companyAdmin",on=e.active!==false;
   let h='<div class="item"><div class="row"><h3>'+esc(e.name)+(isAdmin?" (المدير)":"")+'</h3><span class="badge '+(on?"bok":"bbad")+'">'+(on?"نشط":"موقوف")+'</span></div><p class="muted">'+esc(e.email||"")+(e.phone?" — "+esc(e.phone):"")+(e.jobTitle?" — "+esc(e.jobTitle):"")+'</p>';
   if(!isAdmin){
    h+='<p class="muted">⏰ '+esc(schedText(e))+'</p>';
    h+='<div class="field"><label>الفرع</label><select data-act="branch" data-id="'+esc(uid)+'"><option value="">— بدون فرع —</option>'+Object.keys(branchesCache).map(b=>'<option value="'+esc(b)+'"'+(e.branchId===b?" selected":"")+'>'+esc(branchesCache[b].name||"فرع")+'</option>').join("")+'</select></div>';
    h+='<div class="actions"><button class="secondary" data-act="sched" data-id="'+esc(uid)+'">⚙️ بيانات الموظف والدوام والرصيد</button></div>';
    h+='<div class="actions"><button class="'+(on?"danger":"success")+'" data-act="toggle" data-id="'+esc(uid)+'">'+(on?"إيقاف الموظف":"تفعيل الموظف")+'</button><button class="secondary" data-act="reset" data-id="'+esc(uid)+'">رابط تغيير كلمة المرور</button></div>';
    h+='<div class="actions"><button class="danger" data-act="del" data-id="'+esc(uid)+'">🗑️ حذف الموظف (مع حفظ سجله في الأرشيف)</button></div>';
   }
   return h+'</div>';
  }).join("");
  if(gone.length){
   html+='<h3>🗄️ أرشيف الموظفين المحذوفين ('+gone.length+')</h3><p class="muted">دول موظفين محذوفين: مش بيقدروا يدخلوا، وسجل حضورهم وإجازاتهم محفوظ في التقارير. تقدر تسترجع أي واحد منهم.</p>'+gone.map(uid=>{
    const e=employeesCache[uid];
    return '<div class="item"><div class="row"><h3>'+esc(e.name)+'</h3><span class="badge bmut">مؤرشف</span></div><p class="muted">'+esc(e.email||"")+(e.deletedAt?" — حُذف في "+dayStr(new Date(e.deletedAt)):"")+'</p><div class="actions"><button class="success" data-act="restore" data-id="'+esc(uid)+'">♻️ استعادة الموظف</button></div></div>';
   }).join("");
  }
  $("employeesList").innerHTML=html;
 }catch(err){$("employeesList").textContent="تعذر تحميل الموظفين: "+friendlyError(err);}
 finally{updateOnb();}
}
$("employeesList").addEventListener("click",async ev=>{
 const b=ev.target.closest("[data-act]");if(!b||b.tagName!=="BUTTON")return;
 const act=b.getAttribute("data-act"),uid=b.getAttribute("data-id"),e=employeesCache[uid];if(!e)return;
 if(act==="sched"){schedUid=uid;$("smTitle").textContent="⚙️ "+e.name;$("smBody").innerHTML=profHtml(e)+schedHtml("ms",e.schedule,branchesCache[e.branchId],e.leaveQuota);$("smMsg").classList.add("hidden");$("schedModal").classList.remove("hidden");return;}
 b.disabled=true;
 try{
  if(act==="toggle"){const on=e.active!==false;if(!on){const lm=limitMsg();if(lm){await say(lm);b.disabled=false;return;}}if(!(await ask(on?"إيقاف هذا الموظف؟ لن يستطيع تسجيل الحضور.":"تفعيل هذا الموظف؟"))){b.disabled=false;return;}const u={};u["employees/"+currentCompanyId+"/"+uid+"/active"]=!on;u["memberships/"+uid+"/active"]=!on;await db.ref().update(u);await loadEmployees();}
  else if(act==="reset"){if(!e.email){say("لا يوجد بريد لهذا الموظف.");b.disabled=false;return;}await sendReset(e.email);say("تم إرسال رابط تغيير كلمة المرور إلى:\n"+e.email+"\nقوله يشوف الـ Inbox ومجلد Spam.");b.disabled=false;}
  else if(act==="del"){
   if(!(await ask("حذف الموظف «"+e.name+"»؟\n\n• هيتشال من قائمة الموظفين ومش هيقدر يدخل على الشركة.\n• سجل حضوره وإجازاته القديمة هيفضلوا محفوظين في الأرشيف وفي التقارير.\n• تقدر تسترجعه من الأرشيف في أي وقت.\n• بريده هيفضل محجوز، فلو عايز ترجعه استخدم «استعادة» بدل إضافته من جديد.","حذف"))){b.disabled=false;return;}
   const u={},base="employees/"+currentCompanyId+"/"+uid;
   u["memberships/"+uid]=null;u[base+"/active"]=false;u[base+"/deleted"]=true;u[base+"/deletedAt"]=TS;u[base+"/deletedBy"]=currentUser.uid;
   await db.ref().update(u);delete $("attList").dataset.loaded;await loadEmployees();
  }
  else if(act==="restore"){
   const lm=limitMsg();if(lm){await say(lm);b.disabled=false;return;}
   if(!(await ask("استعادة الموظف «"+e.name+"»؟ هيرجع نشط ويقدر يدخل ويسجل حضور تاني. الأيام اللي بين حذفه واستعادته هتتحسب غياب في التقارير.","استعادة"))){b.disabled=false;return;}
   const u={},base="employees/"+currentCompanyId+"/"+uid;
   u["memberships/"+uid]={companyId:currentCompanyId,role:"employee",active:true,createdAt:TS};
   u[base+"/active"]=true;u[base+"/deleted"]=null;u[base+"/deletedAt"]=null;u[base+"/deletedBy"]=null;
   await db.ref().update(u);delete $("attList").dataset.loaded;await loadEmployees();
  }
 }catch(err){say("تعذر التنفيذ: "+friendlyError(err));b.disabled=false;}
});
$("employeesList").addEventListener("change",async ev=>{
 const s=ev.target.closest("select[data-act=branch]");if(!s)return;
 try{await db.ref("employees/"+currentCompanyId+"/"+s.getAttribute("data-id")+"/branchId").set(s.value||"");employeesCache[s.getAttribute("data-id")].branchId=s.value;await loadEmployees();}catch(err){say("تعذر تغيير الفرع: "+friendlyError(err));await loadEmployees();}
});
$("smCancel").onclick=()=>$("schedModal").classList.add("hidden");
$("smSave").onclick=async()=>{
 const btn=$("smSave");btn.disabled=true;
 try{
  const e=employeesCache[schedUid],name=$("msName").value.trim(),phone=$("msPhone").value.trim(),title=$("msTitle").value.trim();
  if(!name)throw new Error("اكتب اسم الموظف.");
  const o=readSched("ms"),q=readQuota("ms"),upd={name,phone,jobTitle:title,schedule:o,leaveQuota:q};
  if(JSON.stringify(normS(e.schedule||{days:"6,0,1,2,3,4"}))!==JSON.stringify(normS(o))){const a=schedArchive(e);if(a)upd["schedHist/"+a.key]=a.val;}
  await db.ref("employees/"+currentCompanyId+"/"+schedUid).update(upd);
  $("schedModal").classList.add("hidden");delete $("attList").dataset.loaded;await loadEmployees();
 }catch(err){setMsg("smMsg",friendlyError(err),"error");}finally{btn.disabled=false;}
};
$("smReset").onclick=async()=>{
 if(!(await ask("حذف الجدول الخاص واستخدام دوام الفرع وأيام السبت للخميس؟ (الرصيد السنوي والبيانات لن تتأثر)","حذف")))return;
 try{
  const e=employeesCache[schedUid],upd={schedule:null};
  if(e.schedule){const a=schedArchive(e);if(a)upd["schedHist/"+a.key]=a.val;}
  await db.ref("employees/"+currentCompanyId+"/"+schedUid).update(upd);
  $("schedModal").classList.add("hidden");delete $("attList").dataset.loaded;await loadEmployees();
 }catch(err){setMsg("smMsg",friendlyError(err),"error");}
};
$("addEmployeeBtn").onclick=async()=>{
 const button=$("addEmployeeBtn");button.disabled=true;
 try{
  const name=$("empName").value.trim(),email=$("empEmail").value.trim(),pass=$("empPassword").value,phone=$("empPhone").value.trim(),title=$("empTitle").value.trim(),branchId=$("empBranch").value;
  if(!Object.keys(branchesCache).length)throw new Error("أضف فرعاً واحداً على الأقل قبل إضافة الموظفين.");
  const lm=limitMsg();if(lm)throw new Error(lm);
  if(!name)throw new Error("اكتب اسم الموظف.");if(!validEmail(email))throw new Error("اكتب بريداً إلكترونياً صحيحاً وحقيقياً للموظف.");if(pass.length<6)throw new Error("كلمة المرور 6 أحرف على الأقل.");if(!branchId)throw new Error("اختر فرع الموظف.");
  const schedule=readSched("as"),quota=readQuota("as");
  const sa=secAuth();let uid;
  try{const cred=await sa.createUserWithEmailAndPassword(email,pass);uid=cred.user.uid;try{await sendVerify(cred.user);}catch(x){}}finally{try{await sa.signOut();}catch(x){}}
  const rec={name,email,phone,jobTitle:title,branchId,schedule,role:"employee",active:true,createdAt:TS,createdBy:currentUser.uid};
  if(quota!=null)rec.leaveQuota=quota;
  const u={};
  u["memberships/"+uid]={companyId:currentCompanyId,role:"employee",active:true,createdAt:TS};
  u["employees/"+currentCompanyId+"/"+uid]=rec;
  try{await db.ref().update(u);}catch(err){throw new Error("تم إنشاء حساب الموظف لكن تعذر حفظ بياناته: "+friendlyError(err)+" — أرسل لي الخطأ.");}
  ["empName","empEmail","empPassword","empPhone","empTitle"].forEach(i=>$(i).value="");
  $("addSched").innerHTML=schedHtml("as",null,null,null);
  setMsg("empMessage","تمت إضافة الموظف وأرسلنا رابط تأكيد لبريده. لازم يأكد بريده قبل أول دخول. سلّمه البريد وكلمة المرور.","success");
  await loadEmployees();
 }catch(err){
  if(err&&err.code==="auth/email-already-in-use")setMsg("empMessage","البريد ده مسجل بالفعل. غالباً الموظف مضاف قبل كده، أو يكون محذوف ومحفوظ في «🗄️ أرشيف الموظفين المحذوفين» تحت: لو هو هناك اضغط «♻️ استعادة الموظف». ولتغيير أيام وأوقات دوامه افتح «⚙️ بيانات الموظف والدوام والرصيد» من قائمة موظفي الشركة تحت.","error");
  else setMsg("empMessage",friendlyError(err),"error");
 }finally{button.disabled=false;}
};

/* الحضور (المدير) */
function attMode(m){$("attDaily").classList.toggle("hidden",m!=="D");$("attMonthly").classList.toggle("hidden",m!=="M");$("attModeD").classList.toggle("active",m==="D");$("attModeM").classList.toggle("active",m==="M");}
$("attModeD").onclick=()=>attMode("D");$("attModeM").onclick=()=>attMode("M");
$("attLoadBtn").onclick=loadAttendance;
async function loadAttendance(){
 const date=$("attDate").value||dayStr(NOW());$("attList").textContent="جار التحميل...";$("attCopyBtn").classList.add("hidden");
 try{
  await loadEmployees();await loadAllLeaves(false);
  const snap=await db.ref("attendance/"+currentCompanyId+"/"+date).once("value"),rec=snap.val()||{};
  lastDayRec=rec;lastDayDate=date;
  const uids=Object.keys(employeesCache).filter(u=>employeesCache[u].role==="employee"&&employeesCache[u].active!==false);
  let present=0,late=0,absent=0,pending=0,rest=0,off=0,out=0,susN=0;const rows=[];
  uids.forEach(uid=>{
   const e=employeesCache[uid],ds=dayStatus(date,e,rec[uid],uid,rec);
   if(ds.kind==="present"||ds.kind==="late")present++;
   if(ds.kind==="late")late++;if(ds.kind==="absent")absent++;if(ds.kind==="pending")pending++;if(ds.kind==="rest")rest++;if(ds.kind==="leave"||ds.kind==="holiday")off++;if(ds.co)out++;if(ds.sus)susN++;
   rows.push({uid,name:e.name,branch:(branchesCache[e.branchId]||{}).name||"-",sch:ds.isW?rangeTxt(ds.eff):"راحة",inT:ds.ci?timeOfS(ds.inTs)+(ds.ci.manual?" ✏️":""):"-",outT:ds.co?timeOfS(ds.outTs)+(ds.co.manual?" ✏️":""):"-",early:ds.earlySec,label:ds.label,cls:ds.cls});
  });
  $("attStats").innerHTML='<div class="stat"><b>'+present+'</b><span>حاضرون</span></div><div class="stat"><b>'+late+'</b><span>متأخرون</span></div><div class="stat"><b>'+absent+'</b><span>غائبون</span></div><div class="stat"><b>'+pending+'</b><span>لم يسجلوا بعد</span></div><div class="stat"><b>'+off+'</b><span>في إجازة / عطلة</span></div><div class="stat"><b>'+rest+'</b><span>راحة أسبوعية</span></div><div class="stat"><b>'+out+'</b><span>سجلوا انصراف</span></div>'+(susN?'<div class="stat"><b>'+susN+'</b><span>🚩 حضور مشتبه</span></div>':"");
  if(!rows.length){$("attList").textContent="لا يوجد موظفون نشطون. أضف موظفين من تبويب «الموظفين».";}
  else{
   $("attList").innerHTML='<div class="tblWrap"><table><tr><th>الموظف</th><th>الفرع</th><th>الدوام</th><th>حضور</th><th>انصراف</th><th>خروج مبكر</th><th>الحالة</th><th>إجراء</th></tr>'+rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.branch)+'</td><td>'+r.sch+'</td><td>'+r.inT+'</td><td>'+r.outT+'</td><td>'+(r.early>0?'<span class="badge bwarn">'+fmtDur(r.early)+'</span>':"-")+'</td><td><span class="badge '+r.cls+'">'+esc(r.label)+'</span></td><td><button class="secondary tblBtn" data-fix="'+esc(r.uid)+'">✏️ تعديل</button></td></tr>').join("")+'</table></div>'+(susN?'<p class="muted">🚩 «موقع مشتبه» = إحداثيات مطابقة بالضبط لموظف آخر في نفس اليوم، أو دقة GPS مثالية بشكل غير طبيعي. ده تنبيه للمراجعة فقط وليس إثباتاً: اسأل الموظف أو راجع تسجيله.</p>':"");
   lastReportText="📊 تقرير الحضور — "+(currentCompany?currentCompany.name:"")+"\n📅 "+date+" ("+DAYN[dowOf(date)]+")\nحاضرون: "+present+" • متأخرون: "+late+" • غائبون: "+absent+" • لم يسجلوا: "+pending+" • إجازة/عطلة: "+off+"\n"+rows.map((r,i)=>(i+1)+") "+r.name+" — "+r.label+" — حضور "+r.inT+" — انصراف "+r.outT).join("\n");
   $("attCopyBtn").classList.remove("hidden");
  }
  $("attList").dataset.loaded="1";
 }catch(err){$("attList").textContent="تعذر تحميل التقرير: "+friendlyError(err);}
}
$("attCopyBtn").onclick=()=>copyText(lastReportText);

/* تصحيح الحضور يدوياً */
$("attList").addEventListener("click",ev=>{const b=ev.target.closest("[data-fix]");if(b)openFix(b.getAttribute("data-fix"));});
function openFix(uid){
 fixUid=uid;fixDate=lastDayDate;const e=employeesCache[uid],r=lastDayRec[uid]||{};
 $("fxTitle").textContent="✏️ تعديل حضور: "+e.name;
 $("fxInfo").textContent="اليوم: "+DAYN[dowOf(fixDate)]+" "+fixDate+(r.checkIn&&r.checkIn.manual?"\n(التسجيل الحالي يدوي)":"");
 $("fxInfo").style.whiteSpace="pre-line";
 $("fxIn").value=r.checkIn?timeOf(r.checkIn.ts):"";
 $("fxOut").value=r.checkOut?timeOf(r.checkOut.ts):"";
 $("fxNote").value="";
 $("fxMsg").classList.add("hidden");$("fixModal").classList.remove("hidden");
}
$("fxCancel").onclick=()=>$("fixModal").classList.add("hidden");
$("fxSave").onclick=async()=>{
 const b=$("fxSave");b.disabled=true;
 try{
  const e=employeesCache[fixUid],br=branchesCache[e.branchId]||{},eff=effSched(e,br,fixDate),inT=$("fxIn").value,outT=$("fxOut").value,note=$("fxNote").value.trim();
  if(!inT)throw new Error("حدد وقت الحضور.");
  if(!note)throw new Error("اكتب سبب التعديل.");
  const inTs=dateAt(fixDate,inT).getTime();
  if(inTs>NOW().getTime())throw new Error("وقت الحضور في المستقبل.");
  const mk=ts=>({ts,lat:0,lng:0,accuracy:0,distance:0,branchId:e.branchId||"",branchName:br.name||"",schedStart:eff.start,schedEnd:eff.end,graceMinutes:eff.grace,manual:true,by:currentUser.uid,note});
  const rec={checkIn:mk(inTs)};
  if(outT){
   let outTs=dateAt(fixDate,outT).getTime();
   if(outTs<=inTs){if(isOver(eff.start,eff.end))outTs+=864e5;else throw new Error("وقت الانصراف لازم يكون بعد الحضور.");}
   if(outTs>NOW().getTime())throw new Error("وقت الانصراف في المستقبل.");
   rec.checkOut=mk(outTs);
  }
  await db.ref("attendance/"+currentCompanyId+"/"+fixDate+"/"+fixUid).set(rec);
  $("fixModal").classList.add("hidden");await loadAttendance();
 }catch(err){setMsg("fxMsg",friendlyError(err),"error");}finally{b.disabled=false;}
};
$("fxDel").onclick=async()=>{
 if(!(await ask("حذف تسجيل الحضور والانصراف لهذا اليوم؟","حذف")))return;
 try{await db.ref("attendance/"+currentCompanyId+"/"+fixDate+"/"+fixUid).remove();$("fixModal").classList.add("hidden");await loadAttendance();}
 catch(err){setMsg("fxMsg",friendlyError(err),"error");}
};

/* التقرير الشهري (المدير) */
$("monLoadBtn").onclick=loadMonth;
async function loadMonth(){
 const mv=$("monMonth").value;if(!mv){say("اختر الشهر أولاً.");return;}
 $("monList").textContent="جار التحميل...";$("monDetail").innerHTML="";$("monStats").innerHTML="";["monCopyBtn","monCsvBtn","monCsv2Btn"].forEach(i=>$(i).classList.add("hidden"));
 try{
  const ym=mv.split("-").map(Number),n=new Date(ym[0],ym[1],0).getDate(),today=dayStr(NOW());
  await loadEmployees();await loadAllLeaves(false);
  const snap=await db.ref("attendance/"+currentCompanyId).orderByKey().startAt(mv+"-01").endAt(mv+"-"+p2(n)).once("value"),data=snap.val()||{};
  const uids=Object.keys(employeesCache).filter(u=>{const e=employeesCache[u];if(e.role!=="employee")return false;return e.active!==false||Object.keys(data).some(d=>data[d]&&data[d][u]);}).sort((a,b)=>String(employeesCache[a].name).localeCompare(String(employeesCache[b].name),"ar"));
  const rows=[],details={},T={present:0,absent:0,lateCount:0,lateSec:0,workedSec:0,leave:0};
  uids.forEach(uid=>{
   const e=employeesCache[uid],list=[],S={uid,name:e.name+(e.deleted?" (مؤرشف)":""),req:0,present:0,absent:0,lateCount:0,lateSec:0,earlySec:0,workedSec:0,otSec:0,noOut:0,extra:0,leave:0,hol:0,sus:0};
   for(let d=1;d<=n;d++){
    const date=mv+"-"+p2(d);if(date>today)break;
    const ds=dayStatus(date,e,(data[date]||{})[uid],uid,data[date]||{});list.push(ds);
    if(ds.sus)S.sus++;
    if(ds.isW&&ds.inRange&&!ds.hol&&!ds.lv)S.req++;
    if(ds.kind==="present"||ds.kind==="late"){S.present++;if(!ds.isW||ds.hol)S.extra++;if(ds.lateSec>0){S.lateCount++;S.lateSec+=ds.lateSec;}S.earlySec+=ds.earlySec;S.workedSec+=ds.workedSec;S.otSec+=ds.otSec;if(!ds.co&&ds.ended)S.noOut++;}
    else if(ds.kind==="absent")S.absent++;
    else if(ds.kind==="leave")S.leave++;
    else if(ds.kind==="holiday")S.hol++;
   }
   rows.push(S);details[uid]=list;T.present+=S.present;T.absent+=S.absent;T.lateCount+=S.lateCount;T.lateSec+=S.lateSec;T.workedSec+=S.workedSec;T.leave+=S.leave;
  });
  MON={mv,rows,details};
  $("monStats").innerHTML='<div class="stat"><b>'+rows.length+'</b><span>عدد الموظفين</span></div><div class="stat"><b>'+T.present+'</b><span>إجمالي أيام الحضور</span></div><div class="stat"><b>'+T.absent+'</b><span>إجمالي أيام الغياب</span></div><div class="stat"><b>'+T.leave+'</b><span>إجمالي أيام الإجازات</span></div><div class="stat"><b>'+T.lateCount+'</b><span>مرات التأخير</span></div><div class="stat"><b>'+fmtDur(T.lateSec)+'</b><span>إجمالي وقت التأخير</span></div><div class="stat"><b>'+fmtDur(T.workedSec)+'</b><span>إجمالي ساعات العمل</span></div>';
  if(!rows.length){$("monList").textContent="لا يوجد موظفون. أضف موظفين من تبويب «الموظفين».";return;}
  $("monList").innerHTML='<div class="tblWrap"><table><tr><th>الموظف</th><th>أيام العمل</th><th>حضر</th><th>غاب</th><th>إجازات</th><th>عطلات</th><th>مرات التأخير</th><th>إجمالي التأخير</th><th>خروج مبكر</th><th>ساعات العمل</th><th>إضافي</th><th>بدون انصراف</th><th>🚩 مشتبه</th><th></th></tr>'+rows.map(S=>'<tr><td>'+esc(S.name)+'</td><td>'+S.req+'</td><td>'+S.present+'</td><td>'+(S.absent?'<span class="badge bbad">'+S.absent+'</span>':"0")+'</td><td>'+S.leave+'</td><td>'+S.hol+'</td><td>'+S.lateCount+'</td><td>'+fmtDur(S.lateSec)+'</td><td>'+fmtDur(S.earlySec)+'</td><td>'+fmtDur(S.workedSec)+'</td><td>'+fmtDur(S.otSec)+'</td><td>'+S.noOut+'</td><td>'+(S.sus?'<span class="badge bwarn">'+S.sus+'</span>':"0")+'</td><td><button class="secondary tblBtn" data-uid="'+esc(S.uid)+'">تفاصيل</button></td></tr>').join("")+'</table></div><p class="muted">«أيام العمل» = أيام الدوام المطلوبة من بداية الشهر (أو من تاريخ إضافة الموظف) حتى اليوم، من غير الإجازات والعطلات الرسمية. التأخير يُحسب من بداية الدوام بعد انتهاء السماح. التسجيلات المعلّمة «⚠️ غير صالح» لا تُحسب حضور. «🚩 مشتبه» = عدد تسجيلات حضور بموقع مطابق بالضبط لموظف آخر أو بدقة GPS مثالية بشكل غير طبيعي، وهو تنبيه للمراجعة وليس إثباتاً.</p>';
  ["monCopyBtn","monCsvBtn","monCsv2Btn"].forEach(i=>$(i).classList.remove("hidden"));
 }catch(err){$("monList").textContent="تعذر تحميل التقرير الشهري: "+friendlyError(err);}
}
$("monList").addEventListener("click",ev=>{const b=ev.target.closest("[data-uid]");if(!b||!MON)return;showMonthDetail(b.getAttribute("data-uid"));});
function showMonthDetail(uid){
 const list=MON.details[uid],S=MON.rows.find(r=>r.uid===uid);if(!list||!S)return;
 $("monDetail").innerHTML='<div class="card"><h2>تفاصيل: '+esc(S.name)+' — '+MON.mv+'</h2><div class="tblWrap"><table><tr><th>التاريخ</th><th>اليوم</th><th>الحالة</th><th>حضور</th><th>انصراف</th><th>المسافة</th><th>خروج مبكر</th><th>ساعات العمل</th><th>إضافي</th></tr>'+list.map(ds=>'<tr><td>'+ds.date+'</td><td>'+DAYN[dowOf(ds.date)]+'</td><td><span class="badge '+ds.cls+'">'+esc(ds.label)+'</span></td><td>'+(ds.ci?timeOfS(ds.inTs)+(ds.ci.manual?" ✏️":""):"-")+'</td><td>'+(ds.co?timeOfS(ds.outTs)+(ds.co.manual?" ✏️":""):"-")+'</td><td>'+(ds.ci?(ds.ci.manual?"يدوي":Math.round(ds.ci.distance||0)+" م"):"-")+'</td><td>'+(ds.earlySec>0?fmtDur(ds.earlySec):"-")+'</td><td>'+(ds.workedSec>0?fmtDur(ds.workedSec):"-")+'</td><td>'+(ds.otSec>0?fmtDur(ds.otSec):"-")+'</td></tr>').join("")+'</table></div></div>';
 $("monDetail").scrollIntoView({behavior:"smooth",block:"start"});
}
$("monCopyBtn").onclick=()=>{if(!MON)return;copyText("📊 التقرير الشهري — "+(currentCompany?currentCompany.name:"")+"\n📅 "+MON.mv+"\n"+MON.rows.map((S,i)=>(i+1)+") "+S.name+": حضر "+S.present+" من "+S.req+" • غاب "+S.absent+(S.leave?" • إجازات "+S.leave:"")+(S.hol?" • عطلات "+S.hol:"")+" • تأخر "+S.lateCount+" مرة ("+fmtDur(S.lateSec)+") • خروج مبكر "+fmtDur(S.earlySec)+" • ساعات العمل "+fmtDur(S.workedSec)+(S.otSec?" • إضافي "+fmtDur(S.otSec):"")+(S.noOut?" • بدون انصراف "+S.noOut:"")+(S.sus?" • 🚩 مشتبه "+S.sus:"")).join("\n"));};
function csvAllowed(){if(!planOf(currentCompany).locked)return true;say("الاشتراك منتهي. جدّد الباقة من «اشتراك الشركة» أعلى الصفحة عشان تقدر تصدّر ملفات Excel.");return false;}
$("monCsvBtn").onclick=()=>{if(!MON||!csvAllowed())return;saveCsv("attendance-summary-"+MON.mv+".csv",[["الموظف","أيام العمل المطلوبة","أيام الحضور","أيام الغياب","أيام الإجازات","أيام العطلات","مرات التأخير","إجمالي التأخير (ثانية)","إجمالي التأخير","خروج مبكر (ثانية)","خروج مبكر","ساعات العمل (ثانية)","ساعات العمل","ساعات العمل (رقم)","إضافي (ثانية)","إضافي","أيام بدون انصراف","أيام حضور في الراحة أو العطلة","تسجيلات حضور مشتبهة"]].concat(MON.rows.map(S=>[S.name,S.req,S.present,S.absent,S.leave,S.hol,S.lateCount,S.lateSec,fmtDur(S.lateSec),S.earlySec,fmtDur(S.earlySec),S.workedSec,fmtDur(S.workedSec),(S.workedSec/3600).toFixed(2),S.otSec,fmtDur(S.otSec),S.noOut,S.extra,S.sus])));};
$("monCsv2Btn").onclick=()=>{if(!MON||!csvAllowed())return;const rows=[["الموظف","التاريخ","اليوم","الحالة","حضور","انصراف","المسافة (م)","التأخير (ثانية)","التأخير","خروج مبكر (ثانية)","ساعات العمل (ثانية)","ساعات العمل","إضافي (ثانية)","تسجيل يدوي"]];MON.rows.forEach(S=>{MON.details[S.uid].forEach(ds=>rows.push([S.name,ds.date,DAYN[dowOf(ds.date)],KINDAR[ds.kind]+(ds.kind==="leave"&&ds.lv?" ("+LEAVEAR[ds.lv.type]+")":"")+(ds.kind==="holiday"&&ds.hol?" ("+ds.hol.name+")":"")+((ds.kind==="present"||ds.kind==="late")&&!ds.isW?" (يوم راحة)":"")+(ds.bad?" (تسجيل غير صالح)":"")+(ds.sus?" (موقع مشتبه: "+ds.sus+")":""),ds.ci?timeOfS(ds.inTs):"",ds.co?timeOfS(ds.outTs):"",(ds.ci&&!ds.ci.manual)?Math.round(ds.ci.distance||0):"",ds.lateSec,fmtDur(ds.lateSec),ds.earlySec,ds.workedSec,fmtDur(ds.workedSec),ds.otSec,((ds.ci&&ds.ci.manual)||(ds.co&&ds.co.manual))?"نعم":""]));});saveCsv("attendance-details-"+MON.mv+".csv",rows);};

/* تبويب الإجازات (المدير) */
function updateLvBadge(){let n=0;Object.keys(leavesByUid).forEach(u=>{if(employeesCache[u]&&employeesCache[u].deleted)return;leavesByUid[u].forEach(l=>{if(l.status==="pending")n++;});});const b=document.querySelector('#companyTabs [data-t="Lv"]');if(b)b.textContent="🗓️ الإجازات"+(n?" ("+n+")":"");}
function fillLeaveEmpSelect(){const cur=$("alEmp").value,ids=Object.keys(employeesCache).filter(u=>employeesCache[u].role==="employee"&&employeesCache[u].active!==false);$("alEmp").innerHTML=ids.length?ids.map(u=>'<option value="'+esc(u)+'">'+esc(employeesCache[u].name)+'</option>').join(""):'<option value="">— لا يوجد موظفون —</option>';if(cur&&employeesCache[cur])$("alEmp").value=cur;}
async function renderLeavesTab(){
 $("lvPending").textContent="جار التحميل...";
 try{
  await Promise.all([loadAllLeaves(true),loadHolidays()]);
  delete $("attList").dataset.loaded;
  updateLvBadge();fillLeaveEmpSelect();renderPendingLeaves();renderHolidaysAdmin();renderBalances();renderLeaveHistory();updateOnb();
 }catch(err){$("lvPending").textContent="تعذر التحميل: "+friendlyError(err);}
}
function renderPendingLeaves(){
 const rows=[];Object.keys(leavesByUid).forEach(u=>{if(employeesCache[u]&&employeesCache[u].deleted)return;leavesByUid[u].forEach(l=>{if(l.status==="pending")rows.push(l);});});
 rows.sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
 $("lvPending").innerHTML=rows.length?rows.map(l=>{
  const e=employeesCache[l.uid]||{name:l.empName||"؟"},wd=l.type==="permission"?null:leaveWorkDays(l,employeesCache[l.uid]||{},"0000-01-01","9999-12-31");
  return '<div class="item"><div class="row"><h3>'+esc(e.name)+'</h3><span class="badge bwarn">بانتظار الموافقة</span></div><p class="muted pl">'+esc(lvDesc(l))+(wd!=null?" — "+wd+" يوم عمل":"")+(l.reason?"\nالسبب: "+esc(l.reason):"")+'</p><div class="actions"><button class="success" data-lact="ok" data-u="'+esc(l.uid)+'" data-id="'+esc(l.id)+'">✅ قبول</button><button class="danger" data-lact="no" data-u="'+esc(l.uid)+'" data-id="'+esc(l.id)+'">❌ رفض</button></div></div>';
 }).join(""):'<span class="muted">لا توجد طلبات معلّقة ✅</span>';
}
function renderHolidaysAdmin(){
 $("holList").innerHTML=holidaysCache.length?holidaysCache.map(h=>'<div class="item"><div class="row"><h3>'+esc(h.name)+'</h3><span class="badge binfo">'+(h.from===h.to?esc(h.from):esc(h.from)+" ← "+esc(h.to))+'</span></div><div class="actions"><button class="danger" data-lact="hdel" data-id="'+esc(h.id)+'">🗑️ حذف</button></div></div>').join(""):'<span class="muted">لا توجد عطلات مضافة.</span>';
}
function renderBalances(){
 const yr=NOW().getFullYear(),from=yr+"-01-01",to=yr+"-12-31";
 const uids=Object.keys(employeesCache).filter(u=>employeesCache[u].role==="employee"&&employeesCache[u].active!==false);
 if(!uids.length){$("lvBalances").textContent="لا يوجد موظفون.";return;}
 $("lvBalances").innerHTML='<div class="tblWrap"><table><tr><th>الموظف</th><th>الرصيد السنوي</th><th>المستخدم</th><th>المتبقي</th><th>مرضي</th><th>بدون أجر</th></tr>'+uids.map(u=>{
  const e=employeesCache[u],c=leaveCounts(u,e,from,to),q=e.leaveQuota!=null?Number(e.leaveQuota):null,used=c.annual+c.casual;
  return '<tr><td>'+esc(e.name)+'</td><td>'+(q!=null?q:"-")+'</td><td>'+used+'</td><td>'+(q!=null?'<span class="badge '+(q-used<0?"bbad":"bok")+'">'+(q-used)+'</span>':"-")+'</td><td>'+c.sick+'</td><td>'+c.unpaid+'</td></tr>';
 }).join("")+'</table></div><p class="muted">الرصيد بيتخصم منه الإجازات الاعتيادية والعارضة (أيام العمل فقط، من غير العطلات الرسمية). المرضي وبدون أجر مش بيتخصموا. الرصيد بيتحدد من «⚙️ بيانات الموظف والدوام والرصيد».</p>';
}
function renderLeaveHistory(){
 const rows=[];Object.keys(leavesByUid).forEach(u=>leavesByUid[u].forEach(l=>{if(l.status!=="pending")rows.push(l);}));
 rows.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
 $("lvHistory").innerHTML=rows.length?rows.slice(0,40).map(l=>{
  const e=employeesCache[l.uid]||{name:l.empName||"؟"};
  return '<div class="item"><div class="row"><h3>'+esc(e.name)+(e.deleted?" (مؤرشف)":"")+'</h3><span class="badge '+(l.status==="approved"?"bok":"bbad")+'">'+LSTAT[l.status]+'</span></div><p class="muted pl">'+esc(lvDesc(l))+(l.adminNote?"\nملاحظة: "+esc(l.adminNote):"")+(l.byAdmin?"\n(سجّلها المدير)":"")+'</p><div class="actions"><button class="danger" data-lact="del" data-u="'+esc(l.uid)+'" data-id="'+esc(l.id)+'">🗑️ حذف</button></div></div>';
 }).join(""):'<span class="muted">لا يوجد سجل بعد.</span>';
}
$("pLv").addEventListener("click",async ev=>{
 const b=ev.target.closest("[data-lact]");if(!b)return;
 const act=b.getAttribute("data-lact"),u=b.getAttribute("data-u"),id=b.getAttribute("data-id"),path="leaves/"+currentCompanyId+"/"+u+"/"+id;
 try{
  if(act==="ok"){b.disabled=true;await db.ref(path).update({status:"approved",decidedAt:TS,decidedBy:currentUser.uid});await renderLeavesTab();}
  else if(act==="no"){askNote("سبب الرفض (اختياري)",async note=>{try{const x={status:"rejected",decidedAt:TS,decidedBy:currentUser.uid};if(note)x.adminNote=note;await db.ref(path).update(x);await renderLeavesTab();}catch(err){say("تعذر التنفيذ: "+friendlyError(err));}});}
  else if(act==="del"){if(!(await ask("حذف هذا السجل نهائياً؟ لو كانت إجازة موافق عليها هترجع الأيام تتحسب حضور أو غياب عادي.","حذف")))return;b.disabled=true;await db.ref(path).remove();await renderLeavesTab();}
  else if(act==="hdel"){if(!(await ask("حذف هذه العطلة؟","حذف")))return;b.disabled=true;await db.ref("companies/"+currentCompanyId+"/settings/holidays/"+id).remove();await renderLeavesTab();}
 }catch(err){say("تعذر التنفيذ: "+friendlyError(err));b.disabled=false;}
});
$("alAddBtn").onclick=async()=>{
 const b=$("alAddBtn");b.disabled=true;
 try{
  const u=$("alEmp").value;if(!u||!employeesCache[u])throw new Error("اختر الموظف.");
  const rec=readLeaveForm("al");
  rec.status="approved";rec.byAdmin=true;rec.empName=employeesCache[u].name;rec.createdAt=TS;rec.decidedAt=TS;rec.decidedBy=currentUser.uid;
  await db.ref("leaves/"+currentCompanyId+"/"+u).push().set(rec);
  ["alFrom","alTo","alReason","alPFrom","alPTo"].forEach(i=>$(i).value="");
  setMsg("alMsg","تم تسجيل الإجازة ✅","success");
  await renderLeavesTab();
 }catch(err){setMsg("alMsg",friendlyError(err),"error");}finally{b.disabled=false;}
};
$("holAddBtn").onclick=async()=>{
 const b=$("holAddBtn");b.disabled=true;
 try{
  const n=$("holName").value.trim(),f=$("holFrom").value,t=$("holTo").value||f;
  if(!n)throw new Error("اكتب اسم العطلة.");if(!f)throw new Error("اختر تاريخ العطلة.");if(t<f)throw new Error("تاريخ النهاية قبل البداية.");
  await db.ref("companies/"+currentCompanyId+"/settings/holidays").push().set({name:n,from:f,to:t,createdAt:TS});
  ["holName","holFrom","holTo"].forEach(i=>$(i).value="");
  setMsg("holMsg","تمت إضافة العطلة ✅","success");
  await renderLeavesTab();
 }catch(err){setMsg("holMsg",friendlyError(err),"error");}finally{b.disabled=false;}
};

/* شاشة الموظف */
async function renderEmployee(member){
 currentCompanyId=member.companyId;
 const [cs,es]=await Promise.all([db.ref("companies/"+currentCompanyId).once("value"),db.ref("employees/"+currentCompanyId+"/"+currentUser.uid).once("value")]);
 const company=cs.val(),me=es.val();
 if(!company||!me){showView("pendingView");$("pendingStatus").textContent="تعذر العثور على بياناتك. تواصل مع مدير الشركة.";return;}
 if(!company.active||me.active===false){showView("pendingView");$("pendingStatus").textContent=!company.active?"الشركة موقوفة حالياً. تواصل مع المدير.":"حسابك موقوف. تواصل مع المدير.";return;}
 if(planOf(company).locked){showView("pendingView");$("pendingStatus").textContent="اشتراك الشركة منتهي. تواصل مع المدير لتجديده.";return;}
 currentCompany=company;myEmp=me;myBranchId=me.branchId||"";branchesCache=(company.settings&&company.settings.branches)||{};myBranch=branchesCache[myBranchId]||null;
 setHolidaysObj((company.settings&&company.settings.holidays)||{});
 $("empWelcome").textContent="أهلاً "+me.name;
 $("empBranchInfo").textContent=myBranch?(company.name+" — "+myBranch.name+"\n"+schedText(me)):company.name;
 $("myAccInfo").textContent="بريدك: "+(currentUser.email||"");
 if(!$("myMonth").value)$("myMonth").value=dayStr(NOW()).slice(0,7);
 $("myMonList").textContent="اضغط «عرض الملخص» لعرض الشهر.";$("myMonStats").innerHTML="";
 showView("employeeView");
 try{await loadMyLeaves();}catch(e){myLeaves=[];leavesByUid[currentUser.uid]=[];}
 renderMyLeaves();
 await refreshEmployeeToday();await loadMyHistory();
}
async function readShift(d){const s=await db.ref("attendance/"+currentCompanyId+"/"+d+"/"+currentUser.uid).once("value");return s.val()||{};}
async function currentShift(){
 const now=NOW(),today=dayStr(now),eff=effSched(myEmp,myBranch,today),over=isOver(eff.start,eff.end);
 const y=new Date(now.getTime());y.setDate(y.getDate()-1);const ys=dayStr(y),yEff=effSched(myEmp,myBranch,ys);
 if(isOver(yEff.start,yEff.end)&&!over){
  const yr0=await readShift(ys);
  if(yr0.checkIn&&!yr0.checkOut&&now.getTime()-yr0.checkIn.ts<20*3600*1000)return{date:ys,rec:yr0,eff:yEff,over:true};
 }
 if(!over)return{date:today,rec:await readShift(today),eff,over};
 const yr=await readShift(ys);
 if(yr.checkIn&&!yr.checkOut&&now.getTime()-yr.checkIn.ts<20*3600*1000)return{date:ys,rec:yr,eff:yEff,over};
 if(now.getHours()*60+now.getMinutes()<minOf(eff.end))return{date:ys,rec:yr,eff:yEff,over};
 return{date:today,rec:await readShift(today),eff,over};
}
async function refreshEmployeeToday(){
 const box=$("empToday");
 if(!myBranch){box.textContent="لم يحدد المدير فرعك بعد. تواصل معه.";box.className="notice error";$("checkInBtn").disabled=true;$("checkOutBtn").disabled=true;return;}
 try{
  const sh=await currentShift(),date=sh.date,eff=sh.eff,uid=currentUser.uid,perm=permOn(uid,date),rec=validTs(date,sh.rec.checkIn?sh.rec.checkIn.ts:dateAt(date,"00:00").getTime())?sh.rec:{},st=recStats(date,rec,eff,perm),hol=holidayOn(date),lv=leaveOn(uid,date);
  let t="📅 "+DAYN[dowOf(date)]+" "+date+(sh.over?" (وردية ليلية)":"")+"\n"+(eff.days.includes(dowOf(date))?"⏰ الدوام: "+rangeTxt(eff):"🛏️ اليوم راحة أسبوعية لك")+"\n";
  if(hol)t+="🎉 عطلة رسمية: "+hol.name+"\n";
  if(lv)t+="🏖️ أنت في إجازة "+LEAVEAR[lv.type]+"\n";
  if(perm)t+="🕐 عندك إذن من "+perm.pFrom+" إلى "+perm.pTo+"\n";
  t+=st.ci?"✅ حضور: "+timeOfS(st.inTs)+(st.lateSec>0?" — متأخر "+fmtDur(st.lateSec):" — في الموعد"):"لم تسجل حضورك بعد.";
  if(st.co){t+="\n🚪 انصراف: "+timeOfS(st.outTs)+(st.earlySec>0?" — مبكر "+fmtDur(st.earlySec):"")+(st.otSec>0?" — إضافي "+fmtDur(st.otSec):"");t+="\n⏱️ مدة العمل: "+fmtDur(st.workedSec);}
  box.textContent=t;box.className="notice pl"+(st.ci&&!st.co?" successNotice":"");
  $("checkInBtn").disabled=!!sh.rec.checkIn;$("checkOutBtn").disabled=!sh.rec.checkIn||!!sh.rec.checkOut;
 }catch(err){box.textContent="تعذر تحميل حالة اليوم: "+friendlyError(err);box.className="notice error";}
}
async function doAttendance(type){
 const btn=type==="checkIn"?$("checkInBtn"):$("checkOutBtn");btn.disabled=true;
 try{
  if(!myBranch)throw new Error("لم يحدد المدير فرعك بعد.");
  if(planOf(currentCompany).locked)throw new Error("اشتراك الشركة منتهي. تواصل مع المدير.");
  const sh=await currentShift(),eff=sh.eff,date=sh.date;
  if(type==="checkIn"&&sh.rec.checkIn)throw new Error("سجلت حضورك بالفعل في هذه الوردية.");
  if(type==="checkOut"&&!(sh.rec.checkIn&&!sh.rec.checkOut))throw new Error("لازم تسجل الحضور أولاً، أو أنك سجلت انصرافك بالفعل.");
  if(!eff.days.includes(dowOf(date))&&!(await ask("اليوم ليس من أيام دوامك. هل تريد تسجيل "+(type==="checkIn"?"الحضور":"الانصراف")+" على أي حال؟"))){await refreshEmployeeToday();return;}
  setMsg("empMsg","⏳ جاري تحديد موقعك...");
  const pos=await getPos(),lat=pos.coords.latitude,lng=pos.coords.longitude,acc=pos.coords.accuracy||0;
  wake();
  if(acc>200)throw new Error("دقة الموقع ضعيفة ("+Math.round(acc)+" متر). اخرج لمكان مفتوح وتأكد من تشغيل GPS وحاول مرة أخرى.");
  const d=metersBetween(lat,lng,Number(myBranch.latitude),Number(myBranch.longitude));
  if(d>Number(myBranch.radiusMeters))throw new Error("أنت بعيد عن الفرع بمسافة "+Math.round(d)+" متر، والنطاق المسموح "+myBranch.radiusMeters+" متر.");
  const payload={ts:TS,lat,lng,accuracy:Math.round(acc),distance:Math.round(d),branchId:myBranchId,branchName:myBranch.name||"",schedStart:eff.start,schedEnd:eff.end,graceMinutes:eff.grace};
  await withTimeout(db.ref("attendance/"+currentCompanyId+"/"+date+"/"+currentUser.uid+"/"+type).set(payload),20000);
  setMsg("empMsg",type==="checkIn"?"تم تسجيل حضورك ✅":"تم تسجيل انصرافك ✅","success");
  await refreshEmployeeToday();await loadMyHistory();
  sleepSoon(15000);
 }catch(err){setMsg("empMsg",err.message&&!/permission_denied/i.test(err.message)?err.message:"تعذر التسجيل: ربما سجلت من قبل، أو الشركة موقوفة، أو الاشتراك منتهي، أو موقعك خارج نطاق الفرع.","error");await refreshEmployeeToday();}
}
$("checkInBtn").onclick=()=>doAttendance("checkIn");
$("checkOutBtn").onclick=()=>doAttendance("checkOut");
async function loadMyHistory(){
 try{
  const days=[];for(let i=0;i<7;i++){const d=NOW();d.setDate(d.getDate()-i);days.push(dayStr(d));}
  const snaps=await Promise.all(days.map(d=>db.ref("attendance/"+currentCompanyId+"/"+d+"/"+currentUser.uid).once("value")));
  $("empHistory").innerHTML='<div class="tblWrap"><table><tr><th>اليوم</th><th>حضور</th><th>انصراف</th><th>ساعات العمل</th><th>الحالة</th></tr>'+snaps.map((s,i)=>{
   const ds=dayStatus(days[i],myEmp,s.val()||{},currentUser.uid);
   return '<tr><td>'+DAYN[dowOf(days[i])]+" "+days[i].slice(5)+'</td><td>'+(ds.ci?timeOfS(ds.inTs):"-")+'</td><td>'+(ds.co?timeOfS(ds.outTs):"-")+'</td><td>'+(ds.workedSec>0?fmtDur(ds.workedSec):"-")+'</td><td><span class="badge '+ds.cls+'">'+esc(ds.label)+'</span></td></tr>';
  }).join("")+'</table></div>';
 }catch(err){$("empHistory").textContent="تعذر تحميل السجل: "+friendlyError(err);}
}

/* إجازات الموظف */
async function loadMyLeaves(){
 const s=await db.ref("leaves/"+currentCompanyId+"/"+currentUser.uid).once("value"),o=s.val()||{};
 myLeaves=Object.keys(o).map(id=>Object.assign({id,uid:currentUser.uid},o[id])).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
 leavesByUid[currentUser.uid]=myLeaves;
}
function renderMyLeaves(){
 const q=myEmp.leaveQuota!=null?Number(myEmp.leaveQuota):null,yr=NOW().getFullYear(),c=leaveCounts(currentUser.uid,myEmp,yr+"-01-01",yr+"-12-31"),used=c.annual+c.casual;
 $("myBal").textContent=(q!=null?"رصيدك السنوي: "+q+" يوم • استخدمت: "+used+" • المتبقي: "+(q-used)+"\n":"")+"إجازات مرضية هذه السنة: "+c.sick+" يوم • بدون أجر: "+c.unpaid+" يوم";
 $("myLeaves").innerHTML=myLeaves.length?myLeaves.slice(0,15).map(l=>{
  const wd=l.type==="permission"?null:leaveWorkDays(l,myEmp,"0000-01-01","9999-12-31"),cls=l.status==="approved"?"bok":l.status==="rejected"?"bbad":"bwarn";
  return '<div class="item"><div class="row"><h3>'+esc(LEAVEAR[l.type])+'</h3><span class="badge '+cls+'">'+LSTAT[l.status]+'</span></div><p class="muted pl">'+esc(lvDesc(l))+(wd!=null?" — "+wd+" يوم عمل":"")+(l.reason?"\nالسبب: "+esc(l.reason):"")+(l.adminNote?"\nملاحظة المدير: "+esc(l.adminNote):"")+'</p>'+(l.status==="pending"?'<div class="actions"><button class="danger" data-mact="cancel" data-id="'+esc(l.id)+'">↩️ إلغاء الطلب</button></div>':"")+'</div>';
 }).join(""):'<span class="muted">ما عندكش طلبات.</span>';
 const today=dayStr(NOW()),up=holidaysCache.filter(h=>h.to>=today).slice(0,5);
 $("myHolidays").innerHTML=up.length?up.map(h=>'<div class="item"><div class="row"><b>'+esc(h.name)+'</b><span class="badge binfo">'+(h.from===h.to?esc(h.from):esc(h.from)+" ← "+esc(h.to))+'</span></div></div>').join(""):'<span class="muted">لا توجد عطلات قادمة.</span>';
}
$("lvSendBtn").onclick=async()=>{
 const b=$("lvSendBtn");b.disabled=true;
 try{
  const rec=readLeaveForm("lv");
  if(rec.type!=="permission"&&myLeaves.some(l=>l.type!=="permission"&&l.status!=="rejected"&&!(rec.to<l.from||rec.from>l.to)))throw new Error("عندك إجازة أو طلب آخر متداخل مع التواريخ دي.");
  rec.status="pending";rec.empName=myEmp.name;rec.createdAt=TS;
  await db.ref("leaves/"+currentCompanyId+"/"+currentUser.uid).push().set(rec);
  ["lvFrom","lvTo","lvReason","lvPFrom","lvPTo"].forEach(i=>$(i).value="");
  setMsg("lvMsg","تم إرسال الطلب للمدير ✅ هتشوف القرار هنا.","success");
  await loadMyLeaves();renderMyLeaves();
 }catch(err){setMsg("lvMsg",friendlyError(err),"error");}finally{b.disabled=false;}
};
$("myLeaves").addEventListener("click",async ev=>{
 const b=ev.target.closest("[data-mact]");if(!b)return;
 if(!(await ask("إلغاء هذا الطلب؟","إلغاء الطلب")))return;
 b.disabled=true;
 try{await db.ref("leaves/"+currentCompanyId+"/"+currentUser.uid+"/"+b.getAttribute("data-id")).remove();await loadMyLeaves();renderMyLeaves();}
 catch(err){say("تعذر الإلغاء: "+friendlyError(err));b.disabled=false;}
});

/* ملخص الشهر (الموظف) */
$("myMonthBtn").onclick=loadMyMonth;
async function loadMyMonth(){
 const mv=$("myMonth").value||dayStr(NOW()).slice(0,7);
 $("myMonList").textContent="جار التحميل...";$("myMonStats").innerHTML="";
 try{
  const ym=mv.split("-").map(Number),n=new Date(ym[0],ym[1],0).getDate(),today=dayStr(NOW()),dates=[];
  for(let d=1;d<=n;d++){const ds=mv+"-"+p2(d);if(ds>today)break;dates.push(ds);}
  if(!dates.length){$("myMonList").textContent="هذا الشهر لم يبدأ بعد.";return;}
  const snaps=await Promise.all(dates.map(d=>db.ref("attendance/"+currentCompanyId+"/"+d+"/"+currentUser.uid).once("value")));
  const S={req:0,present:0,absent:0,lateCount:0,lateSec:0,earlySec:0,workedSec:0,otSec:0,noOut:0,leave:0,hol:0},list=[];
  snaps.forEach((s,i)=>{
   const date=dates[i],ds=dayStatus(date,myEmp,s.val()||{},currentUser.uid);list.push(ds);
   if(ds.isW&&ds.inRange&&!ds.hol&&!ds.lv)S.req++;
   if(ds.kind==="present"||ds.kind==="late"){S.present++;if(ds.lateSec>0){S.lateCount++;S.lateSec+=ds.lateSec;}S.earlySec+=ds.earlySec;S.workedSec+=ds.workedSec;S.otSec+=ds.otSec;if(!ds.co&&ds.ended)S.noOut++;}
   else if(ds.kind==="absent")S.absent++;
   else if(ds.kind==="leave")S.leave++;
   else if(ds.kind==="holiday")S.hol++;
  });
  $("myMonStats").innerHTML='<div class="stat"><b>'+S.req+'</b><span>أيام العمل المطلوبة</span></div><div class="stat"><b>'+S.present+'</b><span>أيام الحضور</span></div><div class="stat"><b>'+S.absent+'</b><span>أيام الغياب</span></div><div class="stat"><b>'+S.leave+'</b><span>أيام الإجازات</span></div><div class="stat"><b>'+S.hol+'</b><span>أيام العطلات</span></div><div class="stat"><b>'+S.lateCount+'</b><span>مرات التأخير</span></div><div class="stat"><b>'+fmtDur(S.lateSec)+'</b><span>إجمالي وقت التأخير</span></div><div class="stat"><b>'+fmtDur(S.earlySec)+'</b><span>إجمالي الخروج المبكر</span></div><div class="stat"><b>'+fmtDur(S.workedSec)+'</b><span>إجمالي ساعات العمل</span></div><div class="stat"><b>'+fmtDur(S.otSec)+'</b><span>إجمالي الإضافي</span></div>';
  $("myMonList").innerHTML='<div class="tblWrap"><table><tr><th>التاريخ</th><th>اليوم</th><th>الحالة</th><th>حضور</th><th>انصراف</th><th>ساعات العمل</th></tr>'+list.map(ds=>'<tr><td>'+ds.date.slice(5)+'</td><td>'+DAYN[dowOf(ds.date)]+'</td><td><span class="badge '+ds.cls+'">'+esc(ds.label)+'</span></td><td>'+(ds.ci?timeOfS(ds.inTs):"-")+'</td><td>'+(ds.co?timeOfS(ds.outTs):"-")+'</td><td>'+(ds.workedSec>0?fmtDur(ds.workedSec):"-")+'</td></tr>').join("")+'</table></div>'+(S.noOut?'<p class="muted">عندك '+S.noOut+' يوم نسيت فيه تسجيل الانصراف.</p>':"");
 }catch(err){$("myMonList").textContent="تعذر تحميل الملخص: "+friendlyError(err);}
}

/* توجيه المستخدم */
async function renderUser(user){
 currentUser=user;
 try{
  const admin=await db.ref("platformAdmins/"+user.uid).once("value");
  if(admin.val()===true){await renderOwner();return;}
  if(!user.emailVerified&&new Date(user.metadata.creationTime)>=VERIFY_FROM){showVerifyView(user);return;}
  const ms=await db.ref("memberships/"+user.uid).once("value"),member=ms.val();
  if(member&&member.active!==false){syncEmail(user,member);if(member.role==="employee"){await renderEmployee(member);return;}await renderCompany(member);return;}
  if(member&&member.active===false){showView("pendingView");$("pendingStatus").textContent="حسابك موقوف. تواصل مع مدير الشركة.";return;}
  const rs=await db.ref("pendingCompanyRequests/"+user.uid).once("value"),request=rs.val();
  showView("pendingView");
  if(!request){$("pendingStatus").textContent="حسابك غير مرتبط بأي شركة حالياً. لو أنت موظف تواصل مع مدير شركتك. ولو سجلت شركة جديدة الآن اضغط «تحديث الحالة».";return;}
  if(request&&request.email&&request.email!==user.email)db.ref("pendingCompanyRequests/"+user.uid+"/email").set(user.email).catch(()=>{});
  if(request&&request.status==="rejected")$("pendingStatus").textContent="تم رفض طلب الشركة. يرجى التواصل مع مالك المنصة.";
  else if(request&&request.status==="approved")$("pendingStatus").textContent="تمت الموافقة على طلبك. اضغط «تحديث الحالة».";
  else $("pendingStatus").textContent="طلب شركتك قيد المراجعة. ستتمكن من الدخول بعد الموافقة.";
 }catch(err){showView("authView");showMessage("حدث خطأ في تحميل الحساب: "+friendlyError(err),"error");}
}
auth.onAuthStateChanged(user=>{if(user)renderUser(user);else{currentUser=null;currentCompanyId=null;leavesByUid={};showView("authView");}});
window.__BASMATI_LOADED=true;
